import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Admin } from '../models/Admin.js';
import { ApiError } from '../utils/ApiError.js';
import { recordActivity } from './activityLog.service.js';

function signAccessToken(admin) {
  return jwt.sign(
    {
      sub: admin._id.toString(),
      email: admin.email,
      role: admin.role,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

function formatAdmin(admin) {
  return {
    id: admin._id.toString(),
    name: admin.name,
    email: admin.email,
    role: admin.role,
    isActive: admin.isActive,
    lastLoginAt: admin.lastLoginAt,
    createdAt: admin.createdAt,
  };
}

export async function loginAdmin({ email, password }) {
  const admin = await Admin.findOne({ email }).select('+passwordHash');
  if (!admin) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!admin.isActive) {
    throw new ApiError(403, 'This admin account is deactivated', 'ACCOUNT_DISABLED');
  }

  const isPasswordValid = await admin.comparePassword(password);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  admin.lastLoginAt = new Date();
  await admin.save();

  await recordActivity({
    action: 'ADMIN_LOGIN',
    entityType: 'Admin',
    entityId: admin._id,
    entityLabel: admin.email,
    description: `Admin ${admin.name} signed in`,
    performedBy: admin._id,
  });

  const token = signAccessToken(admin);
  return {
    token,
    expiresIn: env.JWT_EXPIRES_IN,
    admin: formatAdmin(admin),
  };
}

export async function getAdminProfile(adminId) {
  const admin = await Admin.findById(adminId);
  if (!admin) {
    throw new ApiError(404, 'Admin profile not found', 'ADMIN_NOT_FOUND');
  }
  return formatAdmin(admin);
}

export async function changeAdminPassword(adminId, { currentPassword, newPassword }) {
  const admin = await Admin.findById(adminId).select('+passwordHash');
  if (!admin) {
    throw new ApiError(404, 'Admin account not found', 'ADMIN_NOT_FOUND');
  }

  const isMatch = await admin.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect', 'INVALID_CURRENT_PASSWORD');
  }

  admin.passwordHash = await Admin.hashPassword(newPassword);
  admin.passwordChangedAt = new Date();
  await admin.save();

  await recordActivity({
    action: 'PASSWORD_CHANGED',
    entityType: 'Admin',
    entityId: admin._id,
    entityLabel: admin.email,
    description: `Admin ${admin.name} updated account password`,
    performedBy: admin._id,
  });

  const token = signAccessToken(admin);
  return {
    token,
    expiresIn: env.JWT_EXPIRES_IN,
    admin: formatAdmin(admin),
  };
}

export async function logoutAdmin(admin) {
  await recordActivity({
    action: 'ADMIN_LOGOUT',
    entityType: 'Admin',
    entityId: admin._id,
    entityLabel: admin.email,
    description: `Admin ${admin.name} signed out`,
    performedBy: admin._id,
  });
}
