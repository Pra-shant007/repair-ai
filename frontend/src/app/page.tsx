import Link from 'next/link';
import { BookOpen, Camera, CheckCircle2, MessageSquare, Play } from 'lucide-react';
import { demoScenarios } from '@/utils/repairGuides';

const features = [
  { icon: Camera, title: 'Camera identification', text: 'Send a snapshot to identify a visible device or get a second look at a repair step.' },
  { icon: CheckCircle2, title: 'Repair checklists', text: 'Follow the steps, review safety precautions, and print a report of your progress.' },
  { icon: MessageSquare, title: 'AI repair chat', text: 'Ask about a step, the tools you need, or what to check next.' },
];

export default function Home() {
  return (
    <div className="flex flex-col gap-12 py-4 md:gap-16 md:py-10">
      <section className="grid items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col items-start gap-5">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-6xl">
            Repair your electronics <span className="text-primary">step by step</span>
          </h1>
          <p className="max-w-xl text-lg text-gray-300">
            Identify a device with your camera, follow a repair checklist, and keep a record of what you’ve done.
          </p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link href="/diagnose" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-8 py-3 text-lg font-bold text-black shadow-lg shadow-primary/20 transition-colors hover:bg-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
              <Play size={18} fill="currentColor" aria-hidden="true" /> Start
            </Link>
            <Link href="/knowledge-base" className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 font-semibold text-white hover:bg-white/10"><BookOpen size={19} /> Knowledge base</Link>
          </div>
        </div>
        <section className="glass-panel rounded-2xl p-5">
          <h2 className="text-lg font-semibold text-white">Model-specific guides</h2>
          <ul className="mt-3 divide-y divide-white/10">
            {Object.entries(demoScenarios).filter(([, guide]) => guide.deviceName !== guide.deviceType).map(([id, guide]) => (
              <li key={id}>
                <Link href={`/diagnose?scenario=${id}`} className="flex items-center justify-between gap-3 rounded px-2 py-3 hover:bg-white/5">
                  <span className="font-medium text-white">{guide.deviceName}</span>
                  <span className="shrink-0 text-sm text-primary">{guide.steps.length} steps</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </section>
      <section aria-label="Features" className="grid gap-4 md:grid-cols-3">
        {features.map(({ icon: Icon, title, text }) => (
          <div key={title} className="glass-panel rounded-xl p-5">
            <Icon className="mb-3 text-primary" size={23} />
            <h2 className="text-base font-semibold text-white">{title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-gray-400">{text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
