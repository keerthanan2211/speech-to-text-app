import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

/**
 * Thin wrapper around whisper.cpp (via the `nodejs-whisper` package) used as an
 * optional, higher-accuracy alternative to the browser's live recognition -
 * useful for the Hindi/English code-mixing the Web Speech API sometimes garbles.
 * Only loaded when ENABLE_WHISPER=true, since the model + binary need real CPU.
 */
export async function transcribeWithWhisper(audioBuffer: Buffer, mimeType: string): Promise<string> {
  const { nodewhisper } = await import('nodejs-whisper');

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'whisper-'));
  const extension = mimeType.includes('wav') ? 'wav' : 'webm';
  const inputPath = path.join(tmpDir, `${randomUUID()}.${extension}`);

  try {
    await fs.writeFile(inputPath, audioBuffer);

    const result = await nodewhisper(inputPath, {
      modelName: 'base',
      autoDownloadModelName: 'base',
      whisperOptions: {
        language: 'auto',
        outputInText: true,
      },
    });

    return typeof result === 'string' ? result.trim() : '';
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}
