import jwt from "jsonwebtoken";

// Attaches req.userId when a valid token is sent. Never blocks the request.
export function optionalAuth(req, _res, next) {
  req.clientId = req.headers["x-client-id"] || null;
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    try {
      const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET);
      req.userId = payload.id;
    } catch {
      /* invalid token -> treated as guest */
    }
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.userId) return res.status(401).json({ error: "Please log in first." });
  next();
}
