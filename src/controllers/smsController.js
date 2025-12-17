import db from "../db/knex.js";
import ExcelJS from "exceljs";
import pkg from "json2csv";
const { Parser: Json2CsvParser } = pkg;

/**
 * Save SMS transaction manually (used when user enters payment info manually)
 */
export async function receiveSms(req, res) {
  try {
    const { phone, amount, paybill, account_ref, business, timestamp } = req.body;

    if (!phone || !amount || !paybill) {
      return res
        .status(400)
        .json({ error: "Missing required fields (phone, amount, paybill)" });
    }

    const [txid] = await db("transactions")
      .insert({
        phone,
        amount,
        paybill,
        account_ref,
        business,
        timestamp,
        source: "sms",
        status: "pending",
        raw: req.body,
      })
      .returning("id");

    res.status(201).json({ success: true, id: txid });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
}

/**
 * Auto-verify transactions by parsing real M-Pesa SMS messages
 */
export async function handleIncomingSms(req, res) {
  try {
    const { message } = req.body;

    if (!message) {
      return res
        .status(400)
        .json({ success: false, error: "Missing SMS message" });
    }

    const txidMatch = message.match(/\b[A-Z0-9]{8,}\b/);
    const amountMatch = message.match(/Ksh([\d,]+\.\d{2})/);
    const accountMatch = message.match(/account\s([\w-]+)/i);
    const businessMatch = message.match(/sent to\s([\w\s]+)/i);

    const txid = txidMatch ? txidMatch[0] : null;
    const amount = amountMatch
      ? parseFloat(amountMatch[1].replace(/,/g, ""))
      : null;
    const account_ref = accountMatch ? accountMatch[1].trim() : null;
    const business = businessMatch ? businessMatch[1].trim() : null;

    if (!txid || !amount) {
      return res
        .status(400)
        .json({ success: false, error: "Unable to parse SMS" });
    }

    const pendingTx = await db("transactions")
      .where({ status: "pending" })
      .andWhere((qb) => {
        qb.where("amount", amount);
        if (account_ref) qb.orWhere("account_ref", account_ref);
        if (business) qb.orWhere("business", business);
      })
      .first();

    if (pendingTx) {
      await db("transactions")
        .where({ id: pendingTx.id })
        .update({
          txid,
          source: "sms",
          status: "confirmed",
          updated_at: db.fn.now(),
        });

      return res.json({
        success: true,
        message: "Transaction confirmed via SMS",
        matched: pendingTx.id,
      });
    } else {
      await db("transactions").insert({
        txid,
        amount,
        account_ref,
        business,
        source: "sms",
        status: "mismatch",
        raw: JSON.stringify({ message }),
      });

      return res.json({
        success: false,
        message: "No matching transaction found, saved as mismatch",
      });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}

/**
 * Get all transactions (with filters, pagination, sorting + export to Excel/CSV)
 */
export async function getAllTransactions(req, res) {
  try {
    // Pagination defaults
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    // Extract filters and sorting inputs
    const {
      phone,
      status,
      business,
      from,
      to,
      search,
      sort,
      sortBy,
      sortOrder,
      sortProfile,
      export: exportType, // 'excel' or 'csv'
    } = req.query;

    const query = db("transactions");

    // ──────────────── 🔍 FILTERING ────────────────
    if (phone) query.where("phone", "like", `%${phone}%`);
    if (status) query.where("status", status);
    if (business) query.where("business", "ilike", `%${business}%`);
    if (from) query.where("created_at", ">=", new Date(from));
    if (to) query.where("created_at", "<=", new Date(to));

    if (search) {
      query.andWhere((qb) => {
        qb.where("phone", "like", `%${search}%`)
          .orWhere("business", "ilike", `%${search}%`)
          .orWhere("account_ref", "ilike", `%${search}%`)
          .orWhere("txid", "ilike", `%${search}%`);
      });
    }

    // ──────────────── 🔢 COUNT BEFORE PAGINATION ────────────────
    const [{ count }] = await query.clone().count("* as count");

    // ──────────────── 🔹 ADVANCED SORTING ────────────────
    const tableColumns = await db("transactions").columnInfo();
    const validColumns = Object.keys(tableColumns);

    const sortProfiles = {
      recent: [{ column: "created_at", order: "desc" }],
      highvalue: [{ column: "amount", order: "desc" }],
      business: [
        { column: "business", order: "asc" },
        { column: "created_at", order: "desc" },
      ],
    };

    let orderBys = [];

    // 1️⃣ Preset profile
    if (sortProfile && sortProfiles[sortProfile]) {
      orderBys = sortProfiles[sortProfile];
    }

    // 2️⃣ Manual multi-sort (?sort=amount:desc,status:asc)
    if (!orderBys.length && sort) {
      const sortParams = sort.split(",");
      sortParams.forEach((s) => {
        const [col, dir] = s.split(":");
        if (col && validColumns.includes(col.trim())) {
          orderBys.push({
            column: col.trim(),
            order: dir === "asc" ? "asc" : "desc",
          });
        }
      });
    }

    // 3️⃣ Basic single sort (?sortBy=amount&sortOrder=asc)
    if (!orderBys.length && sortBy) {
      const col = validColumns.includes(sortBy) ? sortBy : "created_at";
      const dir = sortOrder === "asc" ? "asc" : "desc";
      orderBys.push({ column: col, order: dir });
    }

    // 4️⃣ Default fallback
    if (!orderBys.length) {
      orderBys.push({ column: "created_at", order: "desc" });
    }

    // Apply sorting
    orderBys.forEach((o) => {
      if (o.column === "amount") {
        query.orderByRaw(`CAST(amount AS DECIMAL) ${o.order.toUpperCase()}`);
      } else {
        query.orderBy(o.column, o.order);
      }
    });

    // ──────────────── 📦 FETCH DATA ────────────────
    const data = await query.select("*").limit(limit).offset(offset);

    // ──────────────── 🧾 EXPORT LOGIC ────────────────
    if (exportType) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const filenameBase = `transactions_${timestamp}`;

      if (exportType === "excel") {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Transactions");

        // Define headers
        sheet.columns = Object.keys(data[0] || {}).map((key) => ({
          header: key.toUpperCase(),
          key,
          width: 20,
        }));

        // Add rows
        sheet.addRows(data);

        // Auto filter + style header
        sheet.autoFilter = "A1:" + String.fromCharCode(64 + sheet.columns.length) + "1";
        sheet.getRow(1).font = { bold: true };
        sheet.getRow(1).alignment = { horizontal: "center" };

        // Send Excel file
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename=${filenameBase}.xlsx`);
        await workbook.xlsx.write(res);
        return res.end();
      }

      if (exportType === "csv") {
        const json2csv = new Json2CsvParser();
        const csv = json2csv.parse(data);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=${filenameBase}.csv`);
        return res.send(csv);
      }

      return res.status(400).json({ success: false, error: "Invalid export type. Use 'excel' or 'csv'." });
    }

    // ──────────────── 📤 JSON RESPONSE ────────────────
    res.json({
      success: true,
      page,
      limit,
      total: parseInt(count),
      totalPages: Math.ceil(count / limit),
      sortedBy: orderBys,
      filters: { phone, status, business, from, to, search },
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Error fetching transactions:", err);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}
