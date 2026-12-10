import { Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError';
import {
  createTranscriptSchema,
  listQuerySchema,
  updateTranscriptSchema,
} from './transcripts.schema';
import {
  createTranscript,
  deleteTranscript,
  getSegmentsForTranscript,
  getTranscriptById,
  listTranscripts,
  updateTranscript,
} from './transcripts.repository';

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest('Invalid transcript id');
  }
  return id;
}

export async function create(req: Request, res: Response) {
  const input = createTranscriptSchema.parse(req.body);
  const userId = req.userId!;

  const transcript = await createTranscript(
    userId,
    input.title,
    input.content,
    input.language,
    input.source,
    input.durationMs,
    input.segments,
  );

  res.status(201).json(transcript);
}

export async function list(req: Request, res: Response) {
  const query = listQuerySchema.parse(req.query);
  const userId = req.userId!;

  const result = await listTranscripts(userId, query);
  res.json(result);
}

export async function getOne(req: Request, res: Response) {
  const id = parseId(req.params.id);
  const userId = req.userId!;

  const transcript = await getTranscriptById(userId, id);
  if (!transcript) {
    throw ApiError.notFound('Transcript not found');
  }

  const segments = await getSegmentsForTranscript(id);
  res.json({
    ...transcript,
    segments: segments.map((s) => ({
      id: s.id,
      text: s.text,
      confidence: s.confidence,
      offsetMs: s.offset_ms,
    })),
  });
}

export async function update(req: Request, res: Response) {
  const id = parseId(req.params.id);
  const userId = req.userId!;
  const input = updateTranscriptSchema.parse(req.body);

  const transcript = await updateTranscript(userId, id, input);
  if (!transcript) {
    throw ApiError.notFound('Transcript not found');
  }

  res.json(transcript);
}

export async function remove(req: Request, res: Response) {
  const id = parseId(req.params.id);
  const userId = req.userId!;

  const deleted = await deleteTranscript(userId, id);
  if (!deleted) {
    throw ApiError.notFound('Transcript not found');
  }

  res.status(204).send();
}
