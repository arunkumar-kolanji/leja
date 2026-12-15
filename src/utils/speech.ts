/**
 * Browser speech features:
 *  - Text-to-speech via the Web Speech API (speechSynthesis) with a Japanese voice.
 *  - Speech recognition via SpeechRecognition (Chrome, Edge, Safari) in ja-JP.
 */
import { useEffect, useRef, useState } from 'react';

export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

let cachedVoice: SpeechSynthesisVoice | null = null;
function japaneseVoice(): SpeechSynthesisVoice | null {
  if (!ttsSupported) return null;
  if (cachedVoice) return cachedVoice;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('ja'));
  // Prefer natural/online voices when available.
  cachedVoice =
    voices.find((v) => /natural|online|google|kyoko|o-ren|nanami/i.test(v.name)) ?? voices[0] ?? null;
  return cachedVoice;
}

export function useJapaneseVoice(): { supported: boolean; hasVoice: boolean } {
  const [hasVoice, setHasVoice] = useState(() => !!japaneseVoice());
  useEffect(() => {
    if (!ttsSupported) return;
    const update = () => {
      cachedVoice = null;
      setHasVoice(!!japaneseVoice());
    };
    speechSynthesis.addEventListener('voiceschanged', update);
    const t = setTimeout(update, 600);
    return () => {
      speechSynthesis.removeEventListener('voiceschanged', update);
      clearTimeout(t);
    };
  }, []);
  return { supported: ttsSupported, hasVoice };
}

export function speak(text: string, rate = 0.85): Promise<void> {
  return new Promise((resolve) => {
    if (!ttsSupported || !text) return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    const voice = japaneseVoice();
    if (voice) u.voice = voice;
    u.rate = rate;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
  });
}

// ---------- speech recognition ----------
type RecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const recognitionSupported = !!recognitionCtor();

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access was blocked. Allow microphone access for this site in your browser settings.',
  'service-not-allowed': 'Speech recognition is not available in this browser.',
  'no-speech': "We didn't hear anything. Try again and speak clearly into the microphone.",
  'audio-capture': 'No microphone was found. Connect a microphone and try again.',
  network: 'Speech recognition needs an internet connection.',
};

export function useSpeechRecognition() {
  const [listening, setListening] = useState(false);
  const ref = useRef<InstanceType<RecognitionCtor> | null>(null);

  useEffect(() => () => ref.current?.abort(), []);

  function listen(): Promise<string[]> {
    const Ctor = recognitionCtor();
    if (!Ctor) return Promise.reject(new Error('Speech recognition is not supported in this browser. Try Chrome, Edge or Safari.'));
    ref.current?.abort();
    return new Promise((resolve, reject) => {
      const rec = new Ctor();
      ref.current = rec;
      rec.lang = 'ja-JP';
      rec.interimResults = false;
      rec.maxAlternatives = 5;
      rec.continuous = false;
      let done = false;
      const finish = (fn: () => void) => {
        if (done) return;
        done = true;
        setListening(false);
        clearTimeout(timer);
        fn();
      };
      const timer = setTimeout(() => {
        rec.stop();
      }, 7000);
      rec.onresult = (e) => {
        const alts: string[] = [];
        for (let i = 0; i < e.results.length; i++) {
          const r = e.results[i];
          for (let j = 0; j < r.length; j++) if (r[j].transcript.trim()) alts.push(r[j].transcript.trim());
        }
        finish(() => resolve(alts));
      };
      rec.onerror = (e) => finish(() => reject(new Error(ERRORS[e.error] ?? `Speech recognition error: ${e.error}`)));
      rec.onend = () => finish(() => reject(new Error(ERRORS['no-speech'])));
      setListening(true);
      try {
        rec.start();
      } catch (err) {
        finish(() => reject(err as Error));
      }
    });
  }

  function stop() {
    ref.current?.stop();
  }

  return { listening, listen, stop, supported: recognitionSupported };
}
