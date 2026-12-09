'use client';

import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { api, errorMessage } from '@/utils/api';

type Message = { role: 'user' | 'model'; text: string };

export default function Chatbot({ scenarioId }: { scenarioId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController>(null);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, pending]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError('');
    const next: Message[] = [...messages, { role: 'user', text }];
    setMessages(next);
    setInput('');
    try {
      const { reply } = await api<{ reply: string }>('/ai/chat', 'POST', {
        message: text, scenarioId, history: messages.slice(-8),
      }, controller.signal);
      setMessages([...next, { role: 'model', text: reply }]);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setMessages(messages);
        setInput(text);
        setError(errorMessage(cause));
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <section className="glass-panel flex h-full flex-col overflow-hidden rounded-2xl">
      <h2 className="flex items-center gap-2 border-b border-white/10 p-4 font-semibold text-white"><MessageSquare className="text-primary" size={18} /> AI repair chat</h2>
      <div ref={log} role="log" aria-label="Chat messages" className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
        {messages.length === 0 && <p className="text-sm text-gray-400">Ask about tools, safety precautions, or a step in this guide.</p>}
        {messages.map((message, index) => (
          <p key={index} className={`max-w-[90%] whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-sm ${message.role === 'user' ? 'self-end bg-primary/15 text-white' : 'self-start bg-white/10 text-gray-100'}`}>
            {message.text}
          </p>
        ))}
        {pending && <p className="text-sm text-gray-400">Waiting for a reply…</p>}
      </div>
      {error && <p role="alert" className="px-4 text-sm text-red-300">{error}</p>}
      <form onSubmit={send} className="flex gap-2 p-4">
        <input value={input} onChange={event => setInput(event.target.value)} maxLength={2000} disabled={pending} aria-label="Repair question" placeholder="Ask a repair question…" className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/25 px-3 py-2 text-sm text-white" />
        <button type="submit" disabled={!input.trim() || pending} aria-label="Send message" className="rounded-xl bg-primary px-3 text-black disabled:opacity-40"><Send size={17} /></button>
      </form>
    </section>
  );
}
