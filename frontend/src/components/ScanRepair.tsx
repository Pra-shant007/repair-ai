'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, errorMessage, type RepairSession } from '@/utils/api';
import { demoScenarios, matchingGuides } from '@/utils/repairGuides';
import Diagnosis from './Diagnosis';

export type DeviceScan = { _id: string; deviceName: string; deviceType: string };

export default function ScanRepair({ scan }: { scan: DeviceScan }) {
  const router = useRouter();
  const options = matchingGuides(scan.deviceName, scan.deviceType);
  const [selected, setSelected] = useState(options[0]);
  const [pending, setPending] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef<string>(null);
  const guide = demoScenarios[selected];

  function selectGuide(id: string) {
    setSelected(id);
    setStopped(false);
    setError('');
  }

  async function start() {
    if (pending || stopped) return;
    setPending(true);
    setError('');
    try {
      requestId.current ??= crypto.randomUUID();
      const repair = await api<RepairSession>('/repairs/start', 'POST', {
        diagnosticId: scan._id, scenarioId: selected, requestId: requestId.current,
      });
      router.push(`/diagnose?scenario=${selected}&repair=${repair._id}`);
    } catch (cause) {
      setError(errorMessage(cause));
      setPending(false);
    }
  }

  return (
    <div className="grid gap-3">
      <h3 className="font-semibold text-white">{scan.deviceName}</h3>
      <label className="grid gap-1 text-sm text-gray-300">
        What do you want to fix?
        <select value={selected} onChange={event => selectGuide(event.target.value)} disabled={pending}
          className="rounded-lg border border-white/15 bg-[#101018] p-2 text-white">
          {options.map(id => <option key={id} value={id}>{demoScenarios[id].issue}</option>)}
        </select>
      </label>
      <p className="text-sm text-gray-400">
        {selected === 'general_check' ? 'General troubleshooting' : guide.deviceName === guide.deviceType ? guide.deviceType + ' troubleshooting' : guide.deviceName + ' guide'} · {guide.steps.length} steps
      </p>
      <Diagnosis key={selected} scenarioId={selected} diagnosticId={scan._id} signedIn choose={selectGuide} onStop={setStopped} />
      <button type="button" onClick={start} disabled={pending || stopped} className="rounded-xl bg-primary px-4 py-2 font-semibold text-black disabled:opacity-50">
        {pending ? 'Starting…' : 'Start step-by-step repair'}
      </button>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    </div>
  );
}
