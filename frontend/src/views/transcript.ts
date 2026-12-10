import { api } from '../api';
import { navigate, params } from '../router';
import { downloadTextFile, escapeHtml, formatDate, formatDuration } from '../util';

export function renderTranscript(root: HTMLElement) {
  const { id } = params();
  root.innerHTML = '<p class="muted">Loading...</p>';

  api
    .getTranscript(Number(id))
    .then((transcript) => {
      root.innerHTML = `
        <section class="detail-card">
          <a href="#/" class="back-link">&larr; Back to dashboard</a>

          <label>Title
            <input id="edit-title" type="text" value="${escapeAttr(transcript.title)}" maxlength="200" />
          </label>

          <div class="meta-row">
            <span>Language: ${escapeHtml(transcript.language)}</span>
            <span>Source: ${escapeHtml(transcript.source)}</span>
            <span>Duration: ${formatDuration(transcript.duration_ms)}</span>
            <span>Created: ${formatDate(transcript.created_at)}</span>
          </div>

          <label>Transcript text
            <textarea id="edit-content" rows="10">${escapeHtml(transcript.content)}</textarea>
          </label>

          <div class="segments">
            <h3>Recognized segments (${transcript.segments.length})</h3>
            <ol>
              ${transcript.segments
                .map(
                  (s) =>
                    `<li><span class="segment-time">${formatDuration(s.offsetMs)}</span> ${escapeHtml(s.text)}</li>`,
                )
                .join('')}
            </ol>
          </div>

          <p class="error-text" id="detail-error"></p>
          <div class="detail-actions">
            <button id="save-btn" class="primary">Save changes</button>
            <button id="download-btn">Download</button>
            <button id="delete-btn" class="danger">Delete</button>
          </div>
        </section>
      `;

      root.querySelector<HTMLButtonElement>('#save-btn')!.addEventListener('click', async () => {
        const errorEl = root.querySelector<HTMLParagraphElement>('#detail-error')!;
        errorEl.textContent = '';
        try {
          await api.updateTranscript(transcript.id, {
            title: root.querySelector<HTMLInputElement>('#edit-title')!.value.trim(),
            content: root.querySelector<HTMLTextAreaElement>('#edit-content')!.value.trim(),
          });
          navigate('/');
        } catch (err) {
          errorEl.textContent = err instanceof Error ? err.message : 'Could not save changes';
        }
      });

      root.querySelector<HTMLButtonElement>('#download-btn')!.addEventListener('click', () => {
        downloadTextFile(
          root.querySelector<HTMLInputElement>('#edit-title')!.value.trim() || transcript.title,
          root.querySelector<HTMLTextAreaElement>('#edit-content')!.value,
        );
      });

      root.querySelector<HTMLButtonElement>('#delete-btn')!.addEventListener('click', async () => {
        if (!confirm('Delete this transcription? This cannot be undone.')) return;
        await api.deleteTranscript(transcript.id);
        navigate('/');
      });
    })
    .catch(() => {
      root.innerHTML = '<p class="error-text">Transcript not found.</p><a href="#/">Back to dashboard</a>';
    });
}

function escapeAttr(input: string): string {
  return input.replace(/"/g, '&quot;');
}
