import { z } from 'zod';

export const FEE_STATUSES = ['No Fee', 'Unpaid', 'Partial', 'Paid'] as const;
export const FEE_PAYMENT_METHODS = [
  'UPI',
  'Bank Transfer / NEFT',
  'Cash',
  'Card',
  'Cheque',
] as const;

export const internSchema = z
  .object({
    studentName: z
      .string()
      .trim()
      .min(2, 'Student name must be at least 2 characters')
      .max(100, 'Student name cannot exceed 100 characters'),
    mobileNumber: z
      .string()
      .trim()
      .regex(/^[+]?[0-9\s-]{10,15}$/, 'Enter a valid 10–15 digit mobile number'),
    email: z.string().trim().email('Enter a valid email address'),
    collegeName: z.string().trim().min(2, 'College name is required').max(160),
    academicYear: z.string().trim().min(1, 'Academic year is required'),
    department: z.string().trim().min(1, 'Department is required').max(100),
    domain: z.string().trim().min(1, 'Please select an internship domain'),
    city: z.string().trim().min(2, 'City is required').max(80),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().min(1, 'End date is required'),
    certificateStatus: z.enum(['Not Issued', 'In Progress', 'Issued']).default('Not Issued'),
    notes: z.string().trim().max(1000, 'Notes cannot exceed 1000 characters').optional().default(''),
    totalFees: z.coerce.number().min(0, 'Total fees cannot be negative').optional().default(0),
    feesPaid: z.coerce.number().min(0, 'Paid fees cannot be negative').optional().default(0),
    paymentMethod: z.string().trim().max(60, 'Method cannot exceed 60 characters').optional().default('UPI'),
    paidAt: z.string().optional().default(''),
    paymentNote: z.string().trim().max(500, 'Note cannot exceed 500 characters').optional().default(''),
    feeAdjustmentReason: z.string().trim().max(500).optional().default(''),
    isEditMode: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && new Date(data.endDate) < new Date(data.startDate)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'End date cannot be earlier than start date',
        path: ['endDate'],
      });
    }
    if (!data.isEditMode && (data.feesPaid ?? 0) > (data.totalFees ?? 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Paid amount cannot exceed total fees',
        path: ['feesPaid'],
      });
    }
    if (!data.isEditMode && (data.feesPaid ?? 0) > 0 && !data.paymentMethod?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Enter or select a received method',
        path: ['paymentMethod'],
      });
    }
  });

export type InternFormValues = z.infer<typeof internSchema>;

export const recordInternFeePaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z
    .string()
    .trim()
    .min(1, 'Enter or select a payment method')
    .max(60, 'Method cannot exceed 60 characters'),
  paidAt: z.string().min(1, 'Payment date and time is required'),
  note: z.string().trim().max(500, 'Note cannot exceed 500 characters').optional().default(''),
});

export type RecordInternFeePaymentValues = z.infer<typeof recordInternFeePaymentSchema>;

export const adjustInternFeesSchema = z.object({
  totalFees: z.coerce.number().min(0, 'Total fees cannot be negative'),
  reason: z.string().trim().max(500, 'Reason cannot exceed 500 characters').optional().default(''),
});

export type AdjustInternFeesValues = z.infer<typeof adjustInternFeesSchema>;
