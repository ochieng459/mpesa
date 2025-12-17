const API_KEY = process.env.API_KEY || "ochiengbrianowino";

export function apiKeyMiddleware(req, res, next) {
  // Allow health probes
  if (req.path === "/" || (req.method === "GET" && req.path === "/")) return next();

  const key = req.headers["x-api-key"] || req.query.api_key;

  if (!key || key !== API_KEY) {
    return res.status(401).json({ error: "Unauthorized - missing or invalid API key" });
  }

  next();
}
