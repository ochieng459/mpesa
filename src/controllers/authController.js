import knex from "../db/knex.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

/**
 * Signup new user
 */
export const signup = async (req, res) => {
  const { name, phone, password, pin } = req.body;

  try {
    if (!name || !phone || !password || !pin) {
      return res.status(400).json({ message: "All fields are required" });
    }

    // Check if phone already exists
    const existingUser = await knex("users").where({ phone }).first();
    if (existingUser) {
      return res.status(400).json({ message: "Phone number already registered" });
    }

    // Hash password & PIN
    const hashedPassword = await bcrypt.hash(password, 10);
    const hashedPin = await bcrypt.hash(pin, 10);

    // Insert user
    const [user] = await knex("users")
      .insert({
        name,
        phone,
        password: hashedPassword,
        pin: hashedPin,
      })
      .returning(["id", "name", "phone", "created_at"]);

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, phone: user.phone },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(201).json({ token, user });
  } catch (error) {
    console.error("Signup error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Login user with phone and PIN
 */
export const login = async (req, res) => {
  const { phone, pin } = req.body;

  try {
    const user = await knex("users").where({ phone }).first();
    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    // Compare PIN
    const validPin = await bcrypt.compare(pin, user.pin);
    if (!validPin) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: user.id, phone: user.phone },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Server error" });
  }
};
