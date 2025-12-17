import { Router } from "express";
import knex from "../db/knex.js"; // ✅ to query PostgreSQL
import { verifyToken } from "../middleware/authMiddleware.js";

const router = Router();

// 🔍 Existing: search by phone
router.get("/search", async (req, res) => {
  try {
    const { phone } = req.query;
    if (!phone) return res.status(400).json({ error: "Phone number is required" });

    const user = await knex("users").where({ phone }).first();
    if (!user) return res.status(404).json({ error: "User not found" });

    res.json({ name: user.name, phone: user.phone });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 👤 NEW: get logged-in user profile
router.get("/me", verifyToken, async (req, res) => {
  try {
    const userId = req.user.id; // set by verifyToken middleware
    const user = await knex("users").where({ id: userId }).first();

    if (!user) return res.status(404).json({ error: "User not found" });

    // Add placeholder avatar if none
    const avatarUrl = user.avatar_url || "https://i.pravatar.cc/150?img=3";

    res.json({
      id: user.id,
      name: user.name,
      phone: user.phone,
      avatar: avatarUrl,
    });
  } catch (err) {
    console.error("Error fetching profile:", err);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
