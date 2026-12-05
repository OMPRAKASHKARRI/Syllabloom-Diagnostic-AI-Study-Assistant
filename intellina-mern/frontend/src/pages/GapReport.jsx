import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { gapApi } from '../api';
import useAsync from '../hooks/useAsync';
import SubjectSelect from '../components/SubjectSelect';
import { Badge, Button, Card, EmptyState, ErrorState, MasteryBar, PageHeader, Spinner } from '../components/ui';
import { TopicBars } from './Dashboard';
import { fmtDateTime, pct } from '../utils/format';

function Columns({ topics }) {
  const by = (c) => topics.filter((t) => t.classification === c);
  const cols = [['weak', 'Weak', 'below 50%'], ['medium', 'Medium', '50–79%'], ['strong', 'Strong', '80% and above']];
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {cols.map(([k, label, range]) => (
        <Card key={k}>
          <h3 className="font-serif text-lg font-semibold">{label} <span className="text-xs font-normal text-ink-500">{range}</span></h3>
          {by(k).length ? <ul className="mt-2 space-y-2 text-sm">{by(k).map((t) => <li key={t.unit + t.topic}><div className="flex justify-between gap-2"><span>{t.topic}</span><b>{pct(t.percentage)}</b></div>{t.missingConcepts?.length > 0 && <p className="text-xs text-ink-500">Missed: {t.missingConcepts.slice(0, 3).join(', ')}</p>}</li>)}</ul> : <p className="mt-2 text-sm text-ink-500">None</p>}
        </Card>
      ))}
    </div>
  );
}

function Single({ id }) {
  const { data, loading, error, reload } = useAsync(() => gapApi.get(id), [id]);
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const r = data.report;
  const c = (k) => r.topics.filter((t) => t.classification === k).length;
  return (
    <>
      <PageHeader title="Gap report" description={`${r.subject} · ${fmtDateTime(r.createdAt)} · overall ${pct(r.overallPercentage)}`} actions={<><Link to="/revision"><Button>Plan revision</Button></Link><Link to="/gap-report"><Button variant="secondary">All reports</Button></Link></>} />
      <Card className="mb-6"><MasteryBar weak={c('weak')} medium={c('medium')} strong={c('strong')} /><div className="mt-4"><TopicBars topics={r.topics} /></div></Card>
      <Columns topics={r.topics} />
      <Card className="mt-6">
        <div className="mb-2 flex items-center gap-2"><h2 className="font-serif text-lg font-semibold">Recommended improvements</h2><Badge>{r.recommendationSource === 'ai' ? 'AI-written' : 'Rule-based (AI unavailable)'}</Badge></div>
        <ul className="list-disc space-y-1 pl-5 text-sm">{r.recommendations.map((x, i) => <li key={i}>{x}</li>)}</ul>
      </Card>
    </>
  );
}

export default function GapReport() {
  const { id } = useParams();
  const [subject, setSubject] = useState('');
  const cum = useAsync(() => gapApi.cumulative(subject), [subject]);
  const list = useAsync(() => gapApi.list(), []);
  if (id) return <Single id={id} />;
  const topics = cum.data?.topics || [];
  const c = (k) => topics.filter((t) => t.classification === k).length;
  const reports = list.data?.reports || [];
  return (
    <>
      <PageHeader title="Learning gap report" description="Where you stand across all quizzes you’ve taken. Weak is below 50%, strong is 80% and above." />
      <div className="mb-5 max-w-sm"><SubjectSelect allowAll value={subject} onChange={setSubject} /></div>
      {cum.loading ? <Spinner /> : cum.error ? <ErrorState message={cum.error} onRetry={cum.reload} /> : !topics.length ? (
        <EmptyState title="No quiz results yet" description="Take a quiz and your strong and weak topics will show up here." action={<Link to="/quiz"><Button>Take a quiz</Button></Link>} />
      ) : (
        <div className="space-y-6">
          <Card><div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-serif text-lg font-semibold">Overall performance</h2><p className="text-sm text-ink-600">{pct(cum.data.overallPercentage)} across {cum.data.attemptCount} quiz{cum.data.attemptCount > 1 ? 'zes' : ''}</p></div><MasteryBar weak={c('weak')} medium={c('medium')} strong={c('strong')} /><div className="mt-4"><TopicBars topics={topics} /></div></Card>
          <Columns topics={topics} />
        </div>
      )}
      <Card className="mt-6">
        <h2 className="mb-3 font-serif text-lg font-semibold">Reports per quiz</h2>
        {!reports.length ? <p className="text-sm text-ink-500">Each submitted quiz gets its own report, with recommendations.</p> : (
          <ul className="divide-y divide-ink-100 text-sm">{reports.map((r) => <li key={r._id} className="flex items-center justify-between py-2"><span>{r.subject} · {fmtDateTime(r.createdAt)}</span><span className="flex items-center gap-4"><b>{pct(r.overallPercentage)}</b><Link className="text-brand underline" to={`/gap-report/${r._id}`}>Open</Link></span></li>)}</ul>
        )}
      </Card>
    </>
  );
}
