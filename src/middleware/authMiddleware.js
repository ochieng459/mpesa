import jwt from "jsonwebtoken";

export const verifyToken = (req, res, next) => {
  try {
    // Get the token from headers (case insensitive)
    const authHeader =
      req.headers["authorization"] || req.headers["Authorization"];

    // Check if header exists and starts with "Bearer "
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res
        .status(401)
        .json({ message: "Access denied. No token provided or invalid format." });
    }

    // Extract token from "Bearer <token>"
    const token = authHeader.split(" ")[1];
    if (!token) {
      return res
        .status(401)
        .json({ message: "Access denied. Token missing after Bearer." });
    }

    // Verify token validity
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Attach decoded user info to the request object
    req.user = decoded;

    // Continue to next middleware/controller
    next();
  } catch (error) {
    console.error("🔒 JWT Verification Error:", error.message);
    return res
      .status(403)
      .json({ message: "Invalid or expired token. Please log in again." });
  }
};
