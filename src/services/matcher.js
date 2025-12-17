import transactionModel from "../models/transactionModel.js";
import db from "../db/knex.js";

export async function tryAutoMatchAndConfirm(insertedRecord) {
  // insertedRecord is the row returned by insertTransaction
  if (!insertedRecord) return null;

  // 1) If txid exists: try exact match with daraja source
  if (insertedRecord.txid) {
    const daraja = await db("transactions")
      .where({ txid: insertedRecord.txid, source: "daraja" })
      .first();

    if (daraja) {
      await transactionModel.updateStatusById(daraja.id, "confirmed");
      await transactionModel.updateStatusById(insertedRecord.id, "confirmed");
      return { matchedWith: daraja, method: "txid" };
    }
  }

  // 2) Fuzzy: phone + amount + paybill
  if (insertedRecord.phone && insertedRecord.amount) {
    const daraja = await db("transactions")
      .where({
        phone: insertedRecord.phone,
        paybill: insertedRecord.paybill,
        source: "daraja",
      })
      .andWhere("amount", insertedRecord.amount)
      .first();

    if (daraja) {
      await transactionModel.updateStatusById(daraja.id, "confirmed");
      await transactionModel.updateStatusById(insertedRecord.id, "confirmed");
      return { matchedWith: daraja, method: "fuzzy" };
    }
  }

  // nothing found
  return null;
}
