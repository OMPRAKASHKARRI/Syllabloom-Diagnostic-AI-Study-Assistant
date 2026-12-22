import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bot,
  ChevronDown,
  FileText,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react';
import { tutorApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';
import SubjectSelect from '../components/SubjectSelect';

const SUGGESTIONS = [
  'Explain a difficult concept from my notes',
  'Summarize the key ideas in this subject',
  'Give me a simple example of a topic I am studying',
];

function InlineText({ text }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={index} className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[0.9em] text-teal-900">{part.slice(1, -1)}</code>;
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

function MarkdownMessage({ content }) {
  const lines = String(content || '').split(/\r?\n/);
  const blocks = [];
  let list = [];
  let code = [];
  let inCode = false;
  const flushList = () => {
    if (list.length) {
      blocks.push(<ul key={`list-${blocks.length}`} className="my-3 list-disc space-y-1.5 pl-5 marker:text-teal-600">{list.map((line, index) => <li key={index} className="pl-1"><InlineText text={line} /></li>)}</ul>);
      list = [];
    }
  };
  const flushCode = () => {
    blocks.push(
      <pre key={`code-${blocks.length}`} className="my-3 overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs leading-5 text-slate-100">
        <code>{code.join('\n')}</code>
      </pre>,
    );
    code = [];
  };

  lines.forEach((line, index) => {
    if (line.trim().startsWith('```')) {
      flushList();
      if (inCode) flushCode();
      inCode = !inCode;
      return;
    }
    if (inCode) {
      code.push(line);
      return;
    }
    const item = line.match(/^\s*(?:[-*]|\d+\.)\s+(.+)$/);
    if (item) {
      list.push(item[1]);
      return;
    }
    flushList();
    if (!line.trim()) return;
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const Tag = heading[1].length === 1 ? 'h3' : 'h4';
      blocks.push(<Tag key={`heading-${index}`} className="mb-2 mt-4 font-semibold text-slate-900 first:mt-0"><InlineText text={heading[2]} /></Tag>);
    } else {
      blocks.push(<p key={`paragraph-${index}`} className="my-2 whitespace-pre-wrap leading-7 first:mt-0 last:mb-0"><InlineText text={line} /></p>);
    }
  });
  flushList();
  if (code.length) flushCode();
  return <div className="break-words text-sm text-slate-700">{blocks}</div>;
}

function SourceList({ sources }) {
  const [expanded, setExpanded] = useState(null);
  if (!sources?.length) return null;

  return (
    <div className="mt-4 border-t border-slate-200 pt-3">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Sources from your materials</p>
      <ul className="space-y-2">
        {sources.map((source, index) => (
          <li key={`${source.documentId || source.documentName}-${source.chunkIndex ?? index}`} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setExpanded(expanded === index ? null : index)}
              aria-expanded={expanded === index}
              className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-teal-700"
            >
              <FileText size={15} className="shrink-0 text-teal-700" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{source.documentName || 'Study material'}{source.page ? ` · Page ${source.page}` : ''}</span>
              {Number.isFinite(source.score) && <span className="shrink-0 rounded-md bg-teal-50 px-1.5 py-1 text-[10px] font-semibold text-teal-800">{Math.round(source.score * 100)}% match</span>}
              <ChevronDown size={14} className={`shrink-0 text-slate-400 transition-transform ${expanded === index ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {expanded === index && source.snippet && (
              <blockquote className="border-t border-slate-100 bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-600">
                “{source.snippet}”
              </blockquote>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ConversationList({ conversations, activeId, onOpen, onDelete, onNew }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-4">
        <h2 className="text-sm font-semibold text-slate-800">Conversations</h2>
        <button type="button" onClick={onNew} aria-label="New conversation" title="New conversation" className="grid size-9 place-items-center rounded-xl text-teal-700 transition hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
          <Plus size={18} aria-hidden="true" />
        </button>
      </div>
      <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
        {conversations.map((conversation) => (
          <li key={conversation._id} className={`group flex min-w-0 items-center gap-1 rounded-xl ${conversation._id === activeId ? 'bg-teal-50' : 'hover:bg-slate-50'}`}>
            <button type="button" onClick={() => onOpen(conversation._id)} title={conversation.title} className={`min-h-11 min-w-0 flex-1 truncate rounded-xl px-3 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-700 ${conversation._id === activeId ? 'font-semibold text-teal-900' : 'text-slate-600'}`}>
              {conversation.title || 'New conversation'}
            </button>
            <button type="button" onClick={() => onDelete(conversation)} aria-label={`Delete ${conversation.title || 'conversation'}`} className="mr-1 grid size-9 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700">
              <Trash2 size={15} aria-hidden="true" />
            </button>
          </li>
        ))}
        {!conversations.length && <li className="px-3 py-5 text-center text-xs leading-5 text-slate-400">Your saved conversations will appear here.</li>}
      </ul>
    </div>
  );
}

export default function Tutor() {
  const toast = useToast();
  const [subject, setSubject] = useState('');
  const [convoId, setConvoId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const end = useRef(null);
  const list = useAsync(() => tutorApi.conversations(), []);
  const conversations = list.data?.conversations || [];

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);
  useEffect(() => {
    if (!deleteTarget) return undefined;
    const close = (event) => { if (event.key === 'Escape') setDeleteTarget(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [deleteTarget]);

  const openConversation = async (id) => {
    try {
      const response = await tutorApi.conversation(id);
      setConvoId(id);
      setSubject(response.conversation.topicMap ? String(response.conversation.topicMap) : '');
      setMessages(response.conversation.messages || []);
      setHistoryOpen(false);
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    }
  };

  const fresh = () => {
    setConvoId(null);
    setMessages([]);
    setQuestion('');
    setHistoryOpen(false);
  };

  const remove = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget._id;
    setDeleteTarget(null);
    try {
      await tutorApi.remove(id);
      if (id === convoId) fresh();
      await list.reload(true);
      toast.success('Conversation deleted');
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    }
  };

  const send = async (event) => {
    event.preventDefault();
    const text = question.trim();
    if (text.length < 2 || busy) return;
    setMessages((current) => [...current, { role: 'user', content: text }]);
    setQuestion('');
    setBusy(true);
    try {
      const response = await tutorApi.ask({
        question: text,
        conversationId: convoId || undefined,
        topicMapId: subject || null,
      });
      setConvoId(response.conversationId);
      setMessages((current) => [...current, {
        role: 'assistant',
        content: response.answer,
        insufficientContext: response.insufficientContext,
        sources: response.sources,
      }]);
      await list.reload(true);
    } catch (requestError) {
      setMessages((current) => current.slice(0, -1));
      setQuestion(text);
      toast.error(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const sidebar = (
    <aside className="flex min-h-0 flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-4">
        <div className="mb-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Study scope</p>
          <SubjectSelect allowAll label="Limit to subject" value={subject} onChange={setSubject} />
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-teal-50 px-3 py-2.5 text-xs font-medium text-teal-900" aria-live="polite">
          <span className="size-2 shrink-0 rounded-full bg-teal-600" aria-hidden="true" />
          {subject ? 'Answers limited to the selected subject' : 'All processed study materials'}
        </div>
        <button type="button" onClick={fresh} className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-3 text-sm font-semibold text-teal-800 transition hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
          <Plus size={16} aria-hidden="true" /> New conversation
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        {list.error ? (
          <div className="p-3">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-5 text-rose-800" role="alert">
              <p>{list.error}</p>
              <button type="button" onClick={() => list.reload()} className="mt-2 font-semibold underline">Try again</button>
            </div>
          </div>
        ) : list.loading && !list.data ? (
          <div className="space-y-2 p-4" role="status" aria-label="Loading conversations">
            {[0, 1, 2, 3].map((item) => <div key={item} className="h-10 animate-pulse rounded-xl bg-slate-100" />)}
          </div>
        ) : (
          <ConversationList conversations={conversations} activeId={convoId} onOpen={openConversation} onDelete={setDeleteTarget} onNew={fresh} />
        )}
      </div>
    </aside>
  );

  return (
    <div className="min-w-0 space-y-5 font-landing">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-3xl">
          <p className="mb-2 text-sm font-semibold text-teal-700">Grounded in your study resources</p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">AI Tutor</h1>
          <p className="mt-2 text-sm leading-6 text-[#64748B] sm:text-base">Ask questions about your uploaded materials and get answers with document citations.</p>
        </div>
        <button type="button" onClick={() => setHistoryOpen((open) => !open)} aria-expanded={historyOpen} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 lg:hidden">
          <MessageSquare size={16} aria-hidden="true" /> {historyOpen ? 'Hide history' : 'Conversation history'}
        </button>
      </header>

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(240px,0.82fr)_minmax(0,2fr)] xl:grid-cols-[300px_minmax(0,1fr)]">
        <div className={`${historyOpen ? 'block' : 'hidden'} h-[min(70vh,680px)] min-h-[420px] lg:block`}>
          {sidebar}
        </div>

        <section className="flex h-[min(76vh,760px)] min-h-[480px] min-w-0 flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm" aria-label="Tutor conversation">
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700"><Sparkles size={19} aria-hidden="true" /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{convoId ? conversations.find((conversation) => conversation._id === convoId)?.title || 'Study conversation' : 'New conversation'}</p>
                <p className="truncate text-xs text-slate-500">{subject ? 'Selected subject only' : 'All subjects'}</p>
              </div>
            </div>
            <button type="button" onClick={fresh} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700">
              <Plus size={15} aria-hidden="true" /> New
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto bg-slate-50/60 p-4 sm:p-6" aria-live="polite" aria-relevant="additions text">
            {!messages.length && (
              <div className="mx-auto flex min-h-full max-w-xl flex-col items-center justify-center py-8 text-center">
                <span className="grid size-14 place-items-center rounded-2xl bg-white text-teal-700 shadow-sm ring-1 ring-slate-200">
                  <Bot size={27} aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-xl font-semibold text-[#0F172A]">What would you like to understand?</h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
                  I’ll answer from your processed study materials and show the sources I used. If your materials don’t contain the answer, I’ll say so.
                </p>
                <div className="mt-6 grid w-full gap-2 sm:grid-cols-1">
                  {SUGGESTIONS.map((suggestion) => (
                    <button key={suggestion} type="button" onClick={() => setQuestion(suggestion)} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-medium text-slate-700 shadow-sm transition hover:border-teal-200 hover:bg-teal-50/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                      {suggestion}
                    </button>
                  ))}
                </div>
                <Link to="/documents/upload" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                  <FileText size={15} aria-hidden="true" /> Upload study materials
                </Link>
              </div>
            )}

            {messages.map((message, index) => {
              const isUser = message.role === 'user';
              return (
                <article key={`${index}-${message.role}`} className={`flex min-w-0 items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
                  {!isUser && <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-xl bg-teal-100 text-teal-800"><Bot size={16} aria-hidden="true" /></span>}
                  <div className={`min-w-0 max-w-[92%] rounded-2xl p-4 shadow-sm sm:max-w-[85%] ${isUser ? 'rounded-tr-md bg-[#0D9488] text-white' : message.insufficientContext ? 'rounded-tl-md border border-amber-200 bg-amber-50' : 'rounded-tl-md border border-slate-200 bg-white'}`}>
                    {message.insufficientContext && (
                      <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
                        <AlertCircle size={13} aria-hidden="true" /> Not found in your materials
                      </p>
                    )}
                    {isUser
                      ? <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.content}</p>
                      : <MarkdownMessage content={message.content} />}
                    {!isUser && <SourceList sources={message.sources} />}
                  </div>
                  {isUser && <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-xl bg-slate-200 text-slate-700"><UserRound size={16} aria-hidden="true" /></span>}
                </article>
              );
            })}
            {busy && (
              <div className="flex items-center gap-2.5" role="status" aria-live="polite">
                <span className="grid size-8 place-items-center rounded-xl bg-teal-100 text-teal-800"><Bot size={16} aria-hidden="true" /></span>
                <span className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
                  <Loader2 size={15} className="animate-spin text-teal-700" aria-hidden="true" /> Searching your materials…
                </span>
              </div>
            )}
            <div ref={end} />
          </div>

          <form onSubmit={send} className="border-t border-slate-100 bg-white p-3 sm:p-4" aria-busy={busy}>
            <div className="flex min-w-0 items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm transition focus-within:border-teal-400 focus-within:ring-4 focus-within:ring-teal-500/10">
              <label className="sr-only" htmlFor="tutor-question">Your question</label>
              <textarea
                id="tutor-question"
                rows={1}
                placeholder="Ask a question about your study materials…"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                maxLength={1000}
                disabled={busy}
                className="max-h-32 min-h-10 min-w-0 flex-1 resize-y border-0 bg-transparent px-2 py-2 text-sm leading-5 text-slate-800 outline-none placeholder:text-slate-400 focus:ring-0 disabled:opacity-60"
              />
              <button type="submit" aria-label="Send message" disabled={busy || question.trim().length < 2} className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#0D9488] text-white transition hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50">
                {busy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <Send size={17} aria-hidden="true" />}
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 px-1 text-[11px] text-slate-400">
              <span>Answers are grounded in the materials you select.</span>
              <span>{question.length}/1000</span>
            </div>
          </form>
        </section>
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setDeleteTarget(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="delete-conversation-title" className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h2 id="delete-conversation-title" className="text-xl font-semibold text-[#0F172A]">Delete conversation?</h2>
            <p className="mt-2 break-words text-sm leading-6 text-slate-600">“{deleteTarget.title || 'New conversation'}” will be permanently removed.</p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setDeleteTarget(null)} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700">Cancel</button>
              <button type="button" onClick={remove} className="min-h-11 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-700">Delete conversation</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
