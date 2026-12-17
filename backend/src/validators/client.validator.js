import { z } from 'zod';
import { startOfDayIST } from '../utils/dateIST.js';

const dateStringSchema = z
  .string()
  .trim()
  .min(1, 'Date is required')
  .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid date value');

export const initialProjectSchema = z
  .object({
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
    status: z
      .enum(['Planning', 'In Progress', 'On Hold', 'Completed', 'Cancelled'])
      .default('Planning'),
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

const baseClientFields = {
  clientName: z
    .string()
    .trim()
    .min(2, 'Client name must be at least 2 characters')
    .max(120, 'Client name cannot exceed 120 characters'),
  contactNumber: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{10,15}$/, 'Enter a valid 10–15 digit contact number'),
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  address: z
    .string()
    .trim()
    .min(3, 'Address is required')
    .max(400, 'Address cannot exceed 400 characters'),
  internalNotes: z
    .string()
    .trim()
    .max(1500, 'Internal notes cannot exceed 1500 characters')
    .optional()
    .default(''),
};

export const createClientSchema = z.object({
  ...baseClientFields,
  initialProject: initialProjectSchema.optional(),
});

export const updateClientSchema = z.object(baseClientFields);
