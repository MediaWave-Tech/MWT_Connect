import { z } from 'zod';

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
  })
  .refine(
    (data) => {
      if (!data.startDate || !data.endDate) return true;
      return new Date(data.endDate) >= new Date(data.startDate);
    },
    {
      message: 'End date cannot be earlier than start date',
      path: ['endDate'],
    }
  );

export type InternFormValues = z.infer<typeof internSchema>;
