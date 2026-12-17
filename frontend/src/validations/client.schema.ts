import { z } from 'zod';

export const PROJECT_STATUSES = ['Planning', 'In Progress', 'On Hold', 'Completed', 'Cancelled'] as const;

export const clientRegistrationSchema = z
  .object({
    clientName: z
      .string()
      .trim()
      .min(2, 'Client name must be at least 2 characters')
      .max(120, 'Client name cannot exceed 120 characters'),
    contactNumber: z
      .string()
      .trim()
      .regex(/^[+]?[0-9\s-]{10,15}$/, 'Enter a valid 10–15 digit contact number'),
    email: z.string().trim().email('Enter a valid email address'),
    address: z
      .string()
      .trim()
      .min(3, 'Address is required')
      .max(400, 'Address cannot exceed 400 characters'),
    internalNotes: z.string().trim().max(1500).optional().default(''),
    includeInitialProject: z.boolean().default(true),
    projectTitle: z.string().trim().optional().default(''),
    projectDescription: z.string().trim().optional().default(''),
    startDate: z.string().optional().default(''),
    expectedCompletionDate: z.string().optional().default(''),
    projectCost: z.coerce.number().min(0, 'Project cost cannot be negative').optional().default(0),
    amountPaid: z.coerce.number().min(0, 'Amount paid cannot be negative').optional().default(0),
    projectStatus: z.enum(PROJECT_STATUSES).default('Planning'),
  })
  .superRefine((data, ctx) => {
    if (!data.includeInitialProject) return;

    if (!data.projectTitle || data.projectTitle.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Project title must be at least 2 characters',
        path: ['projectTitle'],
      });
    }
    if (!data.projectDescription || data.projectDescription.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Project description is required',
        path: ['projectDescription'],
      });
    }
    if (!data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Project start date is required',
        path: ['startDate'],
      });
    }
    if (!data.expectedCompletionDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Expected completion date is required',
        path: ['expectedCompletionDate'],
      });
    }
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
    if ((data.amountPaid ?? 0) > (data.projectCost ?? 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Amount paid cannot exceed project cost',
        path: ['amountPaid'],
      });
    }
  });

export type ClientFormValues = z.infer<typeof clientRegistrationSchema>;
