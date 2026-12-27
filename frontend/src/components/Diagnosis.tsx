'use client';

import { useRef, useState, useEffect } from 'react';
import { Stethoscope } from 'lucide-react';
import { api } from '@/utils/api';
import { demoScenarios } from '@/utils/repairGuides';

type Diagnosis = { question: string; finding: string; guideId: string; stop: boolean };
type Answer = { question: string; answer: string };

// Each pair of observations separates two possible sources of a fault.
type Check = [pattern: RegExp, question: string, ifYes: string, ifNo: string, yesYes: string, yesNo: string, noYes: string, noNo: string];
const checks: Check[] = [
  [/laptop_display|display_signal|desktop_start|console_video|monitor|projector/,
    'Do you see a power light?', 'Does the startup logo or menu appear?', 'Does the power outlet work with other devices?',
    'The screen can draw an image. Check input selection and display settings.',
    'Power is present but there is no image. Check the display connection and signal.',
    'Check the device’s power adapter and connection.', 'The power source may be unavailable. Check the supply before the display.'],
  [/charge|charging|powerbank|booting|power_station/,
    'Is the charge or power indicator on?', 'Does the battery level rise?', 'Has another compatible charger worked?',
    'Power is reaching the device. Check for a charge limit or an intermittent connection.',
    'Power is detected. The adapter rating, charge limit or battery may be involved.',
    'The original charger or cable may be faulty.', 'A supply or charging port issue is possible. Check for visible damage first.'],
  [/network|router|wifi|wi_fi|hotspot|ethernet/,
    'Are other devices online on this network?', 'Does this device work on another network?', 'Is the router’s internet indicator normal?',
    'This points to the saved network settings or router compatibility.',
    'The issue follows the device. Check its network settings and adapter.',
    'Local network settings may be involved. Check the router status page.', 'The shared internet connection may be down. Contact the provider.'],
  [/speaker|headphone|audio|soundbar|microphone/,
    'Does audio work in another app?', 'Is the affected app muted?', 'Does another audio device work on the same source?',
    'The app mute setting could explain the missing sound.',
    'Check the affected app’s selected audio device and permissions.',
    'Focus on the affected device and its connection.', 'Check system mute and the selected output on the source.'],
  [/printer|label_maker/,
    'Does the printer show a ready light?', 'Does its built-in test page print?', 'Does the display show a paper or cover alert?',
    'The print mechanism responds. Check the queue and connection on the sending device.',
    'The problem appears at the printer itself. Check its media and status display.',
    'Check the paper and cover indicators against the manual.', 'Check the printer’s power and displayed fault status.'],
  [/upgrade|installation/,
    'Have you verified part compatibility for your exact model?', 'Do you have the model’s service instructions?', 'Can you read the full model number?',
    'Compare the connector and part label with the service guide before proceeding.',
    'Obtain the exact service instructions before opening the device.',
    'Use that model number to verify the part before opening the case.', 'Identify the exact model with the manufacturer before proceeding.'],
];

