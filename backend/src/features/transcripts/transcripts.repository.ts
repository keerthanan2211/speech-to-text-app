import { pool } from '../../db/pool';

export interface TranscriptRow {
  id: number;
  user_id: number;
  title: string;
  content: string;
  language: string;
  source: string;
  duration_ms: number;
  created_at: string;
  updated_at: string;
}

export interface SegmentRow {
  id: number;
  transcript_id: number;
  text: string;
  confidence: number | null;
  offset_ms: number;
  created_at: string;
}

export interface NewSegment {
  text: string;
  confidence?: number | null;
  offsetMs?: number;
}

export interface ListFilters {
  search?: string;
  language?: string;
  source?: string;
  page: number;
  pageSize: number;
}

export async function createTranscript(
  userId: number,
  title: string,
  content: string,
  language: string,
  source: string,
  durationMs: number,
  segments: NewSegment[],
): Promise<TranscriptRow> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query<TranscriptRow>(
      `INSERT INTO transcripts (user_id, title, content, language, source, duration_ms)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [userId, title, content, language, source, durationMs],
    );
    const transcript = rows[0];

    if (segments.length > 0) {
      const values: unknown[] = [];
      const placeholders = segments
        .map((segment, index) => {
          const base = index * 4;
          values.push(transcript.id, segment.text, segment.confidence ?? null, segment.offsetMs ?? 0);
          return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4})`;
        })
        .join(', ');

      await client.query(
        `INSERT INTO transcript_segments (transcript_id, text, confidence, offset_ms) VALUES ${placeholders}`,
        values,
      );
    }

    await client.query('COMMIT');
    return transcript;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function listTranscripts(userId: number, filters: ListFilters) {
  const conditions = ['user_id = $1'];
  const values: unknown[] = [userId];

  if (filters.search) {
    values.push(`%${filters.search}%`);
    conditions.push(`(title ILIKE $${values.length} OR content ILIKE $${values.length})`);
  }
  if (filters.language) {
    values.push(filters.language);
    conditions.push(`language = $${values.length}`);
  }
  if (filters.source) {
    values.push(filters.source);
    conditions.push(`source = $${values.length}`);
  }

  const whereClause = conditions.join(' AND ');
  const offset = (filters.page - 1) * filters.pageSize;

  const countResult = await pool.query<{ count: string }>(
    `SELECT COUNT(*) FROM transcripts WHERE ${whereClause}`,
    values,
  );

  values.push(filters.pageSize, offset);
  const { rows } = await pool.query<TranscriptRow>(
    `SELECT * FROM transcripts WHERE ${whereClause}
     ORDER BY created_at DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values,
  );

  return {
    items: rows,
    total: Number(countResult.rows[0].count),
    page: filters.page,
    pageSize: filters.pageSize,
  };
}

export async function getTranscriptById(userId: number, id: number): Promise<TranscriptRow | null> {
  const { rows } = await pool.query<TranscriptRow>(
    'SELECT * FROM transcripts WHERE id = $1 AND user_id = $2',
    [id, userId],
  );
  return rows[0] ?? null;
}

export async function getSegmentsForTranscript(transcriptId: number): Promise<SegmentRow[]> {
  const { rows } = await pool.query<SegmentRow>(
    'SELECT * FROM transcript_segments WHERE transcript_id = $1 ORDER BY offset_ms ASC, id ASC',
    [transcriptId],
  );
  return rows;
}

export async function updateTranscript(
  userId: number,
  id: number,
  fields: Partial<Pick<TranscriptRow, 'title' | 'content' | 'language'>>,
): Promise<TranscriptRow | null> {
  const setClauses: string[] = [];
  const values: unknown[] = [];

  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    values.push(value);
    setClauses.push(`${key} = $${values.length}`);
  }
  if (setClauses.length === 0) {
    return getTranscriptById(userId, id);
  }

  setClauses.push('updated_at = now()');
  values.push(id, userId);

  const { rows } = await pool.query<TranscriptRow>(
    `UPDATE transcripts SET ${setClauses.join(', ')}
     WHERE id = $${values.length - 1} AND user_id = $${values.length}
     RETURNING *`,
    values,
  );
  return rows[0] ?? null;
}

export async function deleteTranscript(userId: number, id: number): Promise<boolean> {
  const result = await pool.query('DELETE FROM transcripts WHERE id = $1 AND user_id = $2', [id, userId]);
  return (result.rowCount ?? 0) > 0;
}
