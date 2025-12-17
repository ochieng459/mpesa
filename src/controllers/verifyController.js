import transactionModel from "../models/transactionModel.js";

export async function verify(req, res) {
  try {
    let { phone, amount, paybill, txid } = req.body;

    if (!phone && !txid) {
      return res.status(400).json({ error: "phone or txid required" });
    }

    // Normalize amount
    if (amount) amount = parseFloat(amount);

    // 1️⃣ If txid is provided, use it directly
    if (txid) {
      const row = await transactionModel.findByTxid(txid);
      if (!row) return res.json({ verified: false, reason: "txid not found" });
      return res.json({ verified: true, record: row }); // ✅ Treat txid as always verified
    }

    // 2️⃣ Otherwise match SMS record that is not yet used
    const record = await transactionModel.findSmsPendingByPhoneAmount({ phone, amount, paybill });

    if (!record) return res.json({ verified: false, reason: "no matching record" });

    // Mark record as used so it cannot be reused
    // Mark record as used so it cannot be reused
await transactionModel.markUsedById(record.id);

// Fetch the updated record again
const updated = await transactionModel.findById(record.id);

// Return the latest version
return res.json({
  verified: true,
  record: updated,
  message: "Transaction verified successfully",
  downloadUrl: `/download/${record.id}`,
});

  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Server error" });
  }
}
