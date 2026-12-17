import { z } from 'zod';

const optionalDateSchema = z
  .string()
  .trim()
  .optional()
  .refine((val) => !val || !Number.isNaN(new Date(val).getTime()), 'Invalid date filter');

export const reportOverviewQuerySchema = z
  .object({
    from: optionalDateSchema,
    to: optionalDateSchema,
  })
  .refine(
    (data) => {
      if (!data.from || !data.to) return true;
      return new Date(data.to) >= new Date(data.from);
    },
    { message: '"to" date cannot be earlier than "from" date', path: ['to'] }
  );

export const reportExportQuerySchema = z
  .object({
    type: z.enum([
      'domains',
      'colleges',
      'monthly-internships',
      'monthly-clients',
      'project-status',
      'project-costs',
      'pending-payments',
    ]),
    format: z.enum(['csv', 'excel', 'xls', 'xlsx']).optional().default('csv'),
    from: optionalDateSchema,
    to: optionalDateSchema,
  })
  .refine(
    (data) => {
      if (!data.from || !data.to) return true;
      return new Date(data.to) >= new Date(data.from);
    },
    { message: '"to" date cannot be earlier than "from" date', path: ['to'] }
  );
