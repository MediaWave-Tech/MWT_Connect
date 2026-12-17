import { z } from 'zod';

export const createDomainSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Domain name must be at least 2 characters')
    .max(100, 'Domain name cannot exceed 100 characters'),
  description: z
    .string()
    .trim()
    .max(300, 'Description cannot exceed 300 characters')
    .optional()
    .default(''),
  isActive: z.boolean().optional().default(true),
});

export const updateDomainSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Domain name must be at least 2 characters')
    .max(100, 'Domain name cannot exceed 100 characters'),
  description: z
    .string()
    .trim()
    .max(300, 'Description cannot exceed 300 characters')
    .optional()
    .default(''),
  isActive: z.boolean().optional(),
});
