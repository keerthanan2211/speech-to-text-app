import { clearSession, getToken } from './auth';
import type { Paginated, Transcript, TranscriptDetail, User } from './types';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api';

class ApiClientError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  if (res.status === 401) {
    clearSession();
    window.location.hash = '#/login';
    throw new ApiClientError(401, 'Session expired, please log in again');
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiClientError(res.status, body.error ?? 'Request failed');
  }
  return body as T;
}

export const api = {
  signup: (name: string, email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),

  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  listTranscripts: (params: { search?: string; page?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.page) query.set('page', String(params.page));
    return request<Paginated<Transcript>>(`/transcripts?${query.toString()}`);
  },

  getTranscript: (id: number) => request<TranscriptDetail>(`/transcripts/${id}`),

  createTranscript: (payload: {
    title: string;
    content: string;
    language: string;
    source: 'browser' | 'whisper';
    durationMs: number;
    segments: { text: string; confidence?: number | null; offsetMs: number }[];
  }) =>
    request<Transcript>('/transcripts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTranscript: (id: number, payload: Partial<{ title: string; content: string; language: string }>) =>
    request<Transcript>(`/transcripts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteTranscript: (id: number) => request<void>(`/transcripts/${id}`, { method: 'DELETE' }),

  transcribeWithWhisper: async (blob: Blob): Promise<{ text: string }> => {
    const token = getToken();
    const form = new FormData();
    form.append('audio', blob, 'recording.webm');

    const res = await fetch(`${BASE_URL}/transcribe/whisper`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiClientError(res.status, body.error ?? 'Whisper transcription failed');
    return body;
  },
};
