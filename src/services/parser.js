// src/services/parser.js
// Heuristic parser for common M-Pesa SMS templates
function parseMpesaSms(text) {
  if (!text) return {};

  const t = text.replace(/\u00A0/g, ' ').trim();

  // txid - common pattern: ~6-12 alnum uppercase
  const txMatch = t.match(/[A-Z0-9]{6,12}/i);
  const txid = txMatch ? txMatch[0] : null;

  // amount patterns: Ksh500.00, Ksh 500, KES 500, 500.00
  const amountMatch = t.match(/(?:Ksh|KES|KSh|KES\.|USD|UGX)?\s*([0-9,]+(?:\.[0-9]{1,2})?)/i);
  const amount = amountMatch ? parseFloat(amountMatch[1].replace(/,/g, '')) : null;

  // paybill/till code
  const paybillMatch = t.match(/(?:Paybill|PayBill|Till|to)\s*[:\-\s]?\s*(\d{4,8})/i);
  const paybill = paybillMatch ? paybillMatch[1] : null;

  // phone (07xxxxxxxx or 2547xxxxxxxx)
  const phoneMatch = t.match(/(07[0-9]{8}|2547[0-9]{8})/);
  const phone = phoneMatch ? phoneMatch[0] : null;

  // account ref after words like "Account", "Acct", "for"
  const acctMatch = t.match(/(?:Acct|Account|Ref|for|BillRefNumber|BillRef)\s*[:\-\s]?\s*([A-Za-z0-9- ]{1,30})/i);
  const account_ref = acctMatch ? acctMatch[1].trim() : null;

  // business name patterns
  const businessMatch = t.match(/(?:sent to|to|paid to)\s+([A-Za-z0-9 &\.\-']{2,40})/i);
  const business = businessMatch ? businessMatch[1].trim() : null;

  return {
    txid,
    amount,
    paybill,
    phone,
    account_ref,
    business,
    raw: t
  };
}

module.exports = { parseMpesaSms };
