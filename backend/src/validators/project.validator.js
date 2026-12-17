import { z } from 'zod';
import { startOfDayIST } from '../utils/dateIST.js';

const dateStringSchema = z
  .string()
  .trim()
  .min(1, 'Date is required')
  .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid date value');

export const PROJECT_STATUSES = ['Planning', 'In Progress', 'On Hold', 'Completed', 'Cancelled'];

export const createProjectSchema = z
  .object({
    client: z.string().trim().regex(/^[0-9a-fA-F]{24}$/, 'Select a valid client'),
    projectTitle: z
      .string()
      .trim()
      .min(2, 'Project title must be at least 2 characters')
      .max(150, 'Project title cannot exceed 150 characters'),
    projectDescription: z
      .string()
      .trim()
      .min(2, 'Project description is required')
      .max(2000, 'Project description cannot exceed 2000 characters'),
    startDate: dateStringSchema,
    expectedCompletionDate: dateStringSchema,
    projectCost: z.coerce.number().min(0, 'Project cost cannot be negative'),
    amountPaid: z.coerce.number().min(0, 'Amount paid cannot be negative').default(0),
    status: z.enum(PROJECT_STATUSES).default('Planning'),
    internalNotes: z.string().trim().max(1500).optional().default(''),
  })
  .refine(
    (data) => startOfDayIST(new Date(data.expectedCompletionDate)) >= startOfDayIST(new Date(data.startDate)),
    {
      message: 'Expected completion date cannot be earlier than project start date',
      path: ['expectedCompletionDate'],
    }
  )
  .refine((data) => data.amountPaid <= data.projectCost, {
    message: 'Amount paid cannot exceed project cost',
    path: ['amountPaid'],
  });

export const updateProjectSchema = z
  .object({
    client: z.string().trim().regex(/^[0-9a-fA-F]{24}$/, 'Select a valid client'),
    projectTitle: z
      .string()
      .trim()
      .min(2, 'Project title must be at least 2 characters')
      .max(150, 'Project title cannot exceed 150 characters'),
    projectDescription: z
      .string()
      .trim()
      .min(2, 'Project description is required')
      .max(2000, 'Project description cannot exceed 2000 characters'),
    startDate: dateStringSchema,
    expectedCompletionDate: dateStringSchema,
    status: z.enum(PROJECT_STATUSES),
    internalNotes: z.string().trim().max(1500).optional().default(''),
  })
  .refine(
    (data) => startOfDayIST(new Date(data.expectedCompletionDate)) >= startOfDayIST(new Date(data.startDate)),
    {
      message: 'Expected completion date cannot be earlier than project start date',
      path: ['expectedCompletionDate'],
    }
  );

export const updateProjectStatusSchema = z.object({
  status: z.enum(PROJECT_STATUSES),
  note: z.string().trim().max(500).optional().default(''),
});

export const recordPaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paidAt: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || !Number.isNaN(new Date(val).getTime()), 'Invalid payment date'),
  paymentMethod: z.string().trim().min(2).max(60).optional().default('Bank Transfer'),
  note: z.string().trim().max(500).optional().default(''),
});

export const adjustCostSchema = z.object({
  newProjectCost: z.coerce.number().min(0, 'New project cost cannot be negative'),
  reason: z
    .string()
    .trim()
    .min(5, 'Please provide a clear reason (min 5 characters) for adjusting the project cost')
    .max(500, 'Reason cannot exceed 500 characters'),
});
