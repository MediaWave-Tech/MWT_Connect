import { z } from 'zod';
import { startOfDayIST } from '../utils/dateIST.js';

const dateStringSchema = z
  .string()
  .trim()
  .min(1, 'Date is required')
  .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid date value');

const optionalDateTimeSchema = z
  .string()
  .trim()
  .optional()
  .default('')
  .refine((val) => !val || !Number.isNaN(new Date(val).getTime()), 'Invalid payment date/time value');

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
  totalFees: z.coerce.number().min(0, 'Total fees cannot be negative').optional().default(0),
};

export const createInternSchema = z
  .object({
    ...baseInternFields,
    feesPaid: z.coerce.number().min(0, 'Paid fees cannot be negative').optional().default(0),
    paymentMethod: z.string().trim().max(60, 'Payment method cannot exceed 60 characters').optional().default('UPI'),
    paidAt: optionalDateTimeSchema,
    paymentNote: z.string().trim().max(500, 'Payment note cannot exceed 500 characters').optional().default(''),
  })
  .refine(
    (data) => {
      const start = startOfDayIST(new Date(data.startDate));
      const end = startOfDayIST(new Date(data.endDate));
      return end.getTime() >= start.getTime();
    },
    {
      message: 'Internship end date cannot be earlier than start date',
      path: ['endDate'],
    }
  )
  .refine((data) => (data.feesPaid ?? 0) <= (data.totalFees ?? 0), {
    message: 'Initial paid fees cannot exceed total fees',
    path: ['feesPaid'],
  });

export const updateInternSchema = z
  .object({
    ...baseInternFields,
    feeAdjustmentReason: z.string().trim().max(500).optional().default(''),
  })
  .refine(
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

export const recordInternFeePaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z
    .string()
    .trim()
    .min(1, 'Please enter or select a payment method')
    .max(60, 'Payment method cannot exceed 60 characters'),
  paidAt: optionalDateTimeSchema,
  note: z.string().trim().max(500, 'Note cannot exceed 500 characters').optional().default(''),
});

export const adjustInternFeesSchema = z.object({
  totalFees: z.coerce.number().min(0, 'Total fees cannot be negative'),
  reason: z.string().trim().max(500, 'Reason cannot exceed 500 characters').optional().default(''),
});
