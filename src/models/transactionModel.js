import db from "../db/knex.js";

// Insert transaction
export async function insertTransaction(payload) {
  const [row] = await db("transactions").insert(payload).returning("*");
  return row;
}

// Find by id
export async function findById(id) {
  return db("transactions").where({ id }).first();
}

// Find by txid
export async function findByTxid(txid) {
  return db("transactions").where({ txid }).first();
}

// Update status
export async function updateStatusById(id, status) {
  await db("transactions")
    .where({ id })
    .update({ status, updated_at: db.fn.now() });
}

// Find pending SMS by phone + amount + optional paybill, excluding used
export async function findSmsPendingByPhoneAmount({ phone, amount, paybill }) {
  if (!phone || !amount) return null;

  // Normalize phone: 0712345678 → 254712345678
  const normalizedPhone = phone.startsWith("0") ? phone.replace(/^0/, "254") : phone;

  let query = db("transactions")
    .where({
      phone: normalizedPhone,
      source: "sms",
      status: "pending",
      used: false,
    })
    .andWhere("amount", amount)
    .orderBy("id", "desc")
    .first();

  if (paybill) {
    query = query.andWhere("paybill", paybill);
  }

  return query;
}

// Mark a record as used
export async function markUsedById(id) {
  await db("transactions")
    .where({ id })
    .update({ used: true, updated_at: db.fn.now() });
}

// Recent transactions
export async function getRecent(limit = 200) {
  return db("transactions").orderBy("id", "desc").limit(limit);
}

export default {
  insertTransaction,
  findById, // ✅ added
  findByTxid,
  updateStatusById,
  findSmsPendingByPhoneAmount,
  markUsedById,
  getRecent,
};
