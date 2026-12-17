import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendExportResponse } from '../utils/csvExport.js';
import * as reportService from '../services/report.service.js';

export const getOverview = asyncHandler(async (req, res) => {
  const overview = await reportService.getReportsOverview({
    from: req.query.from,
    to: req.query.to,
  });
  return ApiResponse.success(res, {
    message: 'Reports overview retrieved',
    data: overview,
  });
});

export const exportReport = asyncHandler(async (req, res) => {
  const dataset = await reportService.buildReportExportData({
    type: req.query.type || 'pending-payments',
    from: req.query.from,
    to: req.query.to,
  });

  return sendExportResponse(res, {
    ...dataset,
    format: req.query.format || 'csv',
  });
});
