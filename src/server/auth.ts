import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { Request, Response, NextFunction } from "express";

const JWT_SECRET = process.env.SECRET_KEY || "SUPER_SECRET_JWT_SIGNING_KEY_DO_NOT_USE_IN_PRODUCTION";
const REFRESH_JWT_SECRET = process.env.REFRESH_SECRET_KEY || "SUPER_SECRET_REFRESH_JWT_SIGNING_KEY_DO_NOT_USE_IN_PRODUCTION";

export interface UserPayload {
  userId: number;
  email: string;
  role: "admin" | "doctor" | "patient";
  firstName: string;
  lastName: string;
}

export interface AuthRequest extends Request {
  user?: UserPayload;
}

// Hash password
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

// Compare password
export async function comparePassword(password: string, hashed: string): Promise<boolean> {
  return bcrypt.compare(password, hashed);
}

// Generate Access Token
export function generateAccessToken(user: UserPayload): string {
  return jwt.sign(
    {
      userId: user.userId,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
    },
    JWT_SECRET,
    { expiresIn: "30m" }
  );
}

// Generate Refresh Token
export function generateRefreshToken(user: UserPayload): string {
  return jwt.sign(
    {
      userId: user.userId,
      email: user.email,
    },
    REFRESH_JWT_SECRET,
    { expiresIn: "7d" }
  );
}

// Verify Access Token
export function verifyAccessToken(token: string): UserPayload {
  return jwt.verify(token, JWT_SECRET) as UserPayload;
}

// Verify Refresh Token
export function verifyRefreshToken(token: string): { userId: number; email: string } {
  return jwt.verify(token, REFRESH_JWT_SECRET) as { userId: number; email: string };
}

// Authentication Middleware
export function authenticateToken(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ error: "Access token is required" });
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = payload;
    next();
  } catch (error) {
    console.error("Token verification failed:", error);
    return res.status(403).json({ error: "Invalid or expired access token" });
  }
}

// Role Authorization Middleware Maker
export function authorizeRoles(...allowedRoles: ("admin" | "doctor" | "patient")[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required" });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: `Forbidden: Only ${allowedRoles.join(" or ")} are allowed to perform this action` });
    }

    next();
  };
}
