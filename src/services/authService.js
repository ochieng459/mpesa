// src/services/authService.js
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import db from "../db/knex.js"; // adjust if your knex instance file path is different

// Create a new user
export const registerUser = async ({ name, email, password }) => {
  const hashedPassword = await bcrypt.hash(password, 10);

  const [user] = await db("users")
    .insert({ name, email, password: hashedPassword })
    .returning(["id", "name", "email", "created_at"]);

  return user;
};

// Login user
export const loginUser = async ({ email, password }) => {
  const user = await db("users").where({ email }).first();
  if (!user) throw new Error("Invalid credentials");

  const isValid = await bcrypt.compare(password, user.password);
  if (!isValid) throw new Error("Invalid credentials");

  const token = jwt.sign(
    { id: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  return { token, user: { id: user.id, name: user.name, email: user.email } };
};
