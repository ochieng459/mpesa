import express from "express";
import { verifyToken } from "../middleware/authMiddleware.js";
import {
  createEscrow,
  releaseEscrow,
  cancelEscrow,
  getEscrows,
  getMyEscrows, // ✅ Added this import
} from "../controllers/escrowController.js";

const router = express.Router();

// 🔒 Protect all escrow routes with verifyToken
router.post("/create", verifyToken, createEscrow);
router.post("/release", verifyToken, releaseEscrow);
router.post("/cancel", verifyToken, cancelEscrow);
router.get("/", verifyToken, getEscrows);
router.get("/my", verifyToken, getMyEscrows); // ✅ Works now

export default router;
