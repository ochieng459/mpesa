import knex from "../db/knex.js";

/**
 * Get wallet balance
 */
export const getBalance = async (req, res) => {
  try {
    const phone = req.query.phone;
    let user;

    // ✅ If phone is provided, get user by phone
    if (phone) {
      user = await knex("users").where({ phone }).first();
      if (!user) return res.status(404).json({ message: "User not found" });
    }

    // fallback to authenticated user if no phone passed
    const userId = user ? user.id : req.user.id;

    // ✅ Fetch wallet using user_id
    let wallet = await knex("wallets").where({ user_id: userId }).first();

    if (!wallet) {
      // create wallet automatically if it doesn't exist
      const [createdWallet] = await knex("wallets")
        .insert({ user_id: userId, balance: 0 })
        .returning(["id", "balance"]);

      wallet = createdWallet;
    }

    res.json({
      phone: phone || req.user.phone,
      balance: Number(parseFloat(wallet.balance).toFixed(2)),
    });
  } catch (error) {
    console.error("Error fetching balance:", error);
    res.status(500).json({ message: "Error fetching balance" });
  }
};

/**
 * Deposit money into wallet
 */
export const depositMoney = async (req, res) => {
  try {
    const { phone, amount } = req.body;

    if (!phone || !amount) {
      return res.status(400).json({ message: "Phone number and amount are required" });
    }

    const user = await knex("users").where({ phone }).first();
    if (!user) return res.status(404).json({ message: "User not found" });

    const wallet = await knex("wallets").where({ user_id: user.id }).first();
    if (!wallet) return res.status(404).json({ message: "Wallet not found" });

    // Update balance
    const newBalance = parseFloat(wallet.balance) + parseFloat(amount);
    await knex("wallets").where({ id: wallet.id }).update({ balance: newBalance });

    // Record transaction
    await knex("transact").insert({
      user_id: user.id,
      type: "Deposit",
      amount,
      sender_phone: phone,
      recipient_phone: phone,
      created_at: new Date(),
    });

    res.json({
      message: "Deposit successful",
      new_balance: Number(newBalance.toFixed(2)),
    });
  } catch (error) {
    console.error("Deposit error:", error);
    res.status(500).json({ message: "Error depositing money" });
  }
};

/**
 * Send money to another user
 */
export const sendMoney = async (req, res) => {
  try {
    const { sender_phone, recipient_phone, amount } = req.body;

    if (!sender_phone || !recipient_phone || !amount) {
      return res.status(400).json({ message: "All fields are required" });
    }

    // Get both users
    const sender = await knex("users").where({ phone: sender_phone }).first();
    const recipient = await knex("users").where({ phone: recipient_phone }).first();

    if (!sender || !recipient)
      return res.status(404).json({ message: "Sender or recipient not found" });

    // Get wallets
    const senderWallet = await knex("wallets").where({ user_id: sender.id }).first();
    const recipientWallet = await knex("wallets").where({ user_id: recipient.id }).first();

    if (!senderWallet || !recipientWallet)
      return res.status(404).json({ message: "Sender or recipient wallet not found" });

    if (parseFloat(senderWallet.balance) < parseFloat(amount))
      return res.status(400).json({ message: "Insufficient balance" });

    // Perform transaction
    await knex.transaction(async (trx) => {
      await trx("wallets")
        .where({ id: senderWallet.id })
        .update({ balance: senderWallet.balance - amount });

      await trx("wallets")
        .where({ id: recipientWallet.id })
        .update({ balance: recipientWallet.balance + amount });

      await trx("transact").insert({
        user_id: sender.id,
        type: "Transfer",
        amount,
        sender_phone,
        recipient_phone,
        created_at: new Date(),
      });
    });

    res.json({ message: "Money sent successfully" });
  } catch (error) {
    console.error("Send money error:", error);
    res.status(500).json({ message: "Error sending money" });
  }
};

/**
 * Get transaction history with filtering and pagination
 */
export const getTransactions = async (req, res) => {
  try {
    const phone = req.query.phone;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const type = req.query.type;
    const offset = (page - 1) * limit;

    let userId;

    // ✅ Allow filtering by phone number directly
    if (phone) {
      const user = await knex("users").where({ phone }).first();
      if (!user) return res.status(404).json({ message: "User not found" });
      userId = user.id;
    } else {
      userId = req.user.id;
    }

    // Base query
    let query = knex("transact as t").where("t.user_id", userId);
    if (type) query.andWhere("t.type", type);

    // Also fetch transactions involving this phone (sender or recipient)
    if (phone) {
      query = query.andWhere((builder) =>
        builder
          .where("t.sender_phone", phone)
          .orWhere("t.recipient_phone", phone)
      );
    }

    const totalObj = await query.clone().count("t.id as count").first();
    const total = parseInt(totalObj.count);

    const transactions = await query
      .select(
        "t.id",
        "t.type",
        "t.amount",
        "t.sender_phone",
        "t.recipient_phone",
        "t.created_at"
      )
      .orderBy("t.created_at", "desc")
      .limit(limit)
      .offset(offset);

    res.json({
      page,
      limit,
      total,
      transactions: transactions.map((tx) => ({
        id: tx.id,
        type: tx.type,
        amount: Number(parseFloat(tx.amount).toFixed(2)),
        sender: tx.sender_phone || null,
        recipient: tx.recipient_phone || null,
        created_at: tx.created_at,
      })),
    });
  } catch (error) {
    console.error("Get transactions error:", error);
    res.status(500).json({ message: "Error fetching transactions" });
  }
};

