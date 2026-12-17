import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as activityLogService from '../services/activityLog.service.js';

export const listActivityLogs = asyncHandler(async (req, res) => {
  const result = await activityLogService.listActivityLogs(req.query);
  return ApiResponse.success(res, {
    message: 'Activity logs retrieved',
    data: { logs: result.logs },
    meta: result.meta,
  });
});
