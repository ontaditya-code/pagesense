// To add a language: add it here AND in netlify/lib/gemini.mjs (LANGUAGES).
export const LANGS = {
  en: { name: 'English', tag: 'en' },
  hi: { name: 'Hindi (हिन्दी)', tag: 'hi' },
};

const synth = window.speechSynthesis;
export const supported = Boolean(synth && window.SpeechSynthesisUtterance);
let run = 0;

export function voicesFor(code) {
  if (!supported) return [];
  const tag = LANGS[code].tag;
  return synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith(tag));
}

export function onVoicesChanged(fn) {
  if (supported) synth.addEventListener('voiceschanged', fn);
}

function chunk(text) {
  const parts = text.replace(/\s+/g, ' ').match(/[^.!?।]+[.!?।]?/g) || [];
  return parts.map((s) => s.trim()).filter(Boolean);
}

export function speak(text, { voice, rate = 1, onEnd, onError }) {
  if (!supported) return onError?.('Speech is not supported in this browser.');
  stop();
  const id = ++run;
  const parts = chunk(text);
  let i = 0;
  const next = () => {
    if (id !== run) return;
    if (i >= parts.length) return onEnd?.();
    const u = new SpeechSynthesisUtterance(parts[i]);
    if (voice) { u.voice = voice; u.lang = voice.lang; }
    u.rate = rate;
    u.onend = () => { i += 1; next(); };
    u.onerror = (e) => {
      if (e.error === 'canceled' || e.error === 'interrupted') return;
      onError?.('Speech failed: ' + e.error);
    };
    try { synth.speak(u); } catch { onError?.('Speech could not start in this browser.'); }
  };
  next();
}

export const pause = () => { if (supported) synth.pause(); };
export const resume = () => { if (supported) synth.resume(); };
export function stop() {
  run += 1;
  if (supported) synth.cancel();
}
