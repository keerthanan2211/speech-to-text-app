import { z } from 'zod';

export const segmentSchema = z.object({
  text: z.string().trim().min(1),
  confidence: z.number().min(0).max(1).nullable().optional(),
  offsetMs: z.number().int().nonnegative().optional(),
});

export const createTranscriptSchema = z.object({
  title: z.string().trim().min(1).max(200).default('Untitled transcription'),
  content: z.string().trim().min(1),
  language: z.string().trim().min(1).max(20).default('auto'),
  source: z.enum(['browser', 'whisper']).default('browser'),
  durationMs: z.number().int().nonnegative().default(0),
  segments: z.array(segmentSchema).default([]),
});

export const updateTranscriptSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    content: z.string().trim().min(1),
    language: z.string().trim().min(1).max(20),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' });

export const listQuerySchema = z.object({
  search: z.string().trim().optional(),
  language: z.string().trim().optional(),
  source: z.enum(['browser', 'whisper']).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});
