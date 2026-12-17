import { z } from 'zod';
import { PROJECT_STATUSES } from './client.schema';

export const projectFormSchema = z
  .object({
    client: z.string().trim().min(1, 'Please select a client'),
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
    startDate: z.string().min(1, 'Start date is required'),
    expectedCompletionDate: z.string().min(1, 'Expected completion date is required'),
    projectCost: z.coerce.number().min(0, 'Project cost cannot be negative').optional().default(0),
    amountPaid: z.coerce.number().min(0, 'Amount paid cannot be negative').optional().default(0),
    status: z.enum(PROJECT_STATUSES).default('Planning'),
    internalNotes: z.string().trim().max(1500).optional().default(''),
    isEditMode: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (
      data.startDate &&
      data.expectedCompletionDate &&
      new Date(data.expectedCompletionDate) < new Date(data.startDate)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Expected completion date cannot be earlier than start date',
        path: ['expectedCompletionDate'],
      });
    }
    if (!data.isEditMode && (data.amountPaid ?? 0) > (data.projectCost ?? 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Amount paid cannot exceed project cost',
        path: ['amountPaid'],
      });
    }
  });

export type ProjectFormValues = z.infer<typeof projectFormSchema>;

export const recordPaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.string().trim().min(2, 'Select a payment method').max(60),
  paidAt: z.string().optional().default(''),
  note: z.string().trim().max(500).optional().default(''),
});

export type RecordPaymentValues = z.infer<typeof recordPaymentSchema>;

export const adjustCostSchema = z.object({
  newProjectCost: z.coerce.number().min(0, 'New project cost cannot be negative'),
  reason: z
    .string()
    .trim()
    .min(5, 'Provide a clear reason (at least 5 characters)')
    .max(500, 'Reason cannot exceed 500 characters'),
});

export type AdjustCostValues = z.infer<typeof adjustCostSchema>;
