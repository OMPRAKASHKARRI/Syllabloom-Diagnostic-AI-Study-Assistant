import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Send, Trash2, FileText } from 'lucide-react';
import { tutorApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';
import SubjectSelect from '../components/SubjectSelect';
import { Badge, Button, ErrorState, PageHeader } from '../components/ui';

function Sources({ sources }) {
  const [open, setOpen] = useState(null);
  if (!sources?.length) return null;
  return (
    <div className="mt-3 border-t border-ink-100 pt-2">
      <p className="mb-1 text-xs text-ink-500">Sources from your materials</p>
      <div className="flex flex-wrap gap-1.5">
        {sources.map((s, i) => (
          <button key={i} onClick={() => setOpen(open === i ? null : i)} className="inline-flex items-center gap-1 rounded bg-ink-100 px-2 py-1 text-xs text-ink-700 hover:bg-ink-200">
            <FileText size={12} /> {s.documentName}{s.page ? `, p.${s.page}` : ''} <span className="text-ink-400">({Math.round(s.score * 100)}%)</span>
          </button>
        ))}
      </div>
      {open !== null && <p className="mt-2 rounded bg-ink-50 p-2 text-xs text-ink-700">“{sources[open].snippet}…”</p>}
    </div>
  );
}

export default function Tutor() {
  const toast = useToast();
  const [subject, setSubject] = useState('');
  const [convoId, setConvoId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  const list = useAsync(() => tutorApi.conversations(), []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, busy]);

  const open = async (id) => {
    try { const r = await tutorApi.conversation(id); setConvoId(id); setMessages(r.conversation.messages); } catch (e) { toast.error(errorMessage(e)); }
  };
  const fresh = () => { setConvoId(null); setMessages([]); };
  const remove = async (id) => { try { await tutorApi.remove(id); if (id === convoId) fresh(); list.reload(true); } catch (e) { toast.error(errorMessage(e)); } };

  const send = async (e) => {
    e.preventDefault();
    const question = q.trim();
    if (question.length < 2 || busy) return;
    setMessages((m) => [...m, { role: 'user', content: question }]);
    setQ(''); setBusy(true);
    try {
      const r = await tutorApi.ask({ question, conversationId: convoId || undefined, topicMapId: subject || null });
      setConvoId(r.conversationId);
      setMessages((m) => [...m, { role: 'assistant', content: r.answer, insufficientContext: r.insufficientContext, sources: r.sources }]);
      list.reload(true);
    } catch (err) {
      setMessages((m) => m.slice(0, -1)); setQ(question);
      toast.error(errorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Study assistant" description="Ask questions about your uploaded study materials. Answers come only from your documents, with sources." />
      <div className="grid gap-4 lg:grid-cols-4">
        <aside className="space-y-3 lg:col-span-1">
          <SubjectSelect allowAll label="Limit to subject" value={subject} onChange={setSubject} />
          <Button variant="secondary" className="w-full" onClick={fresh}><Plus size={14} /> New conversation</Button>
          {list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : (
            <ul className="space-y-1">{(list.data?.conversations || []).map((c) => (
              <li key={c._id} className={`flex items-center gap-1 rounded-md ${c._id === convoId ? 'bg-brand-50' : 'hover:bg-ink-100'}`}>
                <button className="min-w-0 flex-1 truncate px-2 py-2 text-left text-sm" onClick={() => open(c._id)}>{c.title}</button>
                <button className="px-2 text-ink-400 hover:text-weak" aria-label="Delete conversation" onClick={() => remove(c._id)}><Trash2 size={14} /></button>
              </li>))}</ul>
          )}
        </aside>
        <div className="card flex h-[70vh] flex-col lg:col-span-3">
          <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
            {!messages.length && (
              <div className="mx-auto mt-16 max-w-md text-center text-sm text-ink-500">
                <p className="font-serif text-lg text-ink-900">Ask about anything in your notes</p>
                <p className="mt-1">For example: “Explain method overriding” or “What are the types of inheritance?” No materials yet? <Link className="text-brand underline" to="/documents/upload">Upload some</Link>.</p>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex'}>
                <div className={`max-w-[85%] rounded-lg p-3 text-sm ${m.role === 'user' ? 'bg-ink-900 text-white' : m.insufficientContext ? 'border border-medium/40 bg-medium-50' : 'border border-ink-200 bg-white'}`}>
                  {m.insufficientContext && m.role === 'assistant' && <Badge tone="medium">Not found in your materials</Badge>}
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.role === 'assistant' && <Sources sources={m.sources} />}
                </div>
              </div>
            ))}
            {busy && <p className="text-sm text-ink-500">Searching your materials…</p>}
            <div ref={end} />
          </div>
          <form onSubmit={send} className="flex gap-2 border-t border-ink-100 p-3">
            <input className="field" placeholder="Ask a question…" value={q} onChange={(e) => setQ(e.target.value)} maxLength={1000} aria-label="Your question" />
            <Button type="submit" loading={busy} disabled={q.trim().length < 2} aria-label="Send"><Send size={16} /></Button>
          </form>
        </div>
      </div>
    </>
  );
}
