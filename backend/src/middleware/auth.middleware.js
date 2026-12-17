import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Admin } from '../models/Admin.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication required', 'UNAUTHORIZED');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'Authentication token missing', 'UNAUTHORIZED');
  }

  const decoded = jwt.verify(token, env.JWT_SECRET);
  const admin = await Admin.findById(decoded.sub).select('-passwordHash');

  if (!admin || !admin.isActive) {
    throw new ApiError(401, 'Admin account is unavailable or inactive', 'UNAUTHORIZED');
  }

  if (admin.passwordChangedAt) {
    const changedTimestamp = Math.floor(admin.passwordChangedAt.getTime() / 1000);
    if (decoded.iat && decoded.iat < changedTimestamp) {
      throw new ApiError(401, 'Password was recently changed. Please log in again.', 'TOKEN_INVALIDATED');
    }
  }

  req.admin = admin;
  next();
});
