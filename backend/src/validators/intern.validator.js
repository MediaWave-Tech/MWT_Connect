import { z } from 'zod';
import { startOfDayIST } from '../utils/dateIST.js';

const dateStringSchema = z
  .string()
  .trim()
  .min(1, 'Date is required')
  .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid date value');

const baseInternFields = {
  studentName: z
    .string()
    .trim()
    .min(2, 'Student name must be at least 2 characters')
    .max(100, 'Student name cannot exceed 100 characters'),
  mobileNumber: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{10,15}$/, 'Enter a valid 10–15 digit mobile number'),
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  collegeName: z
    .string()
    .trim()
    .min(2, 'College name is required')
    .max(160, 'College name cannot exceed 160 characters'),
  academicYear: z.string().trim().min(1, 'Academic year is required').max(40),
  department: z.string().trim().min(1, 'Department is required').max(100),
  domain: z.string().trim().regex(/^[0-9a-fA-F]{24}$/, 'Select a valid internship domain'),
  city: z.string().trim().min(2, 'City is required').max(80),
  startDate: dateStringSchema,
  endDate: dateStringSchema,
  certificateStatus: z.enum(['Not Issued', 'In Progress', 'Issued']).optional().default('Not Issued'),
  notes: z.string().trim().max(1000, 'Notes cannot exceed 1000 characters').optional().default(''),
};

export const createInternSchema = z.object(baseInternFields).refine(
  (data) => {
    const start = startOfDayIST(new Date(data.startDate));
    const end = startOfDayIST(new Date(data.endDate));
    return end.getTime() >= start.getTime();
  },
  {
    message: 'Internship end date cannot be earlier than start date',
    path: ['endDate'],
  }
);

export const updateInternSchema = z.object(baseInternFields).refine(
  (data) => {
    const start = startOfDayIST(new Date(data.startDate));
    const end = startOfDayIST(new Date(data.endDate));
    return end.getTime() >= start.getTime();
  },
  {
    message: 'Internship end date cannot be earlier than start date',
    path: ['endDate'],
  }
);
