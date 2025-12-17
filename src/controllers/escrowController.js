// controllers/escrowController.js
import knex from "../db/knex.js";

/* -------------------------- GENERATE READABLE CODE -------------------------- */
const generateCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "ESC-";
  for (let i = 0; i < 8; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
  return code;
};

/* -------------------------- NORMALIZE PHONE VARIANTS ------------------------ */
const phoneVariants = (phone) => {
  if (!phone) return [];
  const v = new Set();
  let p = phone.trim().replace(/\s+/g, "");
  v.add(p);
  if (p.startsWith("+")) v.add(p.slice(1));
  if (p.startsWith("0")) {
    v.add(p.replace(/^0/, ""));
    v.add("+254" + p.replace(/^0/, ""));
  }
  if (/^[7|1|2|3|4|5|6|8|9]\d{8}$/.test(p)) v.add("+254" + p);
  return Array.from(v);
};

/* -------------------------- CREATE ESCROW -------------------------- */
export const createEscrow = async (req, res) => {
  try {
    console.log("createEscrow body:", req.body);

    const senderId = req.body.sender_id || req.user?.id;
    const receiverPhoneRaw = req.body.receiver_phone || req.body.receiverPhone || req.body.receiver;
    const amountRaw = req.body.amount;
    const durationRaw = req.body.duration || req.body.hours || req.body.duration_hours;
    const pin = req.body.pin || req.body.PIN;

    if (!senderId) return res.status(401).json({ message: "Sender not identified (missing token or sender_id)." });
    if (!receiverPhoneRaw || !amountRaw || !durationRaw)
      return res.status(400).json({ message: "Receiver phone, amount, and duration required" });

    const amount = parseFloat(amountRaw);
    const duration = parseInt(durationRaw, 10);
    if (Number.isNaN(amount) || amount <= 0) return res.status(400).json({ message: "Invalid amount" });
    if (Number.isNaN(duration) || duration <= 0) return res.status(400).json({ message: "Invalid duration" });

    // Find receiver
    const variants = phoneVariants(receiverPhoneRaw);
    let receiver = null;
    for (const p of variants) {
      receiver = await knex("users").where({ phone: p }).first();
      if (receiver) break;
    }
    if (!receiver) return res.status(404).json({ message: "Receiver not found" });

    // Check sender wallet
    const senderWallet = await knex("wallets").where({ user_id: senderId }).first();
    if (!senderWallet) return res.status(404).json({ message: "Sender wallet not found" });

    const senderBalance = parseFloat(senderWallet.balance);
    if (senderBalance < amount) return res.status(400).json({ message: "Insufficient balance" });

    // Generate unique escrow code
    let escrowCode;
    while (true) {
      const code = generateCode();
      const exists = await knex("escrow").where({ code }).first();
      if (!exists) {
        escrowCode = code;
        break;
      }
    }

    const expiresAt = new Date(Date.now() + duration * 60 * 60 * 1000);

    // Transaction
    const createdEscrow = await knex.transaction(async (trx) => {
      const newSenderBalance = parseFloat((senderBalance - amount).toFixed(2));
      await trx("wallets").where({ user_id: senderId }).update({ balance: newSenderBalance });

      const [escrow] = await trx("escrow")
        .insert({
          sender_id: senderId,
          receiver_id: receiver.id,
          amount,
          status: "pending",
          code: escrowCode,
          created_at: new Date(),
          updated_at: new Date(),
          expires_at: expiresAt,
        })
        .returning("*");

      await trx("transact").insert({
        user_id: senderId,
        type: "escrow_deposit",
        amount,
        recipient_phone: receiverPhoneRaw,
        created_at: new Date(),
        escrow_id: escrow.id,
      });

      return escrow;
    });

    return res.status(201).json({
      message: "✅ Escrow created successfully",
      code: escrowCode,
      amount,
      expires_at: createdEscrow.expires_at,
      escrow: createdEscrow,
    });
  } catch (err) {
    console.error("Error createEscrow:", err);
    return res.status(500).json({ message: "Server error", error: err.message });
  }
};

