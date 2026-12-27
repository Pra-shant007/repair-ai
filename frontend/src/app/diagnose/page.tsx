'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Camera, CheckCircle2, FileText, Wrench } from 'lucide-react';
import ScanRepair, { type DeviceScan } from '@/components/ScanRepair';
import CameraFeed, { type CameraHandle } from '@/components/CameraFeed';
import Diagnosis from '@/components/Diagnosis';
import StepVisual from '@/components/StepVisual';
import VoiceAssistant from '@/components/VoiceAssistant';
import guidance from '@/utils/stepGuidance.json';
import Chatbot from '@/components/Chatbot';
import { api, ApiError, errorMessage, type RepairSession, type User } from '@/utils/api';
import { demoScenarios } from '@/utils/repairGuides';
import { downloadReport } from '@/utils/pdfGenerator';

const guideOptions = Object.entries(demoScenarios).sort(([, a], [, b]) => a.deviceName.localeCompare(b.deviceName));

const stepGuidance: Record<string, string[][]> = guidance;
type PhotoCheck = { observation: string; point: { x: number; y: number; label: string } | null };

function RepairWorkspace({ scenarioId, sessionId }: { scenarioId: string; sessionId: string | null }) {
  const router = useRouter();
  const guide = demoScenarios[scenarioId];
  const camera = useRef<CameraHandle>(null);
  const requestId = useRef<string>(null);
  const busy = useRef(false);
  const [stopped, setStopped] = useState(false);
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
  const [photo, setPhoto] = useState<PhotoCheck & { frame: string }>();
  const steps = session?.steps ?? guide.steps.map(step => ({ ...step, isCompleted: false }));
  const step = steps[index];
  const finished = index === steps.length;
  const done = step && (step.isCompleted || manualDone.includes(step.stepIndex));
  const requiresSafety = step && step.safetyRisk !== 'safe';
  const locked = stopped || (requiresSafety && !safety);
  const cues = stepGuidance[scenarioId];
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
        setStopped(false);
        setPhoto(undefined);
        setScan({ _id: result.diagnosticId, deviceName: result.deviceName, deviceType: result.deviceType });
      } else {
        setScanMessage('No clear electronic device found. Try a closer, well-lit photo.');
      }
    });
  }

  function inspect() {
    if (!step || locked || !guideStep || finished) return;
    void run('Checking photo…', async () => {
      setPhoto(undefined);
      const frame = snapshot();
      const result = await api<PhotoCheck>('/ai/verify', 'POST', {
        scenarioId, stepIndex: step.stepIndex, safetyAcknowledged: safety, frameImage: frame,
      });
      setPhoto({ ...result, frame });
    });
  }

  function navigate(index: number) {
    if (busy.current) return;
    setIndex(index);
    setSafety(false);
    setPhoto(undefined);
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

  const button = 'inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm font-medium hover:bg-white/10 disabled:opacity-40';
  const primary = button + ' bg-primary text-black hover:bg-cyan-200';

  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-end gap-4 sm:grid-cols-[1fr_auto]">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold text-white"><Wrench className="text-primary" /> Repair workspace</h1>
          <p className="mt-2 text-sm text-gray-400">Identify your device to choose a repair, or select a guide manually.</p>
        </div>
        <label className="flex min-w-0 flex-col gap-1 text-sm text-gray-300">
          Repair guide
          <select value={scenarioId} onChange={event => router.push('/diagnose?scenario=' + event.target.value)}
            disabled={!!pending} className="w-full min-w-0 max-w-md rounded-xl border border-white/15 bg-[#101018] p-2 text-white">
            {guideOptions.map(([id, item]) => <option key={id} value={id}>{item.deviceName} · {item.issue}</option>)}
          </select>
        </label>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className={`flex min-w-0 flex-col gap-3 ${!user && !loading ? 'max-lg:hidden' : ''}`}>
          {ready && !scan && !stopped && guideStep && cues?.[index] && <div className="hidden lg:block">
            <StepVisual id={scenarioId} labels={cues.map(([label]) => label)} index={index} />
          </div>}
          <CameraFeed cameraRef={camera} />
          <button type="button" className={button} onClick={identify} disabled={!user || !!pending}>
            <Camera size={16} /> Identify device
          </button>
          <p className="text-xs text-gray-400">The camera stays on your device until you request a photo check or identification. Those actions send a snapshot to Gemini.</p>
          {scanMessage && <p role="status" className="text-sm text-primary">{scanMessage}</p>}
        </section>
        <section className="glass-panel flex min-w-0 flex-col gap-4 rounded-2xl p-4 sm:p-6">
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
              <Diagnosis scenarioId={scenarioId} signedIn={!!user} onStop={setStopped}
                choose={id => { if (id !== scenarioId) router.push('/diagnose?scenario=' + id); }} />
              {!stopped && <>
              <h3 className="text-lg font-semibold text-white">{step.stepTitle}</h3>
              {guideStep && cues?.[index] && <div className="lg:hidden">
                <StepVisual id={scenarioId} labels={cues.map(([label]) => label)} index={index} />
              </div>}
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
              <VoiceAssistant key={index + ':' + locked + ':' + done} disabled={!!pending} signedIn={!!user}
                english={[guideStep?.warningText || (requiresSafety ? 'Review the safety precautions first.' : ''), step.stepTitle].filter(Boolean).join(' ')}
                hinglish={guideStep ? cues?.[index]?.[1] : undefined}
                back={index > 0 ? () => navigate(index - 1) : undefined}
                next={done ? () => navigate(index + 1) : undefined}
                complete={!locked && !done ? complete : undefined} />
              <div className="flex flex-wrap gap-2">
                <button type="button" className={button} onClick={inspect} disabled={!user || !!pending || !!locked || !guideStep}><Camera size={16} /> Check photo</button>
              </div>
              {photo && <figure className="grid gap-2 rounded-lg bg-white/5 p-3 text-sm" aria-live="polite">
                {photo.point && <div className="relative overflow-hidden rounded-lg">
                  {/* A temporary local camera frame cannot use the image optimisation service. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.frame} alt={'Camera snapshot highlighting ' + photo.point.label} className="w-full" />
                  <span className="absolute size-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-primary bg-primary/15 ring-2 ring-black"
                    style={{ left: photo.point.x / 10 + '%', top: photo.point.y / 10 + '%' }} />
                </div>}
                <figcaption><strong>{photo.point ? 'Possible location · ' + photo.point.label : 'No clear marker · try a closer photo'}</strong>
                  <p>{photo.observation}</p>
                  <p className="text-xs text-gray-400">Verify the part and the work yourself before continuing.</p>
                </figcaption>
                <button type="button" className="justify-self-start underline" onClick={() => setPhoto(undefined)}>Dismiss photo</button>
              </figure>}
              <div className="flex flex-wrap gap-2">
                <button type="button" className={button} disabled={index === 0 || !!pending} onClick={() => navigate(index - 1)}>Back</button>
                {done
                  ? <button type="button" className={primary} disabled={!!pending} onClick={() => navigate(index + 1)}>{index + 1 === steps.length ? 'Finish' : 'Next step'}</button>
                  : <button type="button" className={primary} disabled={!!locked || !!pending} onClick={complete}><CheckCircle2 size={16} /> Mark complete</button>}
              </div>
              </>}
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
  const requested = params.get('scenario') || 'general_check';
  const scenarioId = Object.hasOwn(demoScenarios, requested) ? requested : 'general_check';
  const sessionId = params.get('repair');
  return <RepairWorkspace key={scenarioId + (sessionId || '')} scenarioId={scenarioId} sessionId={sessionId} />;
}

export default function DiagnosePage() {
  return <Suspense fallback={<p role="status">Loading repair workspace…</p>}><DiagnoseContent /></Suspense>;
}
