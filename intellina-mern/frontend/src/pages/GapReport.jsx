import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Lightbulb,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { gapApi, topicMapApi } from '../api';
import useAsync from '../hooks/useAsync';
import SubjectSelect from '../components/SubjectSelect';
import { fmtDateTime, pct } from '../utils/format';

const PANEL = 'rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6';
const LEVELS = {
  weak: { label: 'Needs practice', color: '#EF4444', tone: 'bg-rose-50 text-rose-700', border: 'border-rose-200' },
  medium: { label: 'Developing', color: '#F59E0B', tone: 'bg-amber-50 text-amber-800', border: 'border-amber-200' },
  strong: { label: 'Strong', color: '#22C55E', tone: 'bg-emerald-50 text-emerald-700', border: 'border-emerald-200' },
};

function Skeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading learning report" aria-busy="true">
      <span className="sr-only">Loading learning report…</span>
      <div className="h-16 animate-pulse rounded-3xl bg-slate-200/70" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />)}</div>
      <div className="grid gap-5 lg:grid-cols-2"><div className="h-80 animate-pulse rounded-3xl bg-slate-200/70" /><div className="h-80 animate-pulse rounded-3xl bg-slate-200/70" /></div>
    </div>
  );
}

function ErrorPanel({ message, onRetry }) {
  return (
    <section className={`${PANEL} border-rose-200`} role="alert">
      <div className="flex items-start gap-3">
        <AlertCircle size={19} className="mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-[#0F172A]">Learning data couldn’t load</h2>
          <p className="mt-1 break-words text-sm leading-6 text-slate-600">{message}</p>
          <button type="button" onClick={() => onRetry()} className="mt-3 min-h-9 rounded-xl bg-[#0D9488] px-3 text-sm font-semibold text-white hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700">Try again</button>
        </div>
      </div>
    </section>
  );
}

function SummaryCard({ label, value, hint, icon: Icon, tone }) {
  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}><Icon size={18} aria-hidden="true" /></span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-[#0F172A]">{value}</p>
      {hint && <p className="mt-1 text-xs leading-5 text-slate-500">{hint}</p>}
    </article>
  );
}

