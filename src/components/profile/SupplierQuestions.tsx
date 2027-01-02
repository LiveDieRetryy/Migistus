import { useEffect, useState } from 'react';
import ReportProfileButton from './ReportProfileButton';

export default function SupplierQuestions({ supplierId, isOwner }: { supplierId: number; isOwner: boolean }) {
  const [questions, setQuestions] = useState<any[]>([]);
  const [question, setQuestion] = useState('');
  const [message, setMessage] = useState('');
  const [answering, setAnswering] = useState<number | null>(null);
  const [answer, setAnswer] = useState('');
  const [search, setSearch] = useState('');
  const load = async () => {
    const response = await fetch(`/api/profiles/trust?action=questions&supplierId=${supplierId}`, { credentials: 'include' });
    const data = await response.json();
    if (response.ok) setQuestions(data.questions || []);
  };
  useEffect(() => { if (supplierId) load(); }, [supplierId]);
  const submitQuestion = async () => {
    const response = await fetch('/api/profiles/trust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operation: 'supplier-question', supplierId, question }),
    });
    const data = await response.json();
    setMessage(response.ok ? 'Question sent to the supplier.' : data.error || 'Unable to ask question');
    if (response.ok) { setQuestion(''); load(); }
  };
  const submitAnswer = async (questionId: number) => {
    const response = await fetch('/api/profiles/trust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operation: 'supplier-answer', questionId, answer }),
    });
    const data = await response.json();
    if (!response.ok) setMessage(data.error || 'Unable to answer');
    else { setAnswering(null); setAnswer(''); load(); }
  };
  return <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
    <div><h2 className="text-xl font-bold">Questions for this supplier</h2><p className="mt-1 text-sm text-zinc-400">Public answers become part of the supplier’s trust profile. Verified purchases receive a distinct label.</p></div>
    <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search public Q&A" className="mt-4 w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3" />
    {!isOwner && <div className="mt-5 rounded-xl bg-zinc-950/50 p-4"><textarea value={question} onChange={(event) => setQuestion(event.target.value)} minLength={10} maxLength={2000} rows={4} placeholder="Ask about sourcing, fulfillment, specifications, support, or compatibility." className="w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><div className="mt-3 flex justify-end"><button onClick={submitQuestion} disabled={question.trim().length < 10} className="rounded-lg bg-yellow-500 px-5 py-2 font-bold text-black disabled:opacity-50">Ask Supplier</button></div></div>}
    {message && <p role="status" className="mt-3 text-sm text-yellow-300">{message}</p>}
    <div className="mt-5 space-y-4">{questions.filter((item) => `${item.question} ${item.answer || ''}`.toLowerCase().includes(search.toLowerCase())).map((item) => <article key={item.id} className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-5">
      <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold">{item.username}</p><span className={`text-xs ${item.verified_purchase ? 'text-green-400' : 'text-zinc-500'}`}>{item.verified_purchase ? 'Verified customer' : 'Community question'}</span></div>
      <p className="mt-3 text-zinc-200">{item.question}</p>
      {item.answer ? <div className="mt-4 border-l-2 border-yellow-500 bg-yellow-500/5 p-4"><p className="text-xs font-bold uppercase tracking-widest text-yellow-400">Supplier response</p><p className="mt-2 text-sm text-zinc-300">{item.answer}</p>{item.answered_at && <p className="mt-2 text-xs text-zinc-500">{new Date(item.answered_at).toLocaleString()}</p>}</div> : isOwner ? <div className="mt-4">{answering === item.id ? <div><textarea value={answer} onChange={(event) => setAnswer(event.target.value)} rows={4} className="w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><button onClick={() => submitAnswer(item.id)} className="mt-2 rounded-lg bg-yellow-500 px-4 py-2 font-bold text-black">Publish answer</button></div> : <button onClick={() => setAnswering(item.id)} className="text-sm font-semibold text-yellow-400">Answer question</button>}</div> : <p className="mt-3 text-sm text-zinc-500">Awaiting supplier response</p>}
      <div className="mt-3 flex justify-end"><ReportProfileButton targetType="supplier_question" targetId={item.id} label="Report question" /></div>
    </article>)}{!questions.length && <p className="rounded-xl border border-dashed border-zinc-700 p-6 text-center text-zinc-500">No public questions yet. Ask the first one.</p>}</div>
  </section>;
}
