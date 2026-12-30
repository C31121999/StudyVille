import jwt from "jsonwebtoken";

export const COOKIE_NAME = "studyville_session";
const COOKIE_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

export function verifyToken(token) {
  const payload = jwt.verify(token, process.env.JWT_SECRET);
  if (typeof payload.sub !== "string") throw new Error("Invalid session token.");
  return payload.sub;
}

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: COOKIE_AGE_MS,
    path: "/",
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
}

export function requireAuth(req, res, next) {
  const token = req.cookies[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: "Please sign in to continue." });

  try {
    req.userId = verifyToken(token);
    return next();
  } catch {
    clearAuthCookie(res);
    return res.status(401).json({ error: "Your session expired. Please sign in again." });
  }
}
