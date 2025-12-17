import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import routes from "./routes/index.js"; // main router
import { errorHandler } from "./middleware/errorHandler.js";
import authRoutes from "./routes/authRoutes.js";
import walletRoutes from "./routes/walletRoutes.js";
import escrowRoutes from "./routes/escrowRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import usersRoutes from "./routes/users.js"; // ✅ ADD THIS LINE

const app = express();

app.use(cors({
  origin: "*",
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

app.use(helmet());
app.use(express.json());
app.use(morgan("dev"));

// ✅ App routes
app.use("/api/auth", authRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api/escrow", escrowRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/users", usersRoutes); // ✅ ADD THIS LINE

// ✅ Mount all general routes (Daraja, SMS, etc.)
app.use("/api", routes);

// ✅ Health route
app.get("/", (req, res) => {
  res.send("Mpesa Verifier API is running 🚀");
});

// ✅ Error handler (must be last)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
