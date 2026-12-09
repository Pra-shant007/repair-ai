export interface ReportData {
  deviceName: string;
  date: string;
  steps: { stepTitle: string; safetyRisk: string; isCompleted: boolean }[];
}

export function downloadReport({ deviceName, date, steps }: ReportData) {
  const popup = window.open('', '_blank');
  if (!popup) return false;
  popup.opener = null;
  const doc = popup.document;
  doc.title = 'Repair checklist report';
  const style = doc.createElement('style');
  style.textContent = 'body{font:16px/1.6 system-ui,sans-serif;max-width:48rem;margin:3rem auto;padding:0 1rem;color:#161616}li{margin:.5rem 0}';
  doc.head.append(style);
  function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '') {
    const element = doc.createElement(tag);
    element.textContent = text;
    parent.append(element);
    return element;
  }
  add(doc.body, 'h1', 'Repair checklist report');
  add(doc.body, 'p', `${deviceName} · ${date}`);
  const list = add(doc.body, 'ol');
  for (const step of steps) {
    add(list, 'li', `${step.stepTitle} — ${step.isCompleted ? 'Confirmed' : 'Pending'}`);
  }
  popup.focus();
  popup.print();
  return true;
}
