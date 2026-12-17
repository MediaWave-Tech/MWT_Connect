import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as dashboardService from '../services/dashboard.service.js';

export const getOverview = asyncHandler(async (_req, res) => {
  const overview = await dashboardService.getDashboardOverview();
  return ApiResponse.success(res, {
    statusCode: 200,
    message: 'Dashboard overview retrieved',
    data: overview,
  });
});
