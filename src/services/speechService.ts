export type SpeechRate = 0.75 | 1.0 | 1.15;

export interface SpeakOptions {
  rate?: SpeechRate;
  onStart?: () => void;
  onProgress?: (pct: number) => void;
  onEnd?: () => void;
  onError?: () => void;
}

let progressTimer: number | null = null;

function clearProgressTimer() {
  if (progressTimer !== null) {
    window.clearInterval(progressTimer);
    progressTimer = null;
  }
}

export function getBestChineseVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferredPatterns = [
    (v: SpeechSynthesisVoice) => /zh[-_]CN/i.test(v.lang) && /ting|xiaoxiao|google|siri|mei|sinji|natural/i.test(v.name),
    (v: SpeechSynthesisVoice) => /zh[-_]CN/i.test(v.lang),
    (v: SpeechSynthesisVoice) => /zh/i.test(v.lang),
  ];

  for (const matcher of preferredPatterns) {
    const found = voices.find(matcher);
    if (found) return found;
  }
  return null;
}

export function stopSpeaking() {
  clearProgressTimer();
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakChinese(text: string, options: SpeakOptions = {}) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    options.onError?.();
    return;
  }

  stopSpeaking();

  const rate = options.rate ?? 1.0;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "zh-CN";
  utterance.rate = rate;

  const voice = getBestChineseVoice();
  if (voice) {
    utterance.voice = voice;
  }

  // Estimate duration for smooth progress bar even on browsers that omit boundary events
  const charCount = Math.max(2, text.replace(/\s+/g, "").length);
  const estimatedMs = Math.max(900, (charCount * 260) / rate);
  const startedAt = Date.now();

  utterance.onstart = () => {
    options.onStart?.();
    options.onProgress?.(4);
    clearProgressTimer();
    progressTimer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const pct = Math.min(96, Math.round((elapsed / estimatedMs) * 100));
      options.onProgress?.(pct);
    }, 80);
  };

  utterance.onend = () => {
    clearProgressTimer();
    options.onProgress?.(100);
    options.onEnd?.();
  };

  utterance.onerror = () => {
    clearProgressTimer();
    options.onEnd?.();
  };

  window.speechSynthesis.speak(utterance);
}

// Speech Recognition (zh-CN) with graceful fallback
interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function startChineseListening(callbacks: {
  onTranscript: (text: string, isFinal: boolean) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}): (() => void) | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError(
      "Seu navegador não suporta reconhecimento de voz em Mandarim. Você pode digitar em Hanzi ou Pinyin normalmente."
    );
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = "zh-CN";
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    let combined = "";
    let isFinal = false;
    for (let i = 0; i < event.results.length; i++) {
      combined += event.results[i][0].transcript;
      if (event.results[i].isFinal) isFinal = true;
    }
    callbacks.onTranscript(combined, isFinal);
  };

  recognition.onerror = (event) => {
    if (event.error === "not-allowed") {
      callbacks.onError("Permissão do microfone negada. Digite sua resposta abaixo.");
    } else if (event.error !== "no-speech") {
      callbacks.onError("Não foi possível captar áudio agora. Tente novamente ou digite.");
    }
  };

  recognition.onend = () => {
    callbacks.onEnd();
  };

  try {
    recognition.start();
  } catch {
    callbacks.onError("Microfone indisponível neste momento.");
    return null;
  }

  return () => {
    try {
      recognition.stop();
    } catch {
      // ignore
    }
  };
}
