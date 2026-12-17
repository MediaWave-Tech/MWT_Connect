import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendExportResponse } from '../utils/csvExport.js';
import { toISTDateString } from '../utils/dateIST.js';
import * as internService from '../services/intern.service.js';

export const listInterns = asyncHandler(async (req, res) => {
  const result = await internService.listInterns(req.query);
  return ApiResponse.success(res, {
    message: 'Interns retrieved',
    data: { interns: result.items },
    meta: result.meta,
  });
});

export const getFilterOptions = asyncHandler(async (_req, res) => {
  const options = await internService.getInternFilterOptions();
  return ApiResponse.success(res, {
    message: 'Intern filter options retrieved',
    data: options,
  });
});

export const exportInterns = asyncHandler(async (req, res) => {
  const interns = await internService.exportInterns(req.query);
  const headers = [
    { key: 'internCode', label: 'Intern Code' },
    { key: 'studentName', label: 'Student Name' },
    { key: 'mobileNumber', label: 'Mobile Number' },
    { key: 'email', label: 'Email Address' },
    { key: 'collegeName', label: 'College Name' },
    { key: 'academicYear', label: 'Academic Year' },
    { key: 'department', label: 'Department' },
    { key: 'domainName', label: 'Internship Domain' },
    { key: 'city', label: 'City' },
    { key: 'startDateIST', label: 'Start Date' },
    { key: 'endDateIST', label: 'End Date' },
    { key: 'durationDays', label: 'Duration (Days)' },
    { key: 'status', label: 'Status' },
    { key: 'certificateStatus', label: 'Certificate Status' },
    { key: 'registrationDateIST', label: 'Registration Date' },
  ];

  const rows = interns.map((item) => ({
    internCode: item.internCode,
    studentName: item.studentName,
    mobileNumber: item.mobileNumber,
    email: item.email,
    collegeName: item.collegeName,
    academicYear: item.academicYear,
    department: item.department,
    domainName: item.domain?.name || 'Unassigned',
    city: item.city,
    startDateIST: toISTDateString(item.startDate),
    endDateIST: toISTDateString(item.endDate),
    durationDays: item.durationDays,
    status: item.status,
    certificateStatus: item.certificateStatus,
    registrationDateIST: toISTDateString(item.registrationDate),
  }));

  return sendExportResponse(res, {
    filenameBase: `mwt-interns-${toISTDateString()}`,
    sheetName: 'Interns',
    headers,
    rows,
    format: req.query.format || 'csv',
  });
});

export const getIntern = asyncHandler(async (req, res) => {
  const intern = await internService.getInternById(req.params.id);
  return ApiResponse.success(res, {
    message: 'Intern record retrieved',
    data: { intern },
  });
});

export const createIntern = asyncHandler(async (req, res) => {
  const intern = await internService.createIntern(req.body, req.admin._id);
  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Intern registered successfully',
    data: { intern },
  });
});

export const updateIntern = asyncHandler(async (req, res) => {
  const intern = await internService.updateIntern(req.params.id, req.body, req.admin._id);
  return ApiResponse.success(res, {
    message: 'Intern record updated successfully',
    data: { intern },
  });
});

export const deleteIntern = asyncHandler(async (req, res) => {
  await internService.deleteIntern(req.params.id, req.admin._id);
  return ApiResponse.success(res, {
    message: 'Intern record deleted successfully',
    data: null,
  });
});
