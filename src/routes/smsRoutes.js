import express from "express";
import {
  receiveSms,
  handleIncomingSms,
  getAllTransactions
} from "../controllers/smsController.js";

const router = express.Router();

// Save manual transaction
router.post("/manual", receiveSms);

// Handle real MPESA SMS
router.post("/incoming", handleIncomingSms);

// Get all transactions
router.get("/transactions", getAllTransactions);

// export to csv
router.get("/transactions/export", getAllTransactions);

export default router;
