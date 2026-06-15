import { z } from 'zod';

export const ObjectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'invalid id');
export const IsoDateSchema = z.string().datetime();

export const RoleSchema = z.enum(['employee', 'manager', 'admin']);
export type Role = z.infer<typeof RoleSchema>;

export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
