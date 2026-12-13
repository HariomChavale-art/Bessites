import { z } from 'zod';

export const OuneoOutputSchema = z.object({
  response: z.string().min(1).max(2000),
  matches: z.array(z.object({
    id: z.string(),
    name: z.string(),
    url: z.string().url(),
    category: z.string(),
    reason: z.string().min(1).max(300),
  })).max(3),
});

export type OuneoOutput = z.infer<typeof OuneoOutputSchema>;
