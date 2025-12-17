import express from "express";
import {
  getBalance,
  sendMoney,
  depositMoney,
  getTransactions,
} from "../controllers/walletController.js";
import { verifyToken } from "../middleware/authMiddleware.js";

const router = express.Router();

// ✅ Wallet routes (filter by phone handled in controller)
router.get("/balance", verifyToken, getBalance);
router.post("/send", verifyToken, sendMoney);
router.post("/deposit", verifyToken, depositMoney);
router.get("/transactions", verifyToken, getTransactions);

export default router;
