'use client';

import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/utils/api';
import { Mic, Volume2 } from 'lucide-react';

type Recognition = {
  start(): void;
  abort(): void;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
};
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

type Props = {
  english: string; hinglish?: string; disabled: boolean; signedIn: boolean;
  back?: () => void; next?: () => void; complete?: () => void;
};

export default function VoiceAssistant({ english, hinglish, disabled, signedIn, back, next, complete }: Props) {
  const [language, setLanguage] = useState(() => {
    try { return localStorage.getItem('repair-language') === 'English' ? 'English' : 'Hinglish'; }
    catch { return 'Hinglish'; }
  });
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [message, setMessage] = useState('');
  const recording = useRef<AbortController | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const useHindi = language === 'Hinglish' && !!hinglish;
  const text = useHindi ? hinglish : english;

  useEffect(() => {
    return () => {
      recording.current?.abort();
      const rec = recognition.current;
      if (rec) {
        rec.onend = rec.onerror = rec.onresult = null;
        rec.abort();
      }
      utterance.current = null;
      window.speechSynthesis?.cancel();
    };
  }, []);

  function read() {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setMessage('Read-aloud is unavailable. Follow the written instructions below.');
      return;
    }
    setMessage('');
    const speech = window.speechSynthesis;
    speech.cancel();
    const line = new SpeechSynthesisUtterance(text);
    // Roman-script Hindi needs a voice that can pronounce Latin text.
    const voice = speech.getVoices().find(v => v.lang.toLowerCase() === 'en-in');
    if (voice) line.voice = voice;
    line.lang = voice?.lang ?? (useHindi ? 'en-IN' : 'en-US');
    line.rate = 0.9;
    utterance.current = line;
    const finish = (event: SpeechSynthesisEvent) => {
      if (utterance.current !== line) return;
      utterance.current = null;
      setSpeaking(false);
      if (event.type === 'error') setMessage('Audio unavailable. Check your system speech settings.');
    };
    line.onend = finish;
    line.onerror = finish;
    setSpeaking(true);
    speech.speak(line);
  }

  function stop() {
    setMessage('');
    recording.current?.abort();
    recording.current = null;
    setListening(false);
    utterance.current = null;
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    const rec = recognition.current;
    if (rec) {
      rec.onend = rec.onerror = rec.onresult = null;
      recognition.current = null;
      rec.abort();
    }
  }

  function handleCommand(raw: string) {
    if (!raw.trim()) return setMessage('No command heard. Try again or use the buttons.');
    const command = raw.toLowerCase().trim().replace(/[.!?,।]+$/, '').trim();
    if (/^(next( step)?|aage( badho)?|agla( step)?|आगे( बढ़ो)?|अगला( स्टेप)?|नेक्स्ट( स्टेप)?)$/.test(command)) {
      if (next) next(); else setMessage('Pehle current step confirm karo. Mark complete before moving on.');
    } else if (/^(back|previous|peeche|piche|wapas|पीछे|वापस|बैक|पिछला( स्टेप)?)$/.test(command)) {
      if (back) back(); else setMessage('This is the first step.');
    } else if (/^(repeat|dobara( bolo)?|phir se|sunao|दोबारा( बोलो)?|फिर से|सुनाओ|रिपीट)$/.test(command)) {
      read();
    } else if (/^(mark complete|step done|step ho gaya|स्टेप हो गया|स्टेप डन|मार्क कम्प्लीट)$/.test(command)) {
      if (complete) complete(); else setMessage(next ? 'Step already confirmed.' : 'Review and acknowledge the safety precautions first.');
    } else setMessage('Heard “' + raw + '”. Try one of the commands below.');
  }

  async function recordCommand() {
    stop();
    const request = new AbortController();
    recording.current = request;
    setListening(true);
    setMessage('Allow the microphone, then say one command.');
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (request.signal.aborted) return;
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm', audioBitsPerSecond: 32000 });
      setMessage('Listening for 4 seconds…');
      const clip = await new Promise<Blob>((resolve, reject) => {
        const timer = setTimeout(() => recorder.stop(), 4000);
        request.signal.onabort = () => {
          clearTimeout(timer);
          if (recorder.state === 'recording') recorder.stop();
          reject();
        };
        recorder.ondataavailable = event => resolve(event.data);
        recorder.onerror = () => { clearTimeout(timer); reject(); };
        recorder.start();
      });
      stream.getTracks().forEach(track => track.stop());
      if (request.signal.aborted) return;
      setMessage('Recognising command…');
      const audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(clip);
      });
      const { transcript } = await api<{ transcript: string }>('/ai/voice', 'POST', { audio }, request.signal);
      if (!request.signal.aborted) {
        setMessage('');
        handleCommand(transcript);
      }
    } catch (error) {
      if (!request.signal.aborted) setMessage(error instanceof ApiError ? error.message : 'Voice input unavailable. Check mic permission or use the step buttons.');
    } finally {
      stream?.getTracks().forEach(track => track.stop());
      if (!request.signal.aborted) { recording.current = null; setListening(false); }
    }
  }

  function listen() {
    const browser = window as SpeechWindow;
    const Speech = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Speech) {
      setMessage('This browser has no voice input. Use the step buttons below.');
      return;
    }
    stop();
    setMessage('');
    const rec = new Speech();
    rec.lang = useHindi ? 'hi-IN' : 'en-IN';
    rec.onresult = event => handleCommand(event.results[0]?.[0]?.transcript ?? '');
    rec.onerror = e => setMessage(e.error === 'not-allowed' ? 'Microphone blocked. Allow access or use the buttons.' :
      'No command received. Check your microphone and connection, then try again.');
    rec.onend = () => { recognition.current = null; setListening(false); };
    try {
      rec.start();
      recognition.current = rec;
      setListening(true);
    } catch { setMessage('Voice input could not start. Use the step buttons.'); }
  }

  const button = 'inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 hover:bg-white/10 disabled:opacity-40';
  return <section aria-label="Voice assistant" className="grid gap-2 text-sm">
    <div className="flex flex-wrap gap-2">
      <select aria-label="Voice language" className="rounded-lg border border-white/15 bg-[#101018] px-2 py-2" value={useHindi ? 'Hinglish' : 'English'}
        onChange={event => {
          stop();
          setMessage('');
          setLanguage(event.target.value);
          try { localStorage.setItem('repair-language', event.target.value); } catch {}
        }}>
        {hinglish && <option>Hinglish</option>}<option>English</option>
      </select>
      <button type="button" className={button} disabled={listening} onClick={speaking ? stop : read}><Volume2 size={16} />{speaking ? 'Stop audio' : 'Read step'}</button>
      <button type="button" className={button} disabled={disabled && !listening} onClick={listening ? stop : listen}><Mic size={16} />{listening ? 'Listening… Stop' : 'Voice command'}</button>
    </div>
    {useHindi && <p lang="hi-Latn" className="text-gray-200">{hinglish}</p>}
    {message && <p role="status" className="text-amber-200">{message}</p>}
    {signedIn && message && !listening && window.MediaRecorder?.isTypeSupported('audio/webm') &&
      <button type="button" className="text-left text-primary underline" disabled={disabled} onClick={recordCommand}>
        Record 4 seconds and send to Gemini
      </button>}
    <p className="text-xs text-gray-400">{useHindi ? 'Bolo “step ho gaya”, “aage”, “peeche” ya “dobara”.' : 'Say “mark complete”, “next”, “back” or “repeat”.'}</p>
  </section>;
}
