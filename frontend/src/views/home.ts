import { api } from '../api';
import { LiveSpeechRecognizer, SUPPORTED_LANGUAGES } from '../speech';
import { escapeHtml, formatDate, formatDuration } from '../util';
import { navigate } from '../router';
import type { Transcript } from '../types';

export function renderHome(root: HTMLElement) {
  root.innerHTML = `
    <section class="recorder-card">
      <div class="recorder-controls">
        <select id="lang-select">
          ${SUPPORTED_LANGUAGES.map((l) => `<option value="${l.code}">${l.label}</option>`).join('')}
        </select>
        <button id="record-btn" class="primary">● Start recording</button>
        <span id="timer" class="timer">0:00</span>
        <span id="status" class="status"></span>
      </div>

      <div id="transcript-box" class="transcript-box" aria-live="polite">
        <span class="placeholder">Press "Start recording" and speak — Hindi, English, or a mix of both.</span>
      </div>

      <div class="recorder-actions">
        <input id="title-input" type="text" placeholder="Title for this transcription" maxlength="200" />
        <button id="save-btn" disabled>Save to dashboard</button>
        <button id="whisper-btn" disabled>Re-transcribe with Whisper (optional)</button>
      </div>
      <p id="recorder-error" class="error-text"></p>
    </section>

    <section class="dashboard">
      <div class="dashboard-header">
        <h2>Your transcriptions</h2>
        <input id="search-input" type="search" placeholder="Search title or text..." />
      </div>
      <div id="list-container"><p class="muted">Loading...</p></div>
    </section>
  `;

  // ---- live recording state ----
  let recognizer: LiveSpeechRecognizer | null = null;
  let mediaRecorder: MediaRecorder | null = null;
  let recordedChunks: Blob[] = [];
  let finalSegments: { text: string; confidence: number | null; offsetMs: number }[] = [];
  let startedAt = 0;
  let timerHandle: number | undefined;
  let lastAudioBlob: Blob | null = null;

  const recordBtn = root.querySelector<HTMLButtonElement>('#record-btn')!;
  const langSelect = root.querySelector<HTMLSelectElement>('#lang-select')!;
  const transcriptBox = root.querySelector<HTMLDivElement>('#transcript-box')!;
  const timerEl = root.querySelector<HTMLSpanElement>('#timer')!;
  const statusEl = root.querySelector<HTMLSpanElement>('#status')!;
  const saveBtn = root.querySelector<HTMLButtonElement>('#save-btn')!;
  const whisperBtn = root.querySelector<HTMLButtonElement>('#whisper-btn')!;
  const titleInput = root.querySelector<HTMLInputElement>('#title-input')!;
  const errorEl = root.querySelector<HTMLParagraphElement>('#recorder-error')!;

  function renderTranscriptBox(interim: string) {
    const finalText = finalSegments.map((s) => escapeHtml(s.text)).join(' ');
    transcriptBox.innerHTML = `
      ${finalText}
      ${interim ? `<span class="interim">${escapeHtml(interim)}</span>` : ''}
      ${!finalText && !interim ? '<span class="placeholder">Listening...</span>' : ''}
    `;
  }

  function tick() {
    const elapsedMs = Date.now() - startedAt;
    timerEl.textContent = formatDuration(elapsedMs);
  }

  async function startRecording() {
    errorEl.textContent = '';
    if (!LiveSpeechRecognizer.isSupported()) {
      errorEl.textContent = 'This browser does not support live speech recognition. Try Chrome or Edge.';
      return;
    }

    finalSegments = [];
    recordedChunks = [];
    lastAudioBlob = null;
    startedAt = Date.now();
    renderTranscriptBox('');
    saveBtn.disabled = true;
    whisperBtn.disabled = true;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunks.push(e.data);
      };
      mediaRecorder.onstop = () => {
        lastAudioBlob = new Blob(recordedChunks, { type: 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
      };
      mediaRecorder.start();
    } catch {
      errorEl.textContent = 'Microphone access was denied. Allow microphone permission and try again.';
      return;
    }

    recognizer = new LiveSpeechRecognizer(langSelect.value, {
      onInterim: (text) => renderTranscriptBox(text),
      onFinal: (text, confidence, offsetMs) => {
        if (!text) return;
        finalSegments.push({ text, confidence, offsetMs });
        renderTranscriptBox('');
      },
      onError: (message) => {
        errorEl.textContent = `Speech recognition error: ${message}`;
      },
      onEnd: () => {
        statusEl.textContent = '';
      },
    });

    recognizer.start();
    statusEl.textContent = 'Recording...';
    recordBtn.textContent = '■ Stop recording';
    recordBtn.classList.add('recording');
    timerHandle = window.setInterval(tick, 500);
  }

  function stopRecording() {
    recognizer?.stop();
    recognizer = null;
    mediaRecorder?.stop();
    mediaRecorder = null;

    window.clearInterval(timerHandle);
    statusEl.textContent = '';
    recordBtn.textContent = '● Start recording';
    recordBtn.classList.remove('recording');

    saveBtn.disabled = finalSegments.length === 0;
    whisperBtn.disabled = false;
  }

  recordBtn.addEventListener('click', () => {
    if (recognizer) {
      stopRecording();
    } else {
      startRecording();
    }
  });

  saveBtn.addEventListener('click', async () => {
    const content = finalSegments.map((s) => s.text).join(' ').trim();
    if (!content) return;

    saveBtn.disabled = true;
    try {
      await api.createTranscript({
        title: titleInput.value.trim() || 'Untitled transcription',
        content,
        language: langSelect.value,
        source: 'browser',
        durationMs: Date.now() - startedAt,
        segments: finalSegments,
      });
      titleInput.value = '';
      finalSegments = [];
      renderTranscriptBox('');
      await loadList();
    } catch (err) {
      errorEl.textContent = err instanceof Error ? err.message : 'Could not save transcription';
      saveBtn.disabled = false;
    }
  });

  whisperBtn.addEventListener('click', async () => {
    if (!lastAudioBlob) return;
    whisperBtn.disabled = true;
    whisperBtn.textContent = 'Transcribing...';

    try {
      const { text } = await api.transcribeWithWhisper(lastAudioBlob);
      if (text) {
        finalSegments = [{ text, confidence: null, offsetMs: 0 }];
        renderTranscriptBox('');
        titleInput.value ||= 'Whisper transcription';
        saveBtn.disabled = false;
      } else {
        errorEl.textContent = 'Whisper returned no text for this recording.';
      }
    } catch (err) {
      errorEl.textContent = err instanceof Error ? err.message : 'Whisper transcription failed';
    } finally {
      whisperBtn.disabled = false;
      whisperBtn.textContent = 'Re-transcribe with Whisper (optional)';
    }
  });

  // ---- saved transcripts list (CRUD dashboard) ----
  const listContainer = root.querySelector<HTMLDivElement>('#list-container')!;
  const searchInput = root.querySelector<HTMLInputElement>('#search-input')!;
  let searchDebounce: number | undefined;

  function renderList(items: Transcript[]) {
    if (items.length === 0) {
      listContainer.innerHTML = '<p class="muted">No transcriptions yet — record one above.</p>';
      return;
    }

    listContainer.innerHTML = `
      <table class="transcript-table">
        <thead>
          <tr><th>Title</th><th>Language</th><th>Source</th><th>Duration</th><th>Created</th><th></th></tr>
        </thead>
        <tbody>
          ${items
            .map(
              (t) => `
            <tr data-id="${t.id}">
              <td class="title-cell">${escapeHtml(t.title)}</td>
              <td>${escapeHtml(t.language)}</td>
              <td><span class="badge badge-${t.source}">${t.source}</span></td>
              <td>${formatDuration(t.duration_ms)}</td>
              <td>${formatDate(t.created_at)}</td>
              <td class="actions-cell">
                <button class="link-btn view-btn" data-id="${t.id}">View / Edit</button>
                <button class="link-btn danger delete-btn" data-id="${t.id}">Delete</button>
              </td>
            </tr>
          `,
            )
            .join('')}
        </tbody>
      </table>
    `;

    listContainer.querySelectorAll<HTMLButtonElement>('.view-btn').forEach((btn) => {
      btn.addEventListener('click', () => navigate(`/transcripts/${btn.dataset.id}`));
    });

    listContainer.querySelectorAll<HTMLButtonElement>('.delete-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this transcription? This cannot be undone.')) return;
        await api.deleteTranscript(Number(btn.dataset.id));
        await loadList();
      });
    });
  }

  async function loadList() {
    const { items } = await api.listTranscripts({ search: searchInput.value.trim() || undefined });
    renderList(items);
  }

  searchInput.addEventListener('input', () => {
    window.clearTimeout(searchDebounce);
    searchDebounce = window.setTimeout(loadList, 300);
  });

  loadList().catch(() => {
    listContainer.innerHTML = '<p class="error-text">Could not load transcriptions.</p>';
  });

  return () => {
    recognizer?.stop();
    mediaRecorder?.stop();
    window.clearInterval(timerHandle);
  };
}