export default function Diagnosis({ scenarioId, diagnosticId, signedIn, choose, onStop }: {
  scenarioId: string; diagnosticId?: string; signedIn: boolean;
  choose: (id: string) => void; onStop: (stop: boolean) => void;
}) {
  const check = checks.find(([pattern]) => pattern.test(scenarioId));
  const [mode, setMode] = useState<'closed' | 'basic' | 'ai'>('closed');
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [result, setResult] = useState<Diagnosis>();
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const firstYes = answers[0]?.answer === 'Yes';
  const prompt = diagnosticId || scenarioId !== 'general_check'
    ? 'What happens when you try to use this device?'
    : 'Which device are you using and what happens?';
  const question = result?.question ?? (mode === 'ai' ? prompt :
    !answers.length ? check?.[1] ?? `Does “${demoScenarios[scenarioId].issue}” happen every time?` :
      firstYes ? check?.[2] ?? 'Is there a visible error code or status light?' :
        check?.[3] ?? 'Does it happen only with one accessory, app or setting?');

  function reset(next: typeof mode) {
    request.current?.abort();
    request.current = null;
    setPending(false);
    setMode(next);
    setResult(undefined);
    setAnswers([]);
    setInput('');
    setError(false);
    onStop(false);
  }

  function answerBasic(value: string) {
    setAnswers([...answers, { question, answer: value }]);
    if (!answers.length) return;
    const yes = value === 'Yes';
    let finding = firstYes
      ? yes ? 'Record the exact code or light pattern and look it up in the model manual.' : 'The fault is repeatable. Compare the settings and connections in the checklist one at a time.'
      : yes ? 'A single accessory or setting may be involved. Compare it with a working alternative.' : 'Track when the issue occurs and note what changes before it returns.';
    if (check) {
      const [, , , , yesYes, yesNo, noYes, noNo] = check;
      finding = firstYes ? (yes ? yesYes : yesNo) : (yes ? noYes : noNo);
    }
    const stop = ['laptop_ram_upgrade', 'ssd_installation'].includes(scenarioId) && !(firstYes && yes);
    const guideId = scenarioId === 'laptop_display' && !firstYes && yes ? 'laptop_charge' : scenarioId;
    setResult({ finding, guideId, question: '', stop });
    onStop(stop);
  }

  async function ask() {
    if (!input.trim() || request.current) return;
    const next = [...answers, { question, answer: input.trim() }];
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    onStop(true);
    setError(false);
    try {
      const reply = await api<Diagnosis>('/ai/diagnose', 'POST', { scenarioId, diagnosticId, answers: next }, controller.signal);
      if (controller.signal.aborted) return;
      setResult(reply);
      setAnswers(next);
      setInput('');
      onStop(reply.stop);
    } catch {
      if (!controller.signal.aborted) {
        setError(true);
        onStop(false);
      }
    } finally {
      if (!controller.signal.aborted) { request.current = null; setPending(false); }
    }
  }

  const button = 'rounded-lg border border-white/20 px-3 py-2 text-sm hover:bg-white/10 disabled:opacity-50';
  if (mode === 'closed') return (
    <button type="button" onClick={() => reset(signedIn ? 'ai' : 'basic')}
      className="flex items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2.5 text-sm font-semibold text-primary">
      <Stethoscope size={17} /> Diagnose this issue
    </button>
  );
  return (
    <section aria-label="Interactive diagnosis" className="grid gap-3 rounded-xl border border-primary/25 bg-black/25 p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <strong className="text-primary">{mode === 'ai' ? 'AI diagnosis' : 'Guided diagnosis'}</strong>
        <button type="button" className="underline" onClick={() => reset('closed')}>{result?.stop ? 'Reset diagnosis' : 'Close'}</button>
      </div>
      {answers.map(({ question, answer }, i) => <p key={i} className="break-words text-gray-400">{question} <strong className="text-white">{answer}</strong></p>)}
      {result?.stop && <strong role="alert" className="text-amber-300">Pause this repair. Get help from a qualified technician before continuing.</strong>}
      {result?.finding && <p role="status" className={result.stop ? 'text-amber-300' : 'text-gray-200'}>{result.finding}</p>}
      {question ? <>
        <p className="font-semibold">{question}</p>
        {mode === 'basic' ? <div className="flex gap-2">
          {['Yes', 'No'].map(value => <button key={value} type="button" className={button} onClick={() => answerBasic(value)}>{value}</button>)}
        </div> : <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); void ask(); }}>
          <input required maxLength={400} aria-label="Your answer" placeholder="English ya Hinglish mein batayein" value={input}
            disabled={pending} onChange={e => setInput(e.target.value)} className="min-w-0 flex-auto rounded-lg bg-white/10 px-3 py-2" />
          <button className={button} disabled={pending || !input.trim()}>{pending ? 'Checking…' : 'Send answer'}</button>
        </form>}
        {error && <p role="alert" className="text-amber-300">AI could not respond. Retry or use guided questions.</p>}
        {signedIn && <button type="button" className="text-left text-primary underline" onClick={() => reset(mode === 'ai' ? 'basic' : 'ai')}>
          {mode === 'ai' ? 'Use guided questions instead' : 'Describe the issue to AI'}
        </button>}
      </> : result && !result.stop && <button type="button" className={button} onClick={() => { reset('closed'); choose(result.guideId); }}>
        {result.guideId === scenarioId ? 'Continue with this checklist' : 'Use guide · ' + demoScenarios[result.guideId].issue}
      </button>}
      {!question && <button type="button" className="text-left underline" onClick={() => reset(mode)}>Start over</button>}
    </section>
  );
}
