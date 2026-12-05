import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { quizApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';
import { Badge, Button, Card, ErrorState, ProgressBar, Spinner } from '../components/ui';

export default function QuizTake() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => quizApi.get(id), [id]);
  const [answers, setAnswers] = useState({});
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);

  if (loading) return <Spinner label="Loading quiz…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (data.attemptId) return <Navigate to={`/quiz/results/${data.attemptId}`} replace />;

  const quiz = data.quiz;
  const qs = quiz.questions;
  const q = qs[i];
  const answered = (x) => (x.type === 'mcq' ? Number.isInteger(answers[x._id]?.selectedIndex) : Boolean(answers[x._id]?.text?.trim()));
  const doneCount = qs.filter(answered).length;
  const set = (patch) => setAnswers((a) => ({ ...a, [q._id]: { ...a[q._id], ...patch } }));

  const submit = async () => {
    const missing = qs.length - doneCount;
    if (missing && !window.confirm(`${missing} question${missing > 1 ? 's are' : ' is'} unanswered and will score 0. Submit anyway?`)) return;
    setBusy(true);
    try {
      const payload = qs.map((x) => ({ questionId: x._id, ...(x.type === 'mcq' ? { selectedIndex: answers[x._id]?.selectedIndex } : { text: answers[x._id]?.text || '' }) }));
      const r = await quizApi.submit(id, payload);
      navigate(`/quiz/results/${r.attempt._id}`, { replace: true });
    } catch (e) { toast.error(`${errorMessage(e)} Your answers are still here, so you can submit again.`); setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4"><h1 className="text-xl font-semibold">{quiz.title}</h1><p className="text-sm text-ink-500">{doneCount} of {qs.length} answered</p><div className="mt-2"><ProgressBar value={(doneCount / qs.length) * 100} label="Answered" /></div></div>
      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-2"><span className="text-sm text-ink-500">Question {i + 1} of {qs.length}</span><Badge tone="brand">{q.topic}</Badge><Badge>{q.type === 'mcq' ? 'Multiple choice' : `Short answer · ${q.marks} marks`}</Badge></div>
        <h2 className="mb-4 font-serif text-xl font-medium leading-snug">{q.question}</h2>
        {q.type === 'mcq' ? (
          <div className="space-y-2" role="radiogroup" aria-label="Options">{q.options.map((o, k) => (
            <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm ${answers[q._id]?.selectedIndex === k ? 'border-brand bg-brand-50' : 'border-ink-200 hover:bg-ink-50'}`}>
              <input type="radio" name={q._id} checked={answers[q._id]?.selectedIndex === k} onChange={() => set({ selectedIndex: k })} className="mt-0.5" />{o}
            </label>))}</div>
        ) : <textarea className="field min-h-[160px]" placeholder="Write your answer…" maxLength={5000} value={answers[q._id]?.text || ''} onChange={(e) => set({ text: e.target.value })} aria-label="Your answer" />}
      </Card>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" disabled={i === 0 || busy} onClick={() => setI(i - 1)}>Previous</Button>
        <div className="flex flex-wrap justify-center gap-1">{qs.map((x, k) => <button key={x._id} onClick={() => setI(k)} aria-label={`Question ${k + 1}${answered(x) ? ', answered' : ''}`} className={`h-7 w-7 rounded text-xs ${k === i ? 'bg-ink-900 text-white' : answered(x) ? 'bg-brand-100 text-brand-700' : 'bg-ink-100 text-ink-600'}`}>{k + 1}</button>)}</div>
        {i < qs.length - 1 ? <Button onClick={() => setI(i + 1)}>Next</Button> : <Button loading={busy} onClick={submit}>{busy ? 'Marking your answers…' : 'Submit quiz'}</Button>}
      </div>
      {i < qs.length - 1 && <div className="mt-4 text-right"><Button variant="ghost" loading={busy} onClick={submit}>Submit now</Button></div>}
    </div>
  );
}