function PerformanceChart({ topics }) {
  if (!topics.length) return <p className="text-sm text-slate-500">No assessed topic scores to chart.</p>;
  const rows = [...topics]
    .sort((a, b) => a.percentage - b.percentage)
    .map((topic) => ({
      ...topic,
      shortName: topic.topic.length > 24 ? `${topic.topic.slice(0, 23)}…` : topic.topic,
    }));
  return (
    <ResponsiveContainer width="100%" height={Math.max(200, rows.length * 36)}>
      <BarChart data={rows} layout="vertical" margin={{ left: 5, right: 18, top: 4, bottom: 4 }}>
        <CartesianGrid horizontal={false} stroke="#E2E8F0" />
        <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="shortName" width={130} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
        <Tooltip
          formatter={(value) => [`${value}%`, 'Quiz score']}
          labelFormatter={(label, payload) => payload?.[0]?.payload?.topic || label}
          contentStyle={{ border: '1px solid #E2E8F0', borderRadius: '12px', boxShadow: '0 12px 30px rgba(15, 23, 42, 0.1)', fontSize: '12px' }}
        />
        <Bar dataKey="percentage" radius={[0, 6, 6, 0]} maxBarSize={20}>
          {rows.map((topic, index) => <Cell key={`${topic.unit}-${topic.topic}-${index}`} fill={LEVELS[topic.classification]?.color || '#64748B'} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function TopicCard({ topic }) {
  const level = LEVELS[topic.classification] || LEVELS.medium;
  return (
    <article className={`min-w-0 rounded-2xl border bg-white p-4 ${level.border}`}>
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-sm font-semibold leading-5 text-slate-900">{topic.topic}</h3>
          <p className="mt-1 break-words text-xs leading-5 text-slate-500">{topic.unit}</p>
        </div>
        <span className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${level.tone}`}>{pct(topic.percentage)}</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.max(0, Math.min(100, topic.percentage))} aria-valuemin={0} aria-valuemax={100} aria-label={`${topic.topic} quiz score`}>
        <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, topic.percentage))}%`, backgroundColor: level.color }} />
      </div>
      <p className="mt-2 text-xs text-slate-500">{topic.score}/{topic.maxMarks} marks · {topic.attempts || 1} assessed {topic.attempts === 1 ? 'time' : 'times'}</p>
      {topic.missingConcepts?.length > 0 && <p className="mt-2 break-words text-xs leading-5 text-rose-800"><span className="font-semibold">Review:</span> {topic.missingConcepts.join(', ')}</p>}
    </article>
  );
}

function TopicGroups({ topics }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {Object.entries(LEVELS).map(([key, config]) => {
        const items = topics.filter((topic) => topic.classification === key);
        const Icon = key === 'strong' ? CheckCircle2 : key === 'medium' ? TrendingUp : Target;
        return (
          <section key={key} className={`${PANEL} min-w-0`}>
            <div className="mb-4 flex items-center gap-3">
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${config.tone}`}><Icon size={18} aria-hidden="true" /></span>
              <div>
                <h2 className="font-semibold text-[#0F172A]">{config.label}</h2>
                <p className="text-xs text-slate-500">{key === 'weak' ? 'Below 50%' : key === 'medium' ? '50–79%' : '80% and above'} · {items.length}</p>
              </div>
            </div>
            {items.length ? (
              <ul className="space-y-2">{items.map((topic) => <li key={`${topic.unit}-${topic.topic}`}><TopicCard topic={topic} /></li>)}</ul>
            ) : <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">No topics in this group yet.</p>}
          </section>
        );
      })}
    </div>
  );
}

function SingleReport({ id }) {
  const { data, loading, error, reload } = useAsync(() => gapApi.get(id), [id]);
  if (loading) return <Skeleton />;
  if (error) return <ErrorPanel message={error} onRetry={reload} />;
  const report = data.report;
  const topics = report.topics || [];
  const counts = Object.fromEntries(Object.keys(LEVELS).map((key) => [key, topics.filter((topic) => topic.classification === key).length]));

  return (
    <div className="min-w-0 space-y-6 font-landing">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link to="/gap-report" className="inline-flex min-h-8 items-center gap-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700">← All reports</Link>
          <p className="mt-2 text-sm font-semibold text-teal-700">Quiz performance report</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#0F172A]">Learning gap report</h1>
          <p className="mt-2 text-sm text-slate-500">{report.subject} · {fmtDateTime(report.createdAt)}</p>
        </div>
        <Link to="/revision" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700">Plan revision <ArrowRight size={15} aria-hidden="true" /></Link>
      </header>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Report summary">
        <SummaryCard label="Overall quiz score" value={pct(report.overallPercentage)} hint="This quiz attempt" icon={TrendingUp} tone="bg-teal-50 text-teal-700" />
        <SummaryCard label="Topics assessed" value={topics.length} hint="Scored in this quiz" icon={BookOpen} tone="bg-cyan-50 text-cyan-700" />
        <SummaryCard label="Needs practice" value={counts.weak} hint="Below 50%" icon={Target} tone="bg-rose-50 text-rose-700" />
        <SummaryCard label="Strong" value={counts.strong} hint="80% and above" icon={CheckCircle2} tone="bg-emerald-50 text-emerald-700" />
      </section>

      <section className={PANEL}>
        <h2 className="mb-3 text-lg font-semibold text-[#0F172A]">Topic scores</h2>
        <PerformanceChart topics={topics} />
      </section>
      <TopicGroups topics={topics} />

      <section className={PANEL}>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-800"><Lightbulb size={19} aria-hidden="true" /></span>
          <div>
            <h2 className="font-semibold text-[#0F172A]">Recommended improvements</h2>
            <p className="mt-0.5 text-xs text-slate-500">Source: {report.recommendationSource === 'ai' ? 'AI-written' : 'Rule-based (AI unavailable)'}</p>
          </div>
        </div>
        {report.recommendations?.length ? (
          <ul className="space-y-2">{report.recommendations.map((recommendation, index) => <li key={`${index}-${recommendation}`} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 text-sm leading-6 text-slate-700"><span className="grid size-6 shrink-0 place-items-center rounded-lg bg-white text-teal-700 shadow-sm">{index + 1}</span><span className="min-w-0 break-words">{recommendation}</span></li>)}</ul>
        ) : <p className="text-sm text-slate-500">No recommendations were recorded for this report.</p>}
      </section>
    </div>
  );
}

export default function GapReport() {
  const { id } = useParams();
  const [subject, setSubject] = useState('');
  const cumulative = useAsync(async () => ({ subjectId: subject, ...(await gapApi.cumulative(subject)) }), [subject]);
  const mapsState = useAsync(async () => {
    const response = await topicMapApi.list();
    if (!Array.isArray(response?.topicMaps)) throw new Error('The server returned an invalid topic map list.');
    return response.topicMaps;
  }, []);
  const reportsState = useAsync(() => gapApi.list(), []);
  if (id) return <SingleReport id={id} />;

  const current = cumulative.data?.subjectId === subject ? cumulative.data : null;
  const topics = current?.topics || [];
  const reports = reportsState.data?.reports || [];
  const maps = mapsState.data || [];
  const selectedMaps = subject ? maps.filter((map) => String(map._id) === String(subject)) : maps;
  const assessedKeys = new Set(topics.map((topic) => `${topic.unit}||${topic.topic}`));
  const syllabusTopics = selectedMaps.flatMap((map) => (map.topics || []).flatMap((unit) => {
    const leaves = Array.isArray(unit.subtopics) && unit.subtopics.length ? unit.subtopics : [unit.name];
    return leaves.map((topic) => ({ topic, unit: unit.name, subject: map.subject, mapId: map._id }));
  }));
  const unassessedTopics = syllabusTopics.filter((topic) => !assessedKeys.has(`${topic.unit}||${topic.topic}`));
  const counts = Object.fromEntries(Object.keys(LEVELS).map((key) => [key, topics.filter((topic) => topic.classification === key).length]));
  const chartTopics = topics;

  if (cumulative.loading || mapsState.loading && !mapsState.data) return <Skeleton />;

  return (
    <div className="min-w-0 space-y-6 font-landing">
      <header className="max-w-3xl">
        <p className="mb-2 text-sm font-semibold text-teal-700">Understand where to focus</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">Learning gap report</h1>
        <p className="mt-2 text-sm leading-6 text-[#64748B] sm:text-base">Review your quiz scores by topic and find practical next steps. Unassessed syllabus topics are shown separately from topics that scored 0%.</p>
      </header>

      {cumulative.error && <ErrorPanel message={cumulative.error} onRetry={cumulative.reload} />}
      {mapsState.error && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">Syllabus topics couldn’t be loaded, so unassessed topic counts are unavailable: {mapsState.error}</div>}

      <section className={`${PANEL} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`} aria-label="Filter performance by subject">
        <div>
          <h2 className="font-semibold text-[#0F172A]">Performance scope</h2>
          <p className="mt-1 text-sm text-slate-500">View cumulative quiz results across all subjects or one subject.</p>
        </div>
        <div className="[&_select]:!min-h-11 [&_select]:!rounded-xl [&_select]:!border-slate-200 [&_select]:!px-4 [&_select]:!text-sm [&_select]:!text-slate-700 sm:w-full sm:max-w-sm">
          <SubjectSelect allowAll value={subject} onChange={setSubject} label="Subject" />
        </div>
      </section>

      {!current ? null : !topics.length ? (
        <section className={`${PANEL} flex flex-col items-center border-dashed py-10 text-center`}>
          <span className="grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal-700"><ClipboardCheck size={25} aria-hidden="true" /></span>
          <h2 className="mt-4 text-lg font-semibold text-[#0F172A]">No quiz results yet</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Take a diagnostic quiz to see topic scores and recommendations. Your syllabus topics remain unassessed until they appear in quiz results.</p>
          {unassessedTopics.length > 0 && <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">{unassessedTopics.length} syllabus topics are not assessed yet.</p>}
          <Link to="/quiz" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700">Take a quiz <ArrowRight size={15} aria-hidden="true" /></Link>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 xl:grid-cols-5" aria-label="Cumulative performance summary">
            <SummaryCard label="Quiz attempts" value={current.attemptCount} hint="In selected scope" icon={ClipboardCheck} tone="bg-violet-50 text-violet-700" />
            <SummaryCard label="Learning progress" value={pct(current.overallPercentage)} hint="Cumulative quiz score" icon={TrendingUp} tone="bg-teal-50 text-teal-700" />
            <SummaryCard label="Topics assessed" value={topics.length} hint="Topics with quiz scores" icon={BookOpen} tone="bg-cyan-50 text-cyan-700" />
            <SummaryCard label="Needs practice" value={counts.weak} hint="Below 50%" icon={Target} tone="bg-rose-50 text-rose-700" />
            <SummaryCard label="Not assessed" value={mapsState.error ? '—' : unassessedTopics.length} hint="Syllabus topics without quiz scores" icon={AlertCircle} tone="bg-slate-100 text-slate-600" />
          </section>

          <section className={`${PANEL} grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(260px,0.7fr)]`}>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-[#0F172A]">Topic performance</h2>
              <p className="mt-1 text-sm text-slate-500">Cumulative quiz scores for assessed topics. A 0% result is an actual score, not missing data.</p>
              <div className="mt-4"><PerformanceChart topics={chartTopics} /></div>
            </div>
            <div className="space-y-3">
              <h2 className="text-lg font-semibold text-[#0F172A]">Mastery distribution</h2>
              {Object.entries(LEVELS).map(([key, config]) => (
                <div key={key} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3">
                  <div className="flex items-center gap-2.5"><span className="size-2.5 rounded-full" style={{ backgroundColor: config.color }} /><span className="text-sm font-medium text-slate-600">{config.label}</span></div>
                  <span className={`rounded-lg px-2.5 py-1 text-sm font-semibold ${config.tone}`}>{counts[key]}</span>
                </div>
              ))}
              <p className="text-xs leading-5 text-slate-500">Classification thresholds: needs practice below 50%, developing 50–79%, strong 80% and above.</p>
            </div>
          </section>

          <TopicGroups topics={topics} />

          {unassessedTopics.length > 0 && (
            <section className={PANEL}>
              <div className="mb-4 flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600"><BookOpen size={19} aria-hidden="true" /></span>
                <div>
                  <h2 className="font-semibold text-[#0F172A]">Syllabus topics not assessed</h2>
                  <p className="mt-1 text-sm text-slate-500">{unassessedTopics.length} topic{unassessedTopics.length === 1 ? '' : 's'} don’t have quiz results yet. They are not assigned a score.</p>
                </div>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {unassessedTopics.map((topic) => (
                  <li key={`${topic.mapId}-${topic.unit}-${topic.topic}`} className="flex min-w-0 items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-white text-slate-500"><BookOpen size={14} aria-hidden="true" /></span>
                    <div className="min-w-0">
                      {!subject && <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-teal-700">{topic.subject}</p>}
                      <p className="break-words text-sm font-medium text-slate-800">{topic.topic}</p>
                      <p className="mt-0.5 break-words text-xs text-slate-500">{topic.unit} · Not assessed</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <section className={PANEL}>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-[#0F172A]">Reports per quiz</h2>
          <p className="mt-1 text-sm text-slate-500">Open a saved quiz report for its detailed recommendations.</p>
        </div>
        {reportsState.loading && !reportsState.data ? (
          <div className="space-y-2" role="status" aria-label="Loading saved reports">{[0, 1, 2].map((item) => <div key={item} className="h-12 animate-pulse rounded-xl bg-slate-100" />)}</div>
        ) : reportsState.error ? (
          <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{reportsState.error}</p>
        ) : !reports.length ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Each submitted quiz creates a saved report with recommendations.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {reports.map((report) => (
              <li key={report._id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-50 text-teal-700"><FileText size={16} aria-hidden="true" /></span>
                  <div className="min-w-0"><p className="break-words text-sm font-semibold text-slate-800">{report.subject}</p><p className="mt-0.5 text-xs text-slate-500">{fmtDateTime(report.createdAt)}</p></div>
                </div>
                <div className="flex items-center gap-3"><span className="text-sm font-semibold text-slate-700">{pct(report.overallPercentage)}</span><Link className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-teal-700 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700" to={`/gap-report/${report._id}`}>Open <ArrowRight size={14} aria-hidden="true" /></Link></div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
