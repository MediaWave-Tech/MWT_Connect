import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as projectService from '../services/project.service.js';

export const listProjects = asyncHandler(async (req, res) => {
  const result = await projectService.listProjects(req.query);
  return ApiResponse.success(res, {
    message: 'Projects retrieved',
    data: { projects: result.items },
    meta: result.meta,
  });
});

export const getProject = asyncHandler(async (req, res) => {
  const project = await projectService.getProjectById(req.params.id);
  return ApiResponse.success(res, {
    message: 'Project retrieved',
    data: { project },
  });
});

export const createProject = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.body, req.admin._id);
  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Project created successfully',
    data: { project },
  });
});

export const updateProject = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.params.id, req.body, req.admin._id);
  return ApiResponse.success(res, {
    message: 'Project updated successfully',
    data: { project },
  });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const project = await projectService.updateProjectStatus(req.params.id, req.body, req.admin._id);
  return ApiResponse.success(res, {
    message: 'Project status updated',
    data: { project },
  });
});

export const recordPayment = asyncHandler(async (req, res) => {
  const project = await projectService.recordProjectPayment(req.params.id, req.body, req.admin._id);
  return ApiResponse.success(res, {
    message: 'Payment recorded successfully',
    data: { project },
  });
});

export const adjustCost = asyncHandler(async (req, res) => {
  const project = await projectService.adjustProjectCost(req.params.id, req.body, req.admin._id);
  return ApiResponse.success(res, {
    message: 'Project cost adjusted successfully',
    data: { project },
  });
});

export const deleteProject = asyncHandler(async (req, res) => {
  await projectService.deleteProject(req.params.id, req.admin._id);
  return ApiResponse.success(res, {
    message: 'Project deleted successfully',
    data: null,
  });
});
