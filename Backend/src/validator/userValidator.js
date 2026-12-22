import { z } from 'zod';

export const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  bio: z.string().trim().max(500).optional(),
});