/* -------------------------- RELEASE ESCROW -------------------------- */
export const releaseEscrow = async (req, res) => {
  try {
    const escrowId = req.body.escrow_id || req.body.escrowId || req.body.id;
    if (!escrowId) return res.status(400).json({ message: "escrow_id required" });

    const escrow = await knex("escrow").where({ id: escrowId }).first();
    if (!escrow) return res.status(404).json({ message: "Escrow not found" });
    if (escrow.status !== "pending") return res.status(400).json({ message: "Escrow not pending" });
    if (escrow.expires_at && new Date(escrow.expires_at) < new Date())
      return res.status(400).json({ message: "Escrow expired and cannot be released" });

    await knex.transaction(async (trx) => {
      const receiverWallet = await trx("wallets").where({ user_id: escrow.receiver_id }).first();
      const receiverNewBalance = receiverWallet
        ? parseFloat((parseFloat(receiverWallet.balance) + parseFloat(escrow.amount)).toFixed(2))
        : parseFloat(escrow.amount);

      if (receiverWallet) {
        await trx("wallets").where({ user_id: escrow.receiver_id }).update({ balance: receiverNewBalance });
      } else {
        await trx("wallets").insert({ user_id: escrow.receiver_id, balance: receiverNewBalance });
      }

      await trx("escrow").where({ id: escrowId }).update({ status: "released", updated_at: new Date() });

      await trx("transact").insert({
        user_id: escrow.receiver_id,
        type: "escrow_release",
        amount: parseFloat(escrow.amount),
        created_at: new Date(),
        escrow_id: escrow.id,
      });
    });

    return res.json({ message: "✅ Escrow released successfully" });
  } catch (err) {
    console.error("Error releaseEscrow:", err);
    return res.status(500).json({ message: "Server error", error: err.message });
  }
};

/* -------------------------- CANCEL ESCROW -------------------------- */
export const cancelEscrow = async (req, res) => {
  try {
    const escrowId = req.body.escrow_id || req.body.escrowId || req.body.id;
    if (!escrowId) return res.status(400).json({ message: "escrow_id required" });

    const escrow = await knex("escrow").where({ id: escrowId }).first();
    if (!escrow) return res.status(404).json({ message: "Escrow not found" });
    if (escrow.status !== "pending") return res.status(400).json({ message: "Escrow not pending" });

    await knex.transaction(async (trx) => {
      const senderWallet = await trx("wallets").where({ user_id: escrow.sender_id }).first();
      const newSenderBalance = senderWallet
        ? parseFloat((parseFloat(senderWallet.balance) + parseFloat(escrow.amount)).toFixed(2))
        : parseFloat(escrow.amount);

      if (senderWallet) {
        await trx("wallets").where({ user_id: escrow.sender_id }).update({ balance: newSenderBalance });
      } else {
        await trx("wallets").insert({ user_id: escrow.sender_id, balance: newSenderBalance });
      }

      await trx("escrow").where({ id: escrowId }).update({ status: "cancelled", updated_at: new Date() });

      await trx("transact").insert({
        user_id: escrow.sender_id,
        type: "escrow_cancel",
        amount: parseFloat(escrow.amount),
        created_at: new Date(),
        escrow_id: escrow.id,
      });
    });

    return res.json({ message: "✅ Escrow cancelled successfully" });
  } catch (err) {
    console.error("Error cancelEscrow:", err);
    return res.status(500).json({ message: "Server error", error: err.message });
  }
};

/* -------------------------- GET ESCROWS FOR A USER (BY PHONE) -------------------------- */
export const getEscrows = async (req, res) => {
  try {
    const phone = req.query.phone || req.user?.phone;
    if (!phone) return res.status(400).json({ message: "Phone number required" });

    const variants = phoneVariants(phone);
    let user = null;
    for (const p of variants) {
      user = await knex("users").where({ phone: p }).first();
      if (user) break;
    }
    if (!user) return res.status(404).json({ message: "User not found" });

    const escrows = await knex("escrow")
      .where("sender_id", user.id)
      .orWhere("receiver_id", user.id)
      .orderBy("created_at", "desc");

    return res.json(escrows);
  } catch (err) {
    console.error("Error getEscrows:", err);
    return res.status(500).json({ message: "Server error", error: err.message });
  }
};

/* -------------------------- GET MY ESCROWS (SENT + RECEIVED) -------------------------- */
export const getMyEscrows = async (req, res) => {
  try {
    const userId = req.user.id;

    const sentEscrows = await knex("escrow")
      .where({ sender_id: userId })
      .orderBy("created_at", "desc");

    const receivedEscrows = await knex("escrow")
      .where({ receiver_id: userId })
      .orderBy("created_at", "desc");

    res.status(200).json({
      message: "✅ Escrows fetched successfully",
      sentEscrows,
      receivedEscrows,
    });
  } catch (error) {
    console.error("❌ Error fetching escrows:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
