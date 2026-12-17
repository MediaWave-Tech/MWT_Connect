import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as domainService from '../services/domain.service.js';

export const listDomains = asyncHandler(async (req, res) => {
  const activeOnly = req.query.activeOnly === 'true';
  const search = typeof req.query.search === 'string' ? req.query.search : '';
  const domains = await domainService.listDomains({ activeOnly, search });
  return ApiResponse.success(res, {
    message: 'Internship domains retrieved',
    data: { domains },
  });
});

export const createDomain = asyncHandler(async (req, res) => {
  const domain = await domainService.createDomain(req.body, req.admin._id);
  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Internship domain created',
    data: { domain },
  });
});

export const updateDomain = asyncHandler(async (req, res) => {
  const domain = await domainService.updateDomain(req.params.id, req.body, req.admin._id);
  return ApiResponse.success(res, {
    message: 'Internship domain updated',
    data: { domain },
  });
});

export const toggleDomain = asyncHandler(async (req, res) => {
  const domain = await domainService.toggleDomainStatus(req.params.id, req.admin._id);
  return ApiResponse.success(res, {
    message: `Domain ${domain.isActive ? 'activated' : 'deactivated'} successfully`,
    data: { domain },
  });
});

export const deleteDomain = asyncHandler(async (req, res) => {
  await domainService.deleteDomain(req.params.id, req.admin._id);
  return ApiResponse.success(res, {
    message: 'Internship domain deleted',
    data: null,
  });
});
