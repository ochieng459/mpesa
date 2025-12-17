import { User } from "../models/usersModel.js";
import { hashPassword, comparePassword } from "../utils/hash.js";
import jwt from "jsonwebtoken";

export async function registerUser(name, email, password) {
  const existing = await User.findByEmail(email);
  if (existing) {
    throw new Error("Email already registered");
  }

  const hashed = await hashPassword(password);
  return await User.create({ name, email, password: hashed });
}

export async function loginUser(email, password) {
  const user = await User.findByEmail(email);
  if (!user) throw new Error("User not found");

  const valid = await comparePassword(password, user.password);
  if (!valid) throw new Error("Invalid password");

  const token = jwt.sign(
    { id: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  return { token, user: { id: user.id, name: user.name, email: user.email } };
}
