import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { quizApi, topicMapApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';
import SubjectSelect from '../components/SubjectSelect';
import { Button, Card, EmptyState, Field, PageHeader, Spinner } from '../components/ui';
import { fmtDate, pct } from '../utils/format';

export default function QuizConfig() {
  const toast = useToast();
  const navigate = useNavigate();
  const [subject, setSubject] = useState('');
  const [picked, setPicked] = useState(new Set());
  const [difficulty, setDifficulty] = useState('mixed');
  const [num, setNum] = useState(8);
  const [qtype, setQtype] = useState('mixed');
  const [busy, setBusy] = useState(false);
  const map = useAsync(async () => (subject ? (await topicMapApi.get(subject)).topicMap : null), [subject]);
  const history = useAsync(() => quizApi.list(), []);

  const leaves = (u) => (u.subtopics.length ? u.subtopics : [u.name]);
  const toggle = (name) => setPicked((s) => { const n = new Set(s); n.has(name) ? n.delete(name) : n.add(name); return n; });
  const toggleUnit = (u) => setPicked((s) => { const n = new Set(s); const all = leaves(u).every((l) => n.has(l)); leaves(u).forEach((l) => (all ? n.delete(l) : n.add(l))); return n; });
  const selectAll = () => setPicked(new Set(map.data.topics.flatMap(leaves)));
  const count = picked.size;

  const generate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await quizApi.generate({ topicMapId: subject, topics: [...picked], difficulty, numQuestions: Number(num), questionType: qtype });
      r.quiz.warnings?.forEach((w) => toast.info(w));
      navigate(`/quiz/${r.quiz._id}`);
    } catch (err) { toast.error(errorMessage(err)); setBusy(false); }
  };

  const quizzes = history.data?.quizzes || [];
  return (
    <>
      <PageHeader title="Diagnostic quiz" description="Pick topics and Intellina writes questions from your syllabus, study material and past papers." />
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={generate} className="space-y-5 lg:col-span-2">
          <Card className="space-y-4">
            <div className="max-w-sm"><SubjectSelect value={subject} onChange={(v) => { setSubject(v); setPicked(new Set()); }} /></div>
            {!subject ? <EmptyState title="No subjects yet" description="Upload a syllabus to create your first subject." action={<Link to="/documents/upload"><Button>Upload a syllabus</Button></Link>} />
              : map.loading || !map.data ? <Spinner /> : (
                <div>
                  <div className="mb-2 flex items-center justify-between"><h2 className="font-serif text-lg font-semibold">Topics ({count} selected)</h2>
                    <div className="flex gap-2 text-sm"><button type="button" className="text-brand underline" onClick={selectAll}>Select all</button><button type="button" className="text-ink-500 underline" onClick={() => setPicked(new Set())}>Clear</button></div></div>
                  <div className="max-h-96 space-y-3 overflow-y-auto rounded-md border border-ink-200 p-3">
                    {map.data.topics.map((u) => {
                      const ls = leaves(u); const all = ls.every((l) => picked.has(l)); const some = ls.some((l) => picked.has(l));
                      return (
                        <div key={u.name}>
                          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={all} ref={(el) => el && (el.indeterminate = some && !all)} onChange={() => toggleUnit(u)} />{u.name}</label>
                          {u.subtopics.length > 0 && <div className="ml-6 mt-1 grid gap-1 sm:grid-cols-2">{u.subtopics.map((s) => <label key={s} className="flex items-center gap-2 text-sm text-ink-700"><input type="checkbox" checked={picked.has(s)} onChange={() => toggle(s)} />{s}</label>)}</div>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
          </Card>
          <Card className="grid gap-4 sm:grid-cols-3">
            <Field label="Difficulty"><select className="field" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>{['mixed', 'easy', 'medium', 'hard'].map((d) => <option key={d}>{d}</option>)}</select></Field>
            <Field label="Question types"><select className="field" value={qtype} onChange={(e) => setQtype(e.target.value)}><option value="mixed">Multiple choice + short answer</option><option value="mcq">Multiple choice only</option><option value="short">Short answer only</option></select></Field>
            <Field label="Number of questions" hint="1 to 20"><input className="field" type="number" min={1} max={20} value={num} onChange={(e) => setNum(e.target.value)} /></Field>
          </Card>
          <Button type="submit" loading={busy} disabled={!count || num < 1 || num > 20}>{busy ? 'Writing your quiz…' : 'Generate quiz'}</Button>
        </form>
        <Card className="h-fit">
          <h2 className="mb-3 font-serif text-lg font-semibold">Quiz history</h2>
          {history.loading ? <Spinner /> : !quizzes.length ? <p className="text-sm text-ink-500">Quizzes you take will appear here.</p> : (
            <ul className="divide-y divide-ink-100 text-sm">{quizzes.slice(0, 12).map((q) => (
              <li key={q._id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0"><p className="truncate font-medium">{q.subject}</p><p className="text-xs text-ink-500">{fmtDate(q.createdAt)} · {q.questionCount} questions · {q.difficulty}</p></div>
                {q.attemptId ? <Link className="shrink-0 text-brand underline" to={`/quiz/results/${q.attemptId}`}>{pct(q.percentage)}</Link> : <Link className="shrink-0 text-brand underline" to={`/quiz/${q._id}`}>Continue</Link>}
              </li>))}</ul>
          )}
        </Card>
      </div>
    </>
  );
}
