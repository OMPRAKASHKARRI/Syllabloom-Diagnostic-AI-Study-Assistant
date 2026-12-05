import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, XCircle, MinusCircle } from 'lucide-react';
import { quizApi } from '../api';
import useAsync from '../hooks/useAsync';
import { Badge, Button, Card, ErrorState, MasteryBar, PageHeader, ProgressBar, Spinner } from '../components/ui';
import { LEVEL_COLOR, fmtDateTime, pct } from '../utils/format';
import { classify } from '../utils/level';

export default function QuizResults() {
  const { attemptId } = useParams();
  const { data, loading, error, reload } = useAsync(() => quizApi.attempt(attemptId), [attemptId]);
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const a = data.attempt;
  const levels = { weak: 0, medium: 0, strong: 0 };
  a.topicPerformance.forEach((t) => { levels[classify(t.percentage)] += 1; });

  return (
    <>
      <PageHeader title="Quiz results" description={`${a.subject} · ${fmtDateTime(a.createdAt)}`} actions={<>{data.gapReportId && <Link to={`/gap-report/${data.gapReportId}`}><Button>See gap report</Button></Link>}<Link to="/quiz"><Button variant="secondary">New quiz</Button></Link></>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card><p className="text-sm text-ink-500">Score</p><p className="font-serif text-4xl font-semibold">{a.totalScore}<span className="text-xl text-ink-400"> / {a.maxScore}</span></p><p className="mb-3 text-lg font-medium" style={{ color: LEVEL_COLOR[classify(a.percentage)] }}>{pct(a.percentage)}</p><MasteryBar {...levels} /></Card>
        <Card className="lg:col-span-2">
          <h2 className="mb-3 font-serif text-lg font-semibold">By topic</h2>
          <ul className="space-y-3">{a.topicPerformance.map((t) => <li key={t.unit + t.topic}><div className="mb-1 flex justify-between text-sm"><span>{t.topic}</span><span className="text-ink-600">{t.score}/{t.maxMarks} · {pct(t.percentage)}</span></div><ProgressBar value={t.percentage} color={LEVEL_COLOR[classify(t.percentage)]} label={t.topic} /></li>)}</ul>
        </Card>
      </div>
      <h2 className="mb-3 mt-8 font-serif text-xl font-semibold">Question review</h2>
      <div className="space-y-4">
        {a.results.map((r, i) => {
          const full = r.score >= r.maxMarks; const none = r.score === 0;
          const Icon = full ? CheckCircle2 : none ? XCircle : MinusCircle;
          return (
            <Card key={i}>
              <div className="mb-2 flex flex-wrap items-center gap-2"><Icon size={18} className={full ? 'text-strong' : none ? 'text-weak' : 'text-medium'} aria-hidden /><b className="text-sm">Question {i + 1}</b><Badge tone="brand">{r.topic}</Badge><span className="ml-auto text-sm font-medium">{r.score}/{r.maxMarks}</span></div>
              <p className="mb-3 font-medium">{r.question}</p>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div><dt className="text-ink-500">Your answer</dt><dd className="whitespace-pre-wrap">{r.userAnswer || <i>No answer</i>}</dd></div>
                <div><dt className="text-ink-500">{r.type === 'mcq' ? 'Correct answer' : 'Model answer'}</dt><dd className="whitespace-pre-wrap">{r.correctAnswer}</dd></div>
              </dl>
              <p className="mt-3 text-sm"><b>Feedback:</b> {r.feedback}</p>
              {r.explanation && <p className="mt-1 text-sm text-ink-600"><b>Explanation:</b> {r.explanation}</p>}
              {r.strengths?.length > 0 && <p className="mt-1 text-sm text-strong-700"><b>Strengths:</b> {r.strengths.join('; ')}</p>}
              {r.missingConcepts?.length > 0 && <p className="mt-1 text-sm text-weak-700"><b>Missing concepts:</b> {r.missingConcepts.join('; ')}</p>}
              {r.suggestedImprovements?.length > 0 && <p className="mt-1 text-sm text-ink-700"><b>To improve:</b> {r.suggestedImprovements.join('; ')}</p>}
            </Card>
          );
        })}
      </div>
    </>
  );
}
