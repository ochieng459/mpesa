import transactionModel from "../models/transactionModel.js";
import db from "../db/knex.js";

export async function darajaWebhook(req, res) {
  const body = req.body;

  // Adapt to common Daraja fields
  const txid = body.TransID || body.CheckoutRequestID || null;
  const phoneRaw = body.MSISDN || body.phone || null;
  const phone =
    phoneRaw && phoneRaw.startsWith("0")
      ? phoneRaw.replace(/^0/, "254")
      : phoneRaw;
  const amount = body.TransAmount || body.Amount || null;
  const paybill = body.BusinessShortCode || body.ShortCode || null;

  const payload = {
    txid,
    phone,
    amount: amount ? parseFloat(amount) : null,
    paybill,
    account_ref: body.BillRefNumber || null,
    business: null,
    source: "daraja",
    raw: body,
    timestamp: body.TransTime || new Date().toISOString(),
  };

  // Avoid duplicate txid inserts
  if (txid) {
    const existing = await transactionModel.findByTxid(txid);
    if (existing) {
      // Update status to confirmed if needed
      await transactionModel.updateStatusById(existing.id, "confirmed");
      return res.json({
        message: "Daraja already exists - marked confirmed",
        existing,
      });
    }
  }

  const inserted = await transactionModel.insertTransaction(payload);

  // Try match with pending SMS
  const smsPending = await db("transactions")
    .where({ source: "sms", status: "pending" })
    .andWhere(function () {
      if (txid) this.where("txid", txid);
      if (phone) this.orWhere("phone", phone);
    })
    .andWhere("amount", payload.amount)
    .first();

  if (smsPending) {
    await transactionModel.updateStatusById(smsPending.id, "confirmed");
    await transactionModel.updateStatusById(inserted.id, "confirmed");
    return res.json({
      message: "Daraja saved and matched pending SMS",
      daraja: inserted,
      sms: smsPending,
    });
  }

  return res.json({
    message: "Daraja saved (no pending SMS matched)",
    daraja: inserted,
  });
}
