// src/routes/aiRoutes.js
import express from "express";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { PaybillsModel } from "../models/paybillsModel.js";

dotenv.config();
const router = express.Router();

// Initialize Gemini (ensure GEMINI_API_KEY is in your .env)
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

/**
 * POST /api/ai/chat
 * Body: { message: string, userId: string }
 */
router.post("/chat", async (req, res) => {
  try {
    const { message, userId } = req.body;
    if (!message || !userId) {
      return res.status(400).json({ error: "Message and userId are required" });
    }

    // System prompt instructs the model to return a special fetch command for bill payments
    const systemPrompt = `
You are Bora AI — the financial assistant inside the Bora Pay app.
You help users pay bills (till or paybill), detect scams, and manage scheduled transfers.
If a user asks to "pay" a saved bill (e.g., "pay my rent", "pay water bill"),
respond ONLY with the exact text: Fetch bill details for [bill name]
(Example: "Fetch bill details for rent").
For all other queries, answer normally and concisely.
Always avoid giving or requesting PINs directly — the frontend will handle PIN entry.
`;

    // Use simple string input (system + user). This format works with gemini-2.5-flash.
    const prompt = `${systemPrompt}\nUser: ${message}`;

    const result = await model.generateContent(prompt);
    // get the generated text reply
    const aiResponse = result.response?.text?.() ?? String(result);

    // If model asked us to fetch bill details, proceed to DB lookup
    const billMatch = aiResponse.match(/Fetch bill details for (.+)/i);
    if (billMatch) {
      const billName = billMatch[1].trim().toLowerCase();

      const bill = await PaybillsModel.getBillByName(userId, billName);
      if (!bill) {
        return res.json({
          reply: `I couldn’t find any saved ${billName} bill. Would you like to add it?`,
        });
      }

      // Build appropriate payment identifier text depending on payment_mode
      const paymentIdText =
        bill.payment_mode && bill.payment_mode.toLowerCase() === "paybill"
          ? `Paybill: ${bill.paybill_number}, Account: ${bill.account_number}`
          : `Till: ${bill.till_number}`;

      return res.json({
        reply: `I found your ${bill.bill_name} (${paymentIdText}), Amount: ${bill.amount}. Should I start the payment?`,
        bill,
      });
    }

    // Not a bill-fetch request — return Gemini's reply to frontend
    return res.json({ reply: aiResponse });
  } catch (error) {
    console.error("Gemini Error:", error);
    // expose a friendly message but keep raw error out of response for security
    return res.status(500).json({ error: "Something went wrong with the AI request." });
  }
});

export default router;
