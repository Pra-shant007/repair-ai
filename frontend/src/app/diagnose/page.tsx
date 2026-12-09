'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Camera, CheckCircle2, FileText, Mic, Volume2, Wrench } from 'lucide-react';
import ScanRepair, { type DeviceScan } from '@/components/ScanRepair';
import CameraFeed, { type CameraHandle } from '@/components/CameraFeed';
import Chatbot from '@/components/Chatbot';
import { api, ApiError, errorMessage, type RepairSession, type User } from '@/utils/api';
import { demoScenarios } from '@/utils/repairGuides';
import { downloadReport } from '@/utils/pdfGenerator';

const guideOptions = Object.entries(demoScenarios).sort(([, a], [, b]) => a.deviceName.localeCompare(b.deviceName));

type Recognition = {
  start(): void;
  abort(): void;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

function RepairWorkspace({ scenarioId, sessionId }: { scenarioId: string; sessionId: string | null }) {
  const router = useRouter();
  const guide = demoScenarios[scenarioId];
  const camera = useRef<CameraHandle>(null);
  const requestId = useRef<string>(null);
  const busy = useRef(false);
  const nextButton = useRef<HTMLButtonElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const speakButton = useRef<HTMLButtonElement>(null);
  const recognition = useRef<Recognition>(null);
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<RepairSession | null>(null);
  const [index, setIndex] = useState(0);
  const [manualDone, setManualDone] = useState<number[]>([]);
  const [safety, setSafety] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [scan, setScan] = useState<DeviceScan | null>(null);
  const [scanMessage, setScanMessage] = useState('');
  const [observation, setObservation] = useState('');
  const [listening, setListening] = useState(false);
  const steps = session?.steps ?? guide.steps.map(step => ({ ...step, isCompleted: false }));
  const step = steps[index];
  const finished = index === steps.length;
  const done = step && (step.isCompleted || manualDone.includes(step.stepIndex));
  const requiresSafety = step && step.safetyRisk !== 'safe';
  const locked = requiresSafety && !safety;
  const guideStep = guide.steps.find(item => item.stepIndex === step?.stepIndex && item.stepTitle === step?.stepTitle);
  const ready = !loading && (!sessionId || !!session);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const profile = await api<{ user: User }>('/auth/profile', 'GET', undefined, controller.signal);
        if (controller.signal.aborted) return;
        setUser(profile.user);
        if (sessionId) {
          const saved = await api<RepairSession>('/repairs/' + encodeURIComponent(sessionId), 'GET', undefined, controller.signal);
          if (controller.signal.aborted) return;
          if (saved.scenarioId !== scenarioId) throw new ApiError('This session belongs to another guide.', 400);
          setSession(saved);
          const firstOpen = saved.steps.findIndex(item => !item.isCompleted);
          setIndex(firstOpen < 0 ? saved.steps.length : firstOpen);
        }
      } catch (cause) {
        if (!controller.signal.aborted && (sessionId || !(cause instanceof ApiError && cause.status === 401))) {
          setError(errorMessage(cause));
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [scenarioId, sessionId]);

  useEffect(() => () => {
    const rec = recognition.current;
    if (rec) {
      rec.onend = null;
      rec.onerror = null;
      rec.onresult = null;
      rec.abort();
    }
    window.speechSynthesis?.cancel();
  }, []);

  async function run(label: string, action: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setPending(label);
    setError('');
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : errorMessage(cause));
    } finally {
      busy.current = false;
      setPending('');
    }
  }

  function snapshot() {
    const image = camera.current?.snapshot();
    if (!image) throw new ApiError('Start the camera and wait for the preview first.', 400);
    return image;
  }

  function identify() {
    void run('Identifying device…', async () => {
      setScan(null);
      setScanMessage('');
      const result = await api<{ identified: false } | { identified: true; diagnosticId: string; deviceName: string; deviceType: string }>(
        '/ai/detect-device', 'POST', { frameImage: snapshot() },
      );
      if (result.identified) {
        setScan({ _id: result.diagnosticId, deviceName: result.deviceName, deviceType: result.deviceType });
      } else {
        setScanMessage('No clear electronic device found. Try a closer, well-lit photo.');
      }
    });
  }

  function inspect() {
    if (!step || locked || !guideStep || finished) return;
    void run('Checking photo…', async () => {
      setObservation('');
      const result = await api<{ observation: string }>('/ai/verify', 'POST', {
        scenarioId, stepIndex: step.stepIndex, safetyAcknowledged: safety, frameImage: snapshot(),
      });
      setObservation(result.observation);
    });
  }

  function navigate(index: number) {
    if (busy.current) return;
    setIndex(index);
    setSafety(false);
    setObservation('');
  }

  function complete() {
    if (!ready || !step || locked || done) return;
    void run('Saving progress…', async () => {
      if (!user) {
        setManualDone(previous => [...previous, step.stepIndex]);
        return;
      }
      let active = session;
      if (!active) {
        requestId.current ??= crypto.randomUUID();
        active = await api<RepairSession>('/repairs/start', 'POST', { scenarioId, requestId: requestId.current });
        setSession(active);
      }
      setSession(await api<RepairSession>(`/repairs/${active._id}/step`, 'PATCH', {
        stepIndex: step.stepIndex, safetyAcknowledged: safety,
      }));
    });
  }

  function speak() {
    if (!step || !window.speechSynthesis) {
      setError('Read-aloud is unavailable in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(
      [requiresSafety ? guideStep?.warningText || 'Review the safety precautions for this step.' : '', step.stepTitle].filter(Boolean).join(' '),
    ));
  }

  function toggleMic() {
    if (recognition.current) {
      recognition.current.onerror = null;
      recognition.current.abort();
      return;
    }
    type Browser = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const browser = window as Browser;
    const Speech = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Speech) {
      setError('Voice commands are unavailable in this browser.');
      return;
    }
    const rec = new Speech();
    rec.lang = 'en-US';
    rec.onresult = event => {
      const command = event.results[0]?.[0]?.transcript.toLowerCase().trim().replace(/[.!?,]+$/, '');
      if (command === 'next') nextButton.current?.click();
      if (command === 'back' || command === 'previous') backButton.current?.click();
      if (command === 'repeat') speakButton.current?.click();
    };
    rec.onend = () => { recognition.current = null; setListening(false); };
    rec.onerror = () => { setError('Could not use the microphone. Check browser permissions.'); };
    try {
      rec.start();
      recognition.current = rec;
      setListening(true);
    } catch {
      setError('Could not start voice recognition.');
    }
  }

  const button = 'inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm font-medium hover:bg-white/10 disabled:opacity-40';
  const primary = button + ' bg-primary text-black hover:bg-cyan-200';

  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-end gap-4 sm:grid-cols-[1fr_auto]">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold text-white"><Wrench className="text-primary" /> Repair workspace</h1>
          <p className="mt-2 text-sm text-gray-400">Identify your device to choose a repair, or select a guide manually.</p>
        </div>
        <label className="flex flex-col gap-1 text-sm text-gray-300">
          Repair guide
          <select value={scenarioId} onChange={event => router.push('/diagnose?scenario=' + event.target.value)}
            disabled={!!pending} className="rounded-xl border border-white/15 bg-[#101018] p-2 text-white">
            {guideOptions.map(([id, item]) => <option key={id} value={id}>{item.deviceName} · {item.issue}</option>)}
          </select>
        </label>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-3">
          <CameraFeed cameraRef={camera} />
          <button type="button" className={button} onClick={identify} disabled={!user || !!pending}>
            <Camera size={16} /> Identify device
          </button>
          <p className="text-xs text-gray-400">The camera stays on your device until you request a photo check or identification. Those actions send a snapshot to Gemini.</p>
          {scanMessage && <p role="status" className="text-sm text-primary">{scanMessage}</p>}
        </section>
        <section className="glass-panel flex flex-col gap-4 rounded-2xl p-5 sm:p-6">
          {scan ? <><ScanRepair key={scan._id} scan={scan} /><button type="button" className="text-sm text-gray-400 underline" onClick={() => setScan(null)}>Back to checklist</button></> : <>
          <header className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-white">{session?.deviceName || guide.deviceName}</h2>
              <p className="mt-1 text-sm text-primary">{guide.issue}</p>
              {ready && <p className="mt-1 text-sm text-gray-400">{finished ? 'All checklist steps confirmed' : `Step ${index + 1} of ${steps.length}`}</p>}
            </div>
            <Link href="/dashboard" className="text-sm text-primary hover:underline">Dashboard</Link>
          </header>
          {!user && !loading && <p className="text-sm text-gray-300"><Link className="text-primary underline" href="/dashboard">Sign in</Link> for camera analysis, AI chat, and saved progress. You can use this checklist as a guest.</p>}
          {loading && <p role="status" className="text-sm text-gray-400">Loading repair workspace…</p>}
          {ready && step && (
            <>
              <h3 className="text-lg font-semibold text-white">{step.stepTitle}</h3>
              {guide.reference && <a href={guide.reference} target="_blank" rel="noreferrer" className="text-sm text-primary underline">Manufacturer instructions</a>}
              {requiresSafety && (
                <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm text-amber-100">
                  <p>{guideStep?.warningText || 'Review the manufacturer’s precautions and isolate power before continuing.'}</p>
                  <label className="mt-3 flex items-start gap-2">
                    <input type="checkbox" checked={safety} disabled={!!pending} onChange={event => setSafety(event.target.checked)} className="mt-1" />
                    I have followed the required safety precautions.
                  </label>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" ref={speakButton} className={button} onClick={speak}><Volume2 size={16} /> Read step</button>
                <button type="button" className={button} onClick={toggleMic} title="Say Next, Back or Repeat"><Mic size={16} /> {listening ? 'Say Next, Back, or Repeat' : 'Voice command'}</button>
                <button type="button" className={button} onClick={inspect} disabled={!user || !!pending || !!locked || !guideStep}><Camera size={16} /> Check photo</button>
              </div>
              {observation && <p className="rounded-lg bg-white/5 p-3 text-sm text-gray-200" role="status"><strong>AI observation</strong><br />{observation}<br /><span className="text-xs text-gray-400">Check the work yourself before marking the step complete.</span></p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" ref={backButton} className={button} disabled={index === 0 || !!pending} onClick={() => navigate(index - 1)}>Back</button>
                {done
                  ? <button type="button" ref={nextButton} className={primary} disabled={!!pending} onClick={() => navigate(index + 1)}>{index + 1 === steps.length ? 'Finish' : 'Next step'}</button>
                  : <button type="button" className={primary} disabled={!!locked || !!pending} onClick={complete}><CheckCircle2 size={16} /> Mark complete</button>}
              </div>
            </>
          )}
          {ready && finished && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primary} onClick={() => {
                if (!downloadReport({ deviceName: session?.deviceName || guide.deviceName, date: new Date().toLocaleDateString(), steps: steps.map(item => ({ ...item, isCompleted: item.isCompleted || manualDone.includes(item.stepIndex) })) })) {
                  setError('Allow pop-ups to open the print view.');
                }
              }}><FileText size={16} /> Print / save PDF</button>
              <button type="button" className={button} onClick={() => navigate(steps.length - 1)}>Review checklist</button>
            </div>
          )}
          </>}
          {pending && <p role="status" className="text-sm text-primary">{pending}</p>}
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        </section>
      </div>
      {user && !scan && <div className="h-96"><Chatbot scenarioId={scenarioId} /></div>}
    </div>
  );
}

function DiagnoseContent() {
  const params = useSearchParams();
  const requested = params.get('scenario') || 'laptop_ram_upgrade';
  const scenarioId = Object.hasOwn(demoScenarios, requested) ? requested : 'laptop_ram_upgrade';
  const sessionId = params.get('repair');
  return <RepairWorkspace key={scenarioId + (sessionId || '')} scenarioId={scenarioId} sessionId={sessionId} />;
}

export default function DiagnosePage() {
  return <Suspense fallback={<p role="status">Loading repair workspace…</p>}><DiagnoseContent /></Suspense>;
}
