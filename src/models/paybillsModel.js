// src/models/paybillsModel.js
import knex from "../db/knex.js"; // Make sure your knex instance is exported from db/knex.js

export const PaybillsModel = {
  // ✅ Create new bill (paybill or till)
  async addBill(data) {
    const {
      user_id,
      bill_name,
      payment_mode, // "paybill" or "till"
      paybill_number,
      account_number,
      till_number,
      amount,
      bill_type, // e.g., "rent", "water"
    } = data;

    const [bill] = await knex("paybills")
      .insert({
        user_id,
        bill_name,
        payment_mode,
        paybill_number,
        account_number,
        till_number,
        amount,
        bill_type,
      })
      .returning("*");

    return bill;
  },

  // ✅ Fetch bill by name for a specific user
  async getBillByName(userId, billName) {
    const bill = await knex("paybills")
      .whereRaw("LOWER(bill_name) = ?", [billName.toLowerCase()])
      .andWhere({ user_id: userId })
      .first();

    return bill;
  },

  // ✅ List all saved bills for a user
  async getUserBills(userId) {
    return await knex("paybills").where({ user_id: userId }).select("*");
  },

  // ✅ Delete a bill by name
  async deleteBill(userId, billName) {
    return await knex("paybills")
      .where({ user_id: userId })
      .andWhereRaw("LOWER(bill_name) = ?", [billName.toLowerCase()])
      .del();
  },
};
