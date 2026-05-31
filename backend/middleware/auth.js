/**
 * JWT middleware — protects admin routes
 */
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import { asyncHandler, AppError } from './errorHandler.js';

export const requireAdmin = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) throw new AppError('No token provided', 401);

  const token = authHeader.split(' ')[1];
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET || 'change_me');
  } catch {
    throw new AppError('Invalid or expired token', 401);
  }

  const admin = await Admin.findById(decoded.id).select('-passwordHash');
  if (!admin) throw new AppError('Admin not found', 401);

  req.admin = admin;
  next();
});

/** Superadmin-only gate */
export const requireSuperAdmin = (req, res, next) => {
  if (req.admin?.role !== 'superadmin') throw new AppError('Superadmin access required', 403);
  next();
};
