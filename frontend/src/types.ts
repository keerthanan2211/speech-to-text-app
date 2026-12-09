export interface User {
  id: number;
  name: string;
  email: string;
}

export interface Segment {
  id?: number;
  text: string;
  confidence?: number | null;
  offsetMs: number;
}

export interface Transcript {
  id: number;
  title: string;
  content: string;
  language: string;
  source: 'browser' | 'whisper';
  duration_ms: number;
  created_at: string;
  updated_at: string;
}

export interface TranscriptDetail extends Transcript {
  segments: Required<Segment>[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
