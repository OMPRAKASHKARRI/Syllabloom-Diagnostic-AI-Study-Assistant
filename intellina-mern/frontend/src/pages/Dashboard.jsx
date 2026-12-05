import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { analyticsApi } from '../api';
import useAsync from '../hooks/useAsync';
import { useAuth } from '../context/AuthContext';
import { Button, Card, EmptyState, ErrorState, MasteryBar, PageHeader, ProgressBar, Spinner, Badge } from '../components/ui';
import { LEVEL_COLOR, fmtDate, pct } from '../utils/format';

const Stat = ({ label, value, hint }) => (
  <div className="card p-4"><p className="text-sm text-ink-500">{label}</p><p className="mt-1 font-serif text-3xl font-semibold">{value}</p>{hint && <p className="text-xs text-ink-400">{hint}</p>}</div>
);

export function TopicBars({ topics, height = 28 }) {
  const rows = topics.slice(0, 15).map((t) => ({ name: t.topic.length > 28 ? `${t.topic.slice(0, 27)}…` : t.topic, percentage: t.percentage, level: t.classification }));
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, rows.length * height + 30)}>
      <BarChart data={rows} layout="vertical" margin={{ left: 10, right: 20 }}>
        <CartesianGrid horizontal={false} stroke="#E8EDF1" />
        <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
        <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 12 }} />
        <Tooltip formatter={(v) => [`${v}%`, 'Score']} />
        <Bar dataKey="percentage" radius={[0, 3, 3, 0]}>{rows.map((r, i) => <Cell key={i} fill={LEVEL_COLOR[r.level]} />)}</Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data: d, loading, error, reload } = useAsync(() => analyticsApi.dashboard(), []);
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const empty = !d.totals.documents;
  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(' ')[0]}`} description="Your study picture, built only from the documents and quizzes you’ve added." actions={<Link to="/quiz"><Button>Take a quiz</Button></Link>} />
      {empty && <div className="mb-6"><EmptyState title="Start with your syllabus" description="Upload a syllabus and Intellina builds the topic map everything else hangs on." action={<Link to="/documents/upload"><Button>Upload documents</Button></Link>} /></div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Documents" value={d.totals.documents} hint={`${d.totals.syllabi} syllabus · ${d.totals.pastPapers} papers`} />
        <Stat label="Study materials" value={d.totals.studyMaterials} />
        <Stat label="Quizzes attempted" value={d.totals.quizzesAttempted} />
        <Stat label="Average score" value={pct(d.averageScore)} />
        <Stat label="Learning progress" value={pct(d.overallProgress)} hint={d.topicCoverage !== null ? `${pct(d.topicCoverage)} of topics tested` : undefined} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-lg font-semibold">Topic mastery</h2>
          {d.topicPerformance.length ? (<><MasteryBar weak={d.topicPerformance.filter((t) => t.classification === 'weak').length} medium={d.mediumTopics.length} strong={d.topicPerformance.filter((t) => t.classification === 'strong').length} /><div className="mt-4"><TopicBars topics={d.topicPerformance} /></div></>) : <p className="text-sm text-ink-500">Take a quiz to see which topics are strong and which are weak.</p>}
        </Card>
        <div className="space-y-6">
          <Card>
            <h2 className="mb-2 text-lg font-semibold">Weakest topics</h2>
            {d.weakTopics.length ? <ul className="space-y-2 text-sm">{d.weakTopics.slice(0, 5).map((t) => <li key={t.unit + t.topic} className="flex justify-between gap-2"><span>{t.topic}</span><b className="text-weak">{pct(t.percentage)}</b></li>)}</ul> : <p className="text-sm text-ink-500">None yet.</p>}
            <h2 className="mb-2 mt-5 text-lg font-semibold">Strongest topics</h2>
            {d.strongTopics.length ? <ul className="space-y-2 text-sm">{d.strongTopics.slice(0, 5).map((t) => <li key={t.unit + t.topic} className="flex justify-between gap-2"><span>{t.topic}</span><b className="text-strong">{pct(t.percentage)}</b></li>)}</ul> : <p className="text-sm text-ink-500">None yet.</p>}
          </Card>
          <Card>
            <h2 className="mb-2 text-lg font-semibold">Revision progress</h2>
            {d.revision ? (<><p className="mb-2 text-sm text-ink-600">{d.revision.title}</p><ProgressBar value={d.revision.percentage} label="Revision progress" /><p className="mt-1 text-xs text-ink-500">{d.revision.completed} of {d.revision.total} tasks done</p></>) : <p className="text-sm text-ink-500">No plan yet. <Link className="text-brand underline" to="/revision">Create one</Link>.</p>}
          </Card>
        </div>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Score trend</h2>
          {d.scoreTrend.length > 1 ? (
            <ResponsiveContainer width="100%" height={220}><LineChart data={d.scoreTrend.map((s) => ({ ...s, date: fmtDate(s.date) }))}><CartesianGrid stroke="#E8EDF1" /><XAxis dataKey="date" tick={{ fontSize: 11 }} /><YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} /><Tooltip /><Line type="monotone" dataKey="percentage" stroke="#0B6E6E" strokeWidth={2} dot /></LineChart></ResponsiveContainer>
          ) : <p className="text-sm text-ink-500">Complete two quizzes to see a trend.</p>}
        </Card>
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Past-paper weightage by unit</h2>
          {d.weightage.length ? d.weightage.map((w, i) => (
            <div key={i} className="mb-3">
              <p className="mb-1 text-sm font-medium">{w.subject} {w.basis === 'frequency' && <Badge tone="medium">estimate</Badge>}</p>
              <ResponsiveContainer width="100%" height={Math.max(120, w.topics.length * 30)}><BarChart data={w.topics.map((t) => ({ name: t.topic.slice(0, 26), weightage: t.weightage }))} layout="vertical" margin={{ left: 10 }}><XAxis type="number" unit="%" tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="weightage" fill="#0B6E6E" radius={[0, 3, 3, 0]} /></BarChart></ResponsiveContainer>
            </div>
          )) : <p className="text-sm text-ink-500">Run a past-paper analysis to see which units carry the marks.</p>}
        </Card>
      </div>
      <Card className="mt-6">
        <h2 className="mb-3 text-lg font-semibold">Recent quiz attempts</h2>
        {d.recentAttempts.length ? (
          <table className="w-full text-sm"><tbody>{d.recentAttempts.map((a) => (
            <tr key={a._id} className="border-t border-ink-100"><td className="py-2">{a.subject}</td><td className="text-ink-500">{fmtDate(a.createdAt)}</td><td className="font-medium">{a.totalScore}/{a.maxScore} ({pct(a.percentage)})</td><td className="text-right"><Link className="text-brand underline" to={`/quiz/results/${a._id}`}>Review</Link></td></tr>
          ))}</tbody></table>
        ) : <p className="text-sm text-ink-500">No attempts yet.</p>}
      </Card>
    </>
  );
}
