import { useState } from 'react';
import { api } from '../lib/api.js';

export default function WhatsAppSender() {
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setStatus('Queuing\u2026');
    try {
      const res = await api<{ queued: number }>('/api/whatsapp/send', {
        method: 'POST',
        body: JSON.stringify({ to: to.split(',').map((s) => s.trim()).filter(Boolean), message }),
      });
      setStatus(`Queued ${res.queued} message(s) \u2014 mock delivery`);
    } catch (e: any) {
      setStatus(`Failed: ${e.message}`);
    }
  }

  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">WhatsApp Shift Summary</h1>
      <form onSubmit={send} className="bg-white rounded-2xl shadow p-5 space-y-3">
        <div>
          <label className="text-sm font-medium">Recipients (comma-separated phone numbers)</label>
          <input
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-full mt-1 rounded-xl border border-surface-sunken px-3 py-2"
            placeholder="+1 555 123 4567, +1 555 987 6543"
            required
          />
        </div>
        <div>
          <label className="text-sm font-medium">Message</label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            className="w-full mt-1 rounded-xl border border-surface-sunken px-3 py-2"
            required
          />
        </div>
        <button className="bg-brand text-white rounded-xl px-4 py-2 font-semibold">Send (mock)</button>
        {status && <p className="text-sm text-ink-muted">{status}</p>}
      </form>
    </div>
  );
}
