import { Router } from "express";
import { apiKeyMiddleware } from "../middleware/apiKey.js";

import smsRoutes from "./sms.js";
import darajaRoutes from "./daraja.js";
import verifyRoutes from "./verify.js";
import transactionsRoutes from "./transactions.js";
import usersRoutes from "./users.js"; // ✅ ADD THIS

const router = Router();

// Apply API key middleware globally (protect all routes except public ones)
router.use(apiKeyMiddleware);

router.use("/sms", smsRoutes);
router.use("/daraja-webhook", darajaRoutes);
router.use("/verify", verifyRoutes);
router.use("/transactions", transactionsRoutes);
router.use("/users", usersRoutes); // ✅ ADD THIS

export default router;
