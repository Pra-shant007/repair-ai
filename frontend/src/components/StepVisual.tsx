import { BatteryCharging, Cable, Camera, Check, CirclePower, ClipboardList, Cog, HardDrive, Lightbulb, Monitor, Radio, Settings2, Speaker, Wifi, Wrench } from 'lucide-react';

function symbol(part: string) {
  if (/battery|charg|adapter/i.test(part)) return BatteryCharging;
  if (/cable|cord|usb|jack|connector|plug|port|input|ethernet|hdmi/i.test(part)) return Cable;
  if (/power|switch/i.test(part)) return CirclePower;
  if (/network|wi-fi|router|signal/i.test(part)) return Wifi;
  if (/antenna|receiver|pair|sensor|range/i.test(part)) return Radio;
  if (/screen|monitor|display|video|preview/i.test(part)) return Monitor;
  if (/audio|volume|speaker|sound|playback|mute/i.test(part)) return Speaker;
  if (/drive|storage|memory|card|disk|ssd/i.test(part)) return HardDrive;
  if (/status|indicator|lamp|light|brightness/i.test(part)) return Lightbulb;
  if (/lens|camera|shutter|image/i.test(part)) return Camera;
  if (/setting|mode|control|timer|speed|level|calibration/i.test(part)) return Settings2;
  if (/code|note|label|manual|result|model/i.test(part)) return ClipboardList;
  if (/filter|cover|mount|slot|clip|screw|tray/i.test(part)) return Wrench;
  return Cog;
}

// Normalised coordinates on reference layouts. A marker identifies the part to inspect.
const diagrams = {
  laptop_ram_upgrade: ['board', [30, 36], [165, 95], [129, 56], [167, 56], [167, 56]],
  ssd_installation: ['board', [30, 36], [63, 78], [103, 78], [40, 78], [63, 78]],
  laptop_display: ['laptop', [127, 93], [54, 102], [206, 56]],
  laptop_charge: ['laptop', [54, 102], [23, 91], [141, 35]],
  laptop_not_booting: ['laptop', [23, 91], [156, 92], [113, 55], [113, 55]],
  phone_charge: ['phone', [116, 102], [49, 86], [116, 37]],
  broken_charging_port: ['phone', [116, 102], [89, 53], [144, 61], [116, 91], [116, 102]],
  router_network: ['router', [181, 73], [78, 71], [138, 72]],
  wifi_adapter_issue: ['router', [138, 72], [58, 41], [114, 89], [138, 72]],
} as const;

function Diagram({ id, index, part }: { id: keyof typeof diagrams; index: number; part: string }) {
  const [kind, ...points] = diagrams[id];
  const [x, y] = points[index];
  return (
    <svg role="img" aria-label={part + ' highlighted on a simplified ' + kind} viewBox="0 0 240 128" className="mx-auto h-36 w-full" fill="#162637" stroke="#93adc5" strokeWidth="1.5" strokeLinejoin="round">
      {kind === 'board' && <>
        <rect x="30" y="14" width="180" height="100" rx="7" />
        <path d="M12 36h18m-15-5v10h14V31zM45 48h60v-9h25M80 90v13h33V65h15" fill="none" />
        <rect x="44" y="23" width="37" height="18" rx="2" />
        <rect x="40" y="66" width="63" height="24" rx="2" fill="#19423f" />
        <path d="M43 68v20m8-16h12v12H51zm19 0h12v12H70z" />
        <circle cx="103" cy="78" r="4" />
        <rect x="131" y="44" width="70" height="24" rx="2" fill="#19423f" />
        <path d="M127 50v12h4m74-12v12h-4M133 66h66M138 49h10v11h-10zm16 0h10v11h-10zm16 0h10v11h-10zm16 0h10v11h-10z" />
        <path d="M140 88h51v16h-51zM151 88V76h12v12m5 5v6m-3-3h6" />
      </>}
      {kind === 'laptop' && <>
        <rect x="55" y="20" width="115" height="69" rx="5" />
        <rect x="61" y="26" width="103" height="57" rx="2" fill="#0b1421" />
        <path d="M55 89h115l13 17H42zM42 106l6 4h129l6-4M81 95h59m-66 5h76M135 32h13v6h-13zM181 38h52v37h-52zM207 75v8m-11 0h22M24 93v9h30M13 80h21v14H13zm5 0v-8m11 0v-8" />
      </>}
      {kind === 'phone' && <>
        <rect x="85" y="11" width="62" height="93" rx="9" />
        <rect x="90" y="17" width="52" height="81" rx="5" fill="#0b1421" />
        <path d="M108 32h16v10h-16zm16 3h3v4h-3M109 102h14M40 72h18v25H40zm4 0v-7m9 0v-7M49 97v17h67v-6" />
        {id === 'broken_charging_port' && <path d="M96 28h39v53H96zM96 87h39v8H96zm39-29h10v7h-10" />}
      </>}
      {kind === 'router' && <>
        <path d="M55 61V18h6v43m118 0V18h6v43" />
        <rect x="42" y="59" width="156" height="34" rx="6" />
        <path d="M66 64h23v15H66zm29 0h23v15H95zm35 8h5m5 0h5m5 0h5m5 0h5" />
        <circle cx="181" cy="73" r="4" />
        <path d="M101 35q19-17 38 0m-31 7q12-11 24 0m-16 7q4-4 8 0" fill="none" />
      </>}
      <circle cx={x} cy={y} r="13" fill="#00f0ff" fillOpacity=".18" stroke="#00f0ff" strokeWidth="2" />
      <circle cx={x} cy={y} r="3" fill="#00f0ff" stroke="none" />
    </svg>
  );
}

export default function StepVisual({ id, labels, index }: { id: string; labels: string[]; index: number }) {
  const detailed = Object.hasOwn(diagrams, id);
  return (
    <figure aria-label="Visual repair guide" className="rounded-xl border border-white/10 bg-[#0a111c] p-3">
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-400">
        {detailed ? 'Illustration · layout varies by model' : 'Check sequence'}
        <strong className="text-sm text-primary">{labels[index]}</strong>
      </figcaption>
      {detailed && <Diagram id={id as keyof typeof diagrams} index={index} part={labels[index]} />}
      <ol className="mt-3 flex">
        {labels.map((label, i) => {
          const Icon = i < index ? Check : symbol(label);
          return <li key={i} aria-current={i === index ? 'step' : undefined}
            className={`relative flex min-w-0 flex-1 flex-col items-center gap-2 text-center text-xs ${i === index ? 'text-primary' : 'text-gray-400'}`}>
            {i > 0 && <span className="absolute right-1/2 top-5 h-px w-full bg-slate-600" />}
            <span className={`relative z-10 grid size-10 place-items-center rounded-full border ${i === index ? 'border-primary bg-cyan-950' : 'border-slate-600 bg-slate-900'}`}>
              <Icon size={20} />
            </span>
            <span className="sr-only px-0.5 [overflow-wrap:anywhere] sm:not-sr-only">{label}</span>
          </li>;
        })}
      </ol>
    </figure>
  );
}
