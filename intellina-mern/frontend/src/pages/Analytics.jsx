import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { analyticsApi, quizApi } from '../api';
import useAsync from '../hooks/useAsync';
import SubjectSelect from '../components/SubjectSelect';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui';
import { TopicBars } from './Dashboard';
import { fmtDate, pct } from '../utils/format';
import { classify } from '../utils/level';

export default function Analytics() {
  const [subject, setSubject] = useState('');
  const perf = useAsync(() => analyticsApi.topicPerformance(subject), [subject]);
  const wt = useAsync(() => analyticsApi.weightage(subject), [subject]);
  const att = useAsync(() => quizApi.attempts(), []);
  if (perf.loading || wt.loading || att.loading) return <Spinner />;
  const err = perf.error || wt.error || att.error;
  if (err) return <ErrorState message={err} onRetry={() => { perf.reload(); wt.reload(); att.reload(); }} />;

  const topics = perf.data.topics;
  const attempts = att.data.attempts || [];
  const trend = [...attempts].reverse().map((a) => ({ date: fmtDate(a.createdAt), score: a.percentage }));
  // performance vs weightage: do heavy topics line up with strong scores?
  const analysis = wt.data.analyses[0];
  const combined = analysis ? analysis.topicStats.slice(0, 12).map((s) => {
    const p = topics.find((t) => t.topic === s.topic && t.unit === s.unit);
    return { name: s.topic.slice(0, 22), weightage: s.weightage, score: p ? p.percentage : null };
  }) : [];

  return (
    <>
      <PageHeader title="Analytics" description="Every figure here is calculated from your stored quiz attempts and past-paper analyses." />
      <div className="mb-5 max-w-sm"><SubjectSelect allowAll value={subject} onChange={setSubject} /></div>
      {!topics.length && !analysis ? <EmptyState title="Nothing to analyse yet" description="Take a quiz or analyse a past paper to see charts here." action={<Link to="/quiz"><Button>Take a quiz</Button></Link>} /> : (
        <div className="space-y-6">
          <Card><h2 className="mb-3 font-serif text-lg font-semibold">Topic-wise performance</h2>{topics.length ? <TopicBars topics={topics} /> : <p className="text-sm text-ink-500">No quiz data for this subject.</p>}</Card>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card><h2 className="mb-3 font-serif text-lg font-semibold">Score over time</h2>{trend.length > 1 ? <ResponsiveContainer width="100%" height={240}><LineChart data={trend}><CartesianGrid stroke="#E8EDF1" /><XAxis dataKey="date" tick={{ fontSize: 11 }} /><YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} /><Tooltip /><Line dataKey="score" stroke="#0B6E6E" strokeWidth={2} /></LineChart></ResponsiveContainer> : <p className="text-sm text-ink-500">Needs at least two quiz attempts.</p>}</Card>
            <Card>
              <div className="mb-3 flex items-center gap-2"><h2 className="font-serif text-lg font-semibold">Weightage vs. your score</h2>{analysis?.basis === 'frequency' && <Badge tone="medium">estimate</Badge>}</div>
              {combined.length ? <ResponsiveContainer width="100%" height={240}><BarChart data={combined}><CartesianGrid stroke="#E8EDF1" /><XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-25} textAnchor="end" height={60} /><YAxis unit="%" tick={{ fontSize: 11 }} /><Tooltip /><Legend /><Bar dataKey="weightage" name="Past-paper weightage" fill="#0B6E6E" /><Bar dataKey="score" name="Your score" fill="#B9791A" /></BarChart></ResponsiveContainer> : <p className="text-sm text-ink-500">Run a past-paper analysis to compare.</p>}
            </Card>
          </div>
          <Card className="overflow-x-auto">
            <h2 className="mb-3 font-serif text-lg font-semibold">All attempts</h2>
            {!attempts.length ? <p className="text-sm text-ink-500">No attempts yet.</p> : <table className="w-full min-w-[480px] text-sm"><tbody>{attempts.map((a) => <tr key={a._id} className="border-t border-ink-100"><td className="py-2">{a.subject}</td><td className="text-ink-500">{fmtDate(a.createdAt)}</td><td>{a.totalScore}/{a.maxScore}</td><td><Badge tone={classify(a.percentage)}>{pct(a.percentage)}</Badge></td><td className="text-right"><Link className="text-brand underline" to={`/quiz/results/${a._id}`}>Review</Link></td></tr>)}</tbody></table>}
          </Card>
        </div>
      )}
    </>
  );
}
