export interface SpeechCallbacks {
  onInterim: (text: string) => void;
  onFinal: (text: string, confidence: number, offsetMs: number) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

// Common locales for the code-mixed Hindi/English case this assignment targets.
// en-IN handles romanised/code-switched speech noticeably better than en-US.
export const SUPPORTED_LANGUAGES = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'en-US', label: 'English (US)' },
];

export class LiveSpeechRecognizer {
  private recognition: SpeechRecognition | null = null;
  private startedAt = 0;
  private restartingAfterError = false;

  static isSupported(): boolean {
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  constructor(private lang: string, private callbacks: SpeechCallbacks) {}

  start(): void {
    const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Ctor) {
      this.callbacks.onError('This browser does not support the Web Speech API. Try Chrome or Edge.');
      return;
    }

    this.recognition = new Ctor();
    this.recognition.lang = this.lang;
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.maxAlternatives = 1;
    this.startedAt = Date.now();

    this.recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const alt = result[0];
        if (result.isFinal) {
          this.callbacks.onFinal(alt.transcript.trim(), alt.confidence, Date.now() - this.startedAt);
        } else {
          interim += alt.transcript;
        }
      }
      if (interim) this.callbacks.onInterim(interim.trim());
    };

    this.recognition.onerror = (event) => {
      // "no-speech" fires often during natural pauses - not a real failure
      if (event.error === 'no-speech') return;
      this.callbacks.onError(event.error);
    };

    this.recognition.onend = () => {
      // some browsers stop the engine after a silence timeout even while
      // "continuous" is set - restart transparently unless we asked to stop
      if (this.recognition && !this.restartingAfterError) {
        try {
          this.recognition.start();
          return;
        } catch {
          // already stopped intentionally
        }
      }
      this.callbacks.onEnd();
    };

    this.recognition.start();
  }

  stop(): void {
    this.restartingAfterError = true;
    this.recognition?.stop();
    this.recognition = null;
  }
}
