import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as authService from '../services/auth.service.js';

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginAdmin(req.body);
  return ApiResponse.success(res, {
    statusCode: 200,
    message: 'Login successful',
    data: result,
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const admin = await authService.getAdminProfile(req.admin._id);
  return ApiResponse.success(res, {
    statusCode: 200,
    message: 'Admin profile retrieved',
    data: { admin },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changeAdminPassword(req.admin._id, req.body);
  return ApiResponse.success(res, {
    statusCode: 200,
    message: 'Password updated successfully',
    data: result,
  });
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logoutAdmin(req.admin);
  return ApiResponse.success(res, {
    statusCode: 200,
    message: 'Logged out successfully',
    data: null,
  });
});
