import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendExportResponse } from '../utils/csvExport.js';
import { toISTDateString } from '../utils/dateIST.js';
import * as clientService from '../services/client.service.js';

export const listClients = asyncHandler(async (req, res) => {
  const result = await clientService.listClients(req.query);
  return ApiResponse.success(res, {
    message: 'Clients retrieved',
    data: { clients: result.items },
    meta: result.meta,
  });
});

export const exportClients = asyncHandler(async (req, res) => {
  const clients = await clientService.exportClients(req.query);
  const headers = [
    { key: 'clientCode', label: 'Client Code' },
    { key: 'clientName', label: 'Client Name' },
    { key: 'contactNumber', label: 'Contact Number' },
    { key: 'email', label: 'Email Address' },
    { key: 'projectTitle', label: 'Primary Project Title' },
    { key: 'projectCount', label: 'Total Projects' },
    { key: 'totalProjectCost', label: 'Total Project Cost' },
    { key: 'totalAmountPaid', label: 'Amount Paid' },
    { key: 'totalPendingAmount', label: 'Pending Amount' },
    { key: 'startDateIST', label: 'Start Date' },
    { key: 'expectedEndDateIST', label: 'Expected End Date' },
    { key: 'projectStatus', label: 'Project Status' },
    { key: 'registrationDateIST', label: 'Registration Date' },
  ];

  const rows = clients.map((item) => ({
    clientCode: item.clientCode,
    clientName: item.clientName,
    contactNumber: item.contactNumber,
    email: item.email,
    projectTitle: item.primaryProject?.projectTitle || 'No Projects',
    projectCount: item.projectCount || 0,
    totalProjectCost: item.totalProjectCost || 0,
    totalAmountPaid: item.totalAmountPaid || 0,
    totalPendingAmount: item.totalPendingAmount || 0,
    startDateIST: item.primaryProject?.startDate ? toISTDateString(item.primaryProject.startDate) : '',
    expectedEndDateIST: item.primaryProject?.expectedCompletionDate
      ? toISTDateString(item.primaryProject.expectedCompletionDate)
      : '',
    projectStatus: item.primaryProject?.status || 'Onboarded',
    registrationDateIST: toISTDateString(item.registrationDate),
  }));

  return sendExportResponse(res, {
    filenameBase: `mwt-clients-${toISTDateString()}`,
    sheetName: 'Clients',
    headers,
    rows,
    format: req.query.format || 'csv',
  });
});

export const getClient = asyncHandler(async (req, res) => {
  const client = await clientService.getClientById(req.params.id);
  return ApiResponse.success(res, {
    message: 'Client profile retrieved',
    data: { client },
  });
});

export const createClient = asyncHandler(async (req, res) => {
  const client = await clientService.createClient(req.body, req.admin._id);
  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Client registered successfully',
    data: { client },
  });
});

export const updateClient = asyncHandler(async (req, res) => {
  const client = await clientService.updateClient(req.params.id, req.body, req.admin._id);
  return ApiResponse.success(res, {
    message: 'Client updated successfully',
    data: { client },
  });
});

export const deleteClient = asyncHandler(async (req, res) => {
  const cascade = req.query.cascade === 'true';
  await clientService.deleteClient(req.params.id, { cascade }, req.admin._id);
  return ApiResponse.success(res, {
    message: 'Client deleted successfully',
    data: null,
  });
});
