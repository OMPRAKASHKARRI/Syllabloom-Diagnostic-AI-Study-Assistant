import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileText,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { analyticsApi, quizApi, topicMapApi } from '../api';
import useAsync from '../hooks/useAsync';
import SubjectSelect from '../components/SubjectSelect';
import { classify } from '../utils/level';
import { fmtDate, pct } from '../utils/format';

const PANEL = 'rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6';
const LEVEL_COLORS = { weak: '#EF4444', medium: '#F59E0B', strong: '#22C55E' };
const TOOLTIP = { border: '1px solid #E2E8F0', borderRadius: '12px', boxShadow: '0 12px 30px rgba(15, 23, 42, 0.1)', fontSize: '12px' };

function SummaryCard({ label, value, hint, icon: Icon, tone }) {
  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-slate-500">{label}</p><span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}><Icon size={18} aria-hidden="true" /></span></div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-[#0F172A]">{value}</p>
      {hint && <p className="mt-1 text-xs leading-5 text-slate-500">{hint}</p>}
    </article>
  );
}

function ChartEmpty({ children }) {
  return <div className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-sm leading-6 text-slate-500">{children}</div>;
}

function TopicPerformanceChart({ topics }) {
  if (!topics.length) return <ChartEmpty>No quiz topic scores are available for this selection.</ChartEmpty>;
  const rows = [...topics].sort((a, b) => a.percentage - b.percentage).map((topic) => ({
    ...topic,
    shortName: topic.topic.length > 23 ? `${topic.topic.slice(0, 22)}…` : topic.topic,
  }));
  return (
    <ResponsiveContainer width="100%" height={Math.max(230, rows.length * 34)}>
      <BarChart data={rows} layout="vertical" margin={{ left: 5, right: 20, top: 4, bottom: 4 }}>
        <CartesianGrid horizontal={false} stroke="#E2E8F0" />
        <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="shortName" width={135} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
        <Tooltip formatter={(value) => [`${value}%`, 'Cumulative quiz score']} labelFormatter={(label, payload) => payload?.[0]?.payload?.topic || label} contentStyle={TOOLTIP} />
        <Bar dataKey="percentage" radius={[0, 6, 6, 0]} maxBarSize={18}>
          {rows.map((topic, index) => <Cell key={`${topic.unit}-${topic.topic}-${index}`} fill={LEVEL_COLORS[topic.classification] || '#64748B'} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function ScoreTrendChart({ attempts }) {
  const rows = [...attempts].reverse().map((attempt) => ({
    ...attempt,
    dateLabel: fmtDate(attempt.createdAt),
  }));
  if (rows.length < 2) return <ChartEmpty>Score history needs at least two quiz attempts.</ChartEmpty>;
  return (
    <div className="h-[280px] min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ left: -12, right: 12, top: 8, bottom: 4 }}>
          <CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" vertical={false} />
          <XAxis dataKey="dateLabel" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <Tooltip formatter={(value) => [`${value}%`, 'Quiz score']} labelFormatter={(label, payload) => payload?.[0]?.payload?.subject ? `${label} · ${payload[0].payload.subject}` : label} contentStyle={TOOLTIP} />
          <Line type="monotone" dataKey="percentage" name="Quiz score" stroke="#0D9488" strokeWidth={3} dot={{ r: 4, fill: '#0D9488', stroke: '#FFFFFF', strokeWidth: 2 }} activeDot={{ r: 6, fill: '#115E59' }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function WeightageChart({ stats, basis }) {
  if (!stats.length) return <ChartEmpty>Run a past-paper analysis to compare marks weightage with quiz results.</ChartEmpty>;
  const rows = stats.map((stat) => ({
    ...stat,
    shortName: stat.topic.length > 18 ? `${stat.topic.slice(0, 17)}…` : stat.topic,
  }));
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={rows} margin={{ left: 0, right: 10, top: 8, bottom: 40 }}>
        <CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" vertical={false} />
        <XAxis dataKey="shortName" tick={{ fontSize: 10, fill: '#64748B' }} interval={0} angle={-20} textAnchor="end" height={58} axisLine={false} tickLine={false} />
        <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
        <Tooltip
          formatter={(value, key) => [`${value ?? '—'}%`, key === 'weightage' ? (basis === 'marks' ? 'Past-paper marks weightage' : 'Estimated question-frequency weightage') : 'Cumulative quiz score']}
          labelFormatter={(label, payload) => payload?.[0]?.payload?.topic || label}
          contentStyle={TOOLTIP}
        />
        <Legend wrapperStyle={{ fontSize: 11, color: '#64748B' }} />
        <Bar dataKey="weightage" name={basis === 'marks' ? 'Paper marks weightage' : 'Paper frequency estimate'} fill="#0D9488" radius={[5, 5, 0, 0]} />
        <Bar dataKey="score" name="Cumulative quiz score" fill="#F59E0B" radius={[5, 5, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function Analytics() {
  const [subject, setSubject] = useState('');
  const performance = useAsync(async () => ({ subjectId: subject, ...(await analyticsApi.topicPerformance(subject)) }), [subject]);
  const weightage = useAsync(async () => ({ subjectId: subject, ...(await analyticsApi.weightage(subject)) }), [subject]);
  const attemptsState = useAsync(() => quizApi.attempts(), []);
  const mapsState = useAsync(async () => {
    const response = await topicMapApi.list();
    if (!Array.isArray(response?.topicMaps)) throw new Error('The server returned an invalid syllabus list.');
    return response.topicMaps;
  }, []);

  const selectedPerformance = performance.data?.subjectId === subject ? performance.data : null;
  const selectedWeightage = weightage.data?.subjectId === subject ? weightage.data : null;
  const topics = selectedPerformance?.topics || [];
  const attempts = attemptsState.data?.attempts || [];
  const analyses = selectedWeightage?.analyses || [];
  const analysis = analyses[0] || null;
  const stats = analysis?.topicStats || [];
  const maps = mapsState.data || [];
  const scopeMaps = subject ? maps.filter((map) => String(map._id) === String(subject)) : maps;
  const syllabusKeys = new Set(scopeMaps.flatMap((map) => (map.topics || []).flatMap((unit) => {
    const leaves = Array.isArray(unit.subtopics) && unit.subtopics.length ? unit.subtopics : (unit.name ? [unit.name] : []);
    return leaves.map((topic) => `${unit.name}||${topic}`);
  })));
  const syllabusCount = syllabusKeys.size;
  const assessedKeys = new Set(topics.map((topic) => `${topic.unit}||${topic.topic}`));
  const assessedCount = assessedKeys.size;
  const topicCoverage = syllabusCount ? Math.round((assessedCount / syllabusCount) * 1000) / 10 : null;
  const counts = useMemo(() => ({
    weak: topics.filter((topic) => topic.classification === 'weak').length,
    medium: topics.filter((topic) => topic.classification === 'medium').length,
    strong: topics.filter((topic) => topic.classification === 'strong').length,
  }), [topics]);
  const combined = stats.slice(0, 12).map((stat) => {
    const result = topics.find((topic) => topic.topic === stat.topic && topic.unit === stat.unit);
    return { ...stat, score: result ? result.percentage : null };
  });
  const loading = performance.loading || weightage.loading || attemptsState.loading || mapsState.loading;
  const error = performance.error || weightage.error || attemptsState.error || mapsState.error;
  const reload = () => { performance.reload(); weightage.reload(); attemptsState.reload(); mapsState.reload(); };

  return (
    <div className="min-w-0 space-y-6 font-landing">
      <header className="max-w-3xl">
        <p className="mb-2 text-sm font-semibold text-teal-700">Data from your study activity</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">Analytics</h1>
        <p className="mt-2 text-sm leading-6 text-[#64748B] sm:text-base">Explore quiz performance, syllabus coverage, and past-paper emphasis as distinct measures.</p>
      </header>

      <section className={`${PANEL} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`} aria-label="Filter analytics by subject">
        <div><h2 className="font-semibold text-[#0F172A]">Analytics scope</h2><p className="mt-1 text-sm text-slate-500">Filter topic scores and syllabus coverage by subject.</p></div>
        <div className="[&_select]:!min-h-11 [&_select]:!rounded-xl [&_select]:!border-slate-200 [&_select]:!px-4 [&_select]:!text-sm [&_select]:!text-slate-700 sm:w-full sm:max-w-sm">
          <SubjectSelect allowAll value={subject} onChange={setSubject} label="Subject" />
        </div>
      </section>

      {loading ? (
        <div className="space-y-5" role="status" aria-label="Loading analytics" aria-busy="true">
          <span className="sr-only">Loading analytics…</span>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />)}</div>
          <div className="grid gap-5 lg:grid-cols-2"><div className="h-80 animate-pulse rounded-3xl bg-slate-200/70" /><div className="h-80 animate-pulse rounded-3xl bg-slate-200/70" /></div>
        </div>
      ) : error ? (
        <section className={`${PANEL} border-rose-200`} role="alert">
          <div className="flex items-start gap-3"><AlertCircle size={19} className="mt-0.5 shrink-0 text-rose-600" aria-hidden="true" /><div><h2 className="font-semibold text-[#0F172A]">Analytics couldn’t load</h2><p className="mt-1 text-sm text-slate-600">{error}</p><button type="button" onClick={reload} className="mt-3 min-h-9 rounded-xl bg-teal-700 px-3 text-sm font-semibold text-white">Try again</button></div></div>
        </section>
      ) : (
        <>
          {!topics.length && !analysis ? (
            <section className={`${PANEL} flex flex-col items-center border-dashed py-10 text-center`}>
              <span className="grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal-700"><BarChart3 size={25} aria-hidden="true" /></span>
              <h2 className="mt-4 text-lg font-semibold text-[#0F172A]">Nothing to analyze yet</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Take a diagnostic quiz or analyze a past paper to see your real learning data here.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Link to="/quiz" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#115E59]"><ClipboardCheck size={15} aria-hidden="true" /> Take a quiz</Link>
                <Link to="/past-papers" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"><FileText size={15} aria-hidden="true" /> Analyze papers</Link>
              </div>
            </section>
          ) : (
            <>
              <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Selected scope summary">
                <SummaryCard label="Learning progress" value={pct(selectedPerformance?.overallPercentage)} hint="Cumulative quiz score" icon={TrendingUp} tone="bg-teal-50 text-teal-700" />
                <SummaryCard label="Topics assessed" value={assessedCount} hint="Topics with quiz scores" icon={BookOpen} tone="bg-cyan-50 text-cyan-700" />
                <SummaryCard label="Syllabus coverage" value={topicCoverage === null ? '—' : `${topicCoverage}%`} hint={`${assessedCount} of ${syllabusCount} syllabus topics`} icon={Target} tone="bg-violet-50 text-violet-700" />
                <SummaryCard label="Quiz attempts" value={selectedPerformance?.attemptCount ?? 0} hint="In selected scope" icon={ClipboardCheck} tone="bg-amber-50 text-amber-800" />
              </section>

              <section className="grid min-w-0 gap-5 2xl:grid-cols-[minmax(0,1.3fr)_minmax(260px,0.7fr)]">
                <article className={PANEL}>
                  <div className="mb-4 flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700"><Target size={19} aria-hidden="true" /></span><div><h2 className="text-lg font-semibold text-[#0F172A]">Topic-wise quiz performance</h2><p className="mt-1 text-sm text-slate-500">Cumulative score by assessed topic. Hover to see complete topic names.</p></div></div>
                  <TopicPerformanceChart topics={topics} />
                </article>
                <article className={PANEL}>
                  <div className="mb-4"><h2 className="text-lg font-semibold text-[#0F172A]">Mastery distribution</h2><p className="mt-1 text-sm text-slate-500">Based on the existing topic score thresholds.</p></div>
                  <div className="space-y-3">
                    {[
                      ['weak', 'Needs practice', 'Below 50%'],
                      ['medium', 'Developing', '50–79%'],
                      ['strong', 'Strong', '80% and above'],
                    ].map(([key, label, range]) => (
                      <div key={key} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3">
                        <div className="flex min-w-0 items-center gap-3"><span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: LEVEL_COLORS[key] }} /><div className="min-w-0"><p className="truncate text-sm font-medium text-slate-700">{label}</p><p className="text-xs text-slate-400">{range}</p></div></div>
                        <span className="rounded-lg bg-white px-2.5 py-1 text-sm font-semibold text-slate-800">{counts[key]}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50/60 p-3 text-xs leading-5 text-teal-900">
                    <p><strong>Learning progress</strong> is cumulative quiz score.</p>
                    <p className="mt-1"><strong>Syllabus coverage</strong> is the share of syllabus topics tested at least once.</p>
                  </div>
                </article>
              </section>

              <section className="grid min-w-0 gap-5 2xl:grid-cols-2" aria-label="Historical and past-paper analytics">
                <article className={PANEL}>
                  <div className="mb-4"><h2 className="text-lg font-semibold text-[#0F172A]">Quiz score history</h2><p className="mt-1 text-sm text-slate-500">Historical attempts across all subjects (the attempts endpoint is not subject-filtered).</p></div>
                  <ScoreTrendChart attempts={attempts} />
                </article>
                <article className={PANEL}>
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-lg font-semibold text-[#0F172A]">Past-paper weightage vs. score</h2><p className="mt-1 text-sm text-slate-500">{analysis?.topicMap?.subject ? `Analysis for ${analysis.topicMap.subject}` : 'Compare mapped paper topics with quiz results.'}</p></div>{analysis?.basis === 'frequency' && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">Frequency estimate</span>}</div>
                  <WeightageChart stats={combined} basis={analysis?.basis} />
                </article>
              </section>

              <section className={PANEL}>
                <div className="mb-4"><h2 className="text-lg font-semibold text-[#0F172A]">All quiz attempts</h2><p className="mt-1 text-sm text-slate-500">Review saved results and feedback.</p></div>
                {!attempts.length ? (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">No quiz attempts yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] text-left text-sm">
                      <thead className="text-xs font-semibold uppercase tracking-wide text-slate-400"><tr>{['Subject', 'Date', 'Score', 'Result', ''].map((heading) => <th key={heading} className="px-3 py-2">{heading}</th>)}</tr></thead>
                      <tbody className="divide-y divide-slate-100">
                        {attempts.map((attempt) => (
                          <tr key={attempt._id}>
                            <td className="max-w-[200px] truncate px-3 py-3 font-medium text-slate-800">{attempt.subject}</td>
                            <td className="whitespace-nowrap px-3 py-3 text-slate-500">{fmtDate(attempt.createdAt)}</td>
                            <td className="whitespace-nowrap px-3 py-3 text-slate-700">{attempt.totalScore}/{attempt.maxScore}</td>
                            <td className="px-3 py-3"><span className={`rounded-lg px-2 py-1 text-xs font-semibold ${classify(attempt.percentage) === 'strong' ? 'bg-emerald-50 text-emerald-700' : classify(attempt.percentage) === 'medium' ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-700'}`}>{pct(attempt.percentage)}</span></td>
                            <td className="px-3 py-3 text-right"><Link className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-teal-700 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700" to={`/quiz/results/${attempt._id}`}>Review <ArrowRight size={13} aria-hidden="true" /></Link></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
