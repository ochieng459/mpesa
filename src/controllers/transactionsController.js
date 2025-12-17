// src/controllers/transactionsController.js
import db from "../db/knex.js";

/**
 * List transactions with optional filters and search
 */
export async function list(req, res) {
  try {
    const { search, status, payment_type, start_date, end_date } = req.query;

    let query = db("transactions");

    // 🔍 Search (matches phone, business, or account_ref)
    if (search && search.trim() !== "") {
      query = query.where((q) => {
        q.whereILike("phone", `%${search}%`)
         .orWhereILike("business", `%${search}%`)
         .orWhereILike("account_ref", `%${search}%`);
      });
    }

    // ✅ Status filter
    if (status && status.trim() !== "") {
      query = query.whereILike("status", `%${status}%`);
    }

    // 💳 Payment type filter
    if (payment_type && payment_type.trim() !== "") {
      query = query.whereILike("payment_type", `%${payment_type}%`);
    }

    // 📅 Date range filters
    if (start_date) query = query.where("timestamp", ">=", new Date(start_date));
    if (end_date) query = query.where("timestamp", "<=", new Date(end_date));

    const rows = await query.orderBy("timestamp", "desc").limit(200);

    res.json(rows);
  } catch (err) {
    console.error("❌ Error fetching transactions:", err);
    res.status(500).json({ error: "Server error fetching transactions" });
  }
}
