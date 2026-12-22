import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarCheck,
  ClipboardCheck,
  Database,
  FileText,
  Files,
  MessageSquare,
  Target,
  TrendingUp,
  Upload,
  Loader2,
} from 'lucide-react';
import { analyticsApi, demoApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, Card, ProgressBar } from '../components/ui';
import { LEVEL_COLOR, fmtDate, pct } from '../utils/format';

const DASHBOARD_LEVEL_COLORS = {
  weak: '#EF4444',
  medium: '#F59E0B',
  strong: '#22C55E',
};

const TOOLTIP_STYLE = {
  border: '1px solid #E2E8F0',
  borderRadius: '12px',
  boxShadow: '0 12px 30px rgba(15, 23, 42, 0.1)',
  fontSize: '12px',
};

const PANEL_CLASS = 'min-w-0 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6';

const quickActions = [
  {
    to: '/documents/upload',
    label: 'Upload Documents',
    description: 'Add a syllabus, study material, or past paper.',
    icon: Upload,
    tone: 'bg-teal-50 text-teal-700',
  },
  {
    to: '/tutor',
    label: 'Ask the AI Tutor',
    description: 'Get help grounded in your processed study materials.',
    icon: MessageSquare,
    tone: 'bg-cyan-50 text-cyan-700',
  },
  {
    to: '/quiz',
    label: 'Take a Diagnostic Quiz',
    description: 'Practice topics from your subject materials.',
    icon: ClipboardCheck,
    tone: 'bg-amber-50 text-amber-700',
  },
  {
    to: '/revision',
    label: 'Open Revision Planner',
    description: 'Review your existing plan and next tasks.',
    icon: CalendarCheck,
    tone: 'bg-emerald-50 text-emerald-700',
  },
];

function StatCard({ icon: Icon, label, value, hint, tone }) {
  return (
    <article className="h-full min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm font-medium leading-5 text-[#64748B]">{label}</p>
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}>
          <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
        </span>
      </div>
      <p className="font-landing text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-3xl">
        {value}
      </p>
      {hint && <p className="mt-1.5 text-xs leading-5 text-slate-500">{hint}</p>}
    </article>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading dashboard" aria-busy="true">
      <span className="sr-only">Loading your learning dashboard…</span>
      <div className="h-52 animate-pulse rounded-3xl bg-gradient-to-br from-teal-50 to-slate-100 sm:h-48" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-32 animate-pulse rounded-2xl bg-slate-200/70" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="h-[420px] animate-pulse rounded-3xl bg-slate-200/70 xl:col-span-2" />
        <div className="h-[420px] animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    </div>
  );
}

function DashboardError({ message, onRetry }) {
  return (
    <section
      className="rounded-3xl border border-rose-200 bg-white p-6 shadow-sm sm:p-8"
      role="alert"
      aria-live="assertive"
    >
      <div className="flex items-start gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-600">
          <Activity size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-landing text-xl font-semibold text-[#0F172A]">
            Your dashboard couldn’t load
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#64748B]">{message}</p>
          <button
            type="button"
            onClick={() => onRetry()}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            Try again <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}

function TopicPerformanceCard({ title, description, tone, topics, emptyMessage }) {
  const styles = {
    weak: {
      icon: 'bg-rose-50 text-rose-600',
      badge: 'bg-rose-50 text-rose-700',
      color: DASHBOARD_LEVEL_COLORS.weak,
      iconComponent: Target,
    },
    strong: {
      icon: 'bg-emerald-50 text-emerald-700',
      badge: 'bg-emerald-50 text-emerald-700',
      color: DASHBOARD_LEVEL_COLORS.strong,
      iconComponent: TrendingUp,
    },
  }[tone];
  const Icon = styles.iconComponent;

  return (
    <Card className={PANEL_CLASS}>
      <div className="mb-4 flex items-start gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${styles.icon}`}>
          <Icon size={19} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-landing text-base font-semibold text-[#0F172A]">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
        </div>
      </div>

      {topics.length ? (
        <ul className="space-y-4">
          {topics.slice(0, 5).map((topic) => (
            <li key={`${topic.unit}::${topic.topic}`} className="min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800" title={topic.topic}>
                    {topic.topic}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{topic.unit}</p>
                </div>
                <span className={`shrink-0 rounded-lg px-2 py-1 text-xs font-semibold ${styles.badge}`}>
                  {pct(topic.percentage)}
                </span>
              </div>
              <div className="mt-2">
                <ProgressBar
                  value={topic.percentage}
                  color={styles.color}
                  label={`${topic.topic} score`}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-sm leading-6 text-slate-500">
          {emptyMessage}
        </p>
      )}
    </Card>
  );
}

function RevisionCard({ revision }) {
  return (
    <Card className={PANEL_CLASS}>
      <div className="mb-4 flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-teal-50 text-teal-700">
          <CalendarCheck size={19} aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-landing text-base font-semibold text-[#0F172A]">Revision progress</h2>
          <p className="mt-1 text-xs text-slate-500">Your latest revision plan</p>
        </div>
      </div>
      {revision ? (
        <>
          <p className="mb-3 text-sm font-medium leading-5 text-slate-800">{revision.title}</p>
          <ProgressBar value={revision.percentage} label="Revision progress" color="#0D9488" />
          <p className="mt-2 text-xs text-slate-500">
            {revision.completed} of {revision.total} tasks done
          </p>
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4">
          <p className="text-sm text-slate-600">No revision plan yet.</p>
          <Link
            to="/revision"
            className="mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-900 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          >
            Create a plan <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      )}
    </Card>
  );
}

export function TopicBars({ topics, height = 28, fullNameTooltip = false }) {
  const rows = topics.slice(0, 15).map((topic) => ({
    name: topic.topic.length > 28 ? `${topic.topic.slice(0, 27)}…` : topic.topic,
    fullName: topic.topic,
    percentage: topic.percentage,
    level: topic.classification,
  }));
  const colors = fullNameTooltip ? DASHBOARD_LEVEL_COLORS : LEVEL_COLOR;

  return (
    <ResponsiveContainer width="100%" height={Math.max(160, rows.length * height + 30)}>
      <BarChart data={rows} layout="vertical" margin={{ left: 10, right: 20 }}>
        <CartesianGrid horizontal={false} stroke={fullNameTooltip ? '#E2E8F0' : '#E8EDF1'} />
        <XAxis
          type="number"
          domain={[0, 100]}
          unit="%"
          tick={fullNameTooltip ? { fontSize: 12, fill: '#64748B' } : { fontSize: 12 }}
          axisLine={fullNameTooltip ? { stroke: '#CBD5E1' } : undefined}
          tickLine={fullNameTooltip ? false : undefined}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={fullNameTooltip ? 155 : 170}
          tick={fullNameTooltip ? { fontSize: 12, fill: '#64748B' } : { fontSize: 12 }}
          axisLine={fullNameTooltip ? false : undefined}
          tickLine={fullNameTooltip ? false : undefined}
        />
        <Tooltip
          cursor={fullNameTooltip ? { fill: '#F8FAFC' } : undefined}
          formatter={(value) => [`${value}%`, 'Score']}
          labelFormatter={(label, payload) => (
            fullNameTooltip ? payload?.[0]?.payload?.fullName || label : label
          )}
          contentStyle={fullNameTooltip ? TOOLTIP_STYLE : undefined}
        />
        <Bar
          dataKey="percentage"
          radius={fullNameTooltip ? [0, 6, 6, 0] : [0, 3, 3, 0]}
          maxBarSize={fullNameTooltip ? 18 : undefined}
        >
          {rows.map((row, index) => (
            <Cell
              key={`${row.unit || ''}-${row.fullName}-${index}`}
              fill={colors[row.level] || '#0D9488'}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function MasteryOverview({ counts, total, topics }) {
  const chartData = counts.filter((item) => item.value > 0);

  return (
    <Card className={PANEL_CLASS}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-landing text-lg font-semibold text-[#0F172A]">Topic mastery</h2>
          <p className="mt-1 text-sm text-slate-500">
            Cumulative quiz results grouped by existing mastery level.
          </p>
        </div>
        {total > 0 && (
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            {total} topics assessed
          </span>
        )}
      </div>

      {total ? (
        <>
          <div className="grid min-w-0 items-center gap-5 sm:grid-cols-[200px_minmax(0,1fr)]">
            <div
              className="relative mx-auto h-[200px] w-full max-w-[200px]"
              role="img"
              aria-label={`Topic mastery: ${counts.map(({ name, value }) => `${name} ${value}`).join(', ')}`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={88}
                    paddingAngle={3}
                    stroke="#FFFFFF"
                    strokeWidth={3}
                  >
                    {chartData.map((item) => (
                      <Cell key={item.name} fill={item.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [`${value} topics`, name]}
                    contentStyle={TOOLTIP_STYLE}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-landing text-3xl font-semibold tracking-tight text-[#0F172A]">
                  {total}
                </span>
                <span className="mt-0.5 text-xs text-slate-500">assessed</span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-1">
              {counts.map(({ key, name, value, color, background }) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                    <span className="truncate text-sm font-medium text-slate-600">{name}</span>
                  </div>
                  <span className={`rounded-lg px-2.5 py-1 text-sm font-semibold ${background}`}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-7 border-t border-slate-100 pt-6">
            <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h3 className="font-landing text-base font-semibold text-[#0F172A]">Topic performance</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Hover a bar to see its full topic name and score.
                </p>
              </div>
              <span className="text-xs text-slate-400">Score by topic</span>
            </div>
            {topics.length ? (
              <div className="min-w-0">
                <TopicBars topics={topics} height={30} fullNameTooltip />
              </div>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                Take a quiz to see topic-level results.
              </p>
            )}
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-white text-teal-700 shadow-sm">
            <Target size={20} aria-hidden="true" />
          </span>
          <p className="mt-3 font-medium text-slate-800">No topic results yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-500">
            Complete a diagnostic quiz to see how your tested topics are progressing.
          </p>
          <Link
            to="/quiz"
            className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-teal-700 shadow-sm ring-1 ring-slate-200 transition-colors hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          >
            Take a diagnostic quiz <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      )}
    </Card>
  );
}

function QuickActionCard({ to, label, description, icon: Icon, tone }) {
  return (
    <Link
      to={to}
      className="group flex min-h-28 min-w-0 items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
    >
      <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${tone}`}>
        <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-[#0F172A]">{label}</span>
        <span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span>
      </span>
      <ArrowRight
        size={16}
        className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700"
        aria-hidden="true"
      />
    </Link>
  );
}

function ScoreTrend({ points }) {
  return (
    <Card className={PANEL_CLASS}>
      <div className="mb-4">
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-teal-50 text-teal-700">
            <TrendingUp size={18} aria-hidden="true" />
          </span>
          <h2 className="font-landing text-base font-semibold text-[#0F172A]">Score trend</h2>
        </div>
        <p className="mt-2 text-sm text-slate-500">Scores from your recent quiz attempts.</p>
      </div>
      {points.length > 1 ? (
        <div className="h-[250px] min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={points.map((point) => ({ ...point, date: fmtDate(point.date) }))}
              margin={{ top: 8, right: 12, bottom: 4, left: -12 }}
            >
              <CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <Tooltip
                formatter={(value) => [`${value}%`, 'Score']}
                contentStyle={TOOLTIP_STYLE}
              />
              <Line
                type="monotone"
                dataKey="percentage"
                stroke="#0D9488"
                strokeWidth={3}
                dot={{ r: 4, fill: '#0D9488', stroke: '#FFFFFF', strokeWidth: 2 }}
                activeDot={{ r: 6, fill: '#115E59' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-sm leading-6 text-slate-500">
          Complete two quizzes to see your score trend.
        </p>
      )}
    </Card>
  );
}

function PastPaperWeightage({ weightage }) {
  return (
    <Card className={PANEL_CLASS}>
      <div className="mb-4">
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-cyan-50 text-cyan-700">
            <BarChart3 size={18} aria-hidden="true" />
          </span>
          <h2 className="font-landing text-base font-semibold text-[#0F172A]">
            Past-paper weightage by unit
          </h2>
        </div>
        <p className="mt-2 text-sm text-slate-500">Based on your analyzed past papers.</p>
      </div>
      {weightage.length ? (
        weightage.map((analysis, index) => {
          const topics = analysis.topics.map((topic) => ({
            name: topic.topic.length > 26 ? `${topic.topic.slice(0, 25)}…` : topic.topic,
            fullName: topic.topic,
            weightage: topic.weightage,
          }));
          return (
            <div
              key={`${analysis.subject || 'subject'}-${index}`}
              className="mb-5 last:mb-0"
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-slate-700">{analysis.subject}</p>
                {analysis.basis === 'frequency' && <Badge tone="medium">Estimate</Badge>}
              </div>
              <div className="h-[170px] min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topics} layout="vertical" margin={{ left: 4, right: 14 }}>
                    <CartesianGrid horizontal={false} stroke="#E2E8F0" />
                    <XAxis
                      type="number"
                      unit="%"
                      tick={{ fontSize: 10, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={135}
                      tick={{ fontSize: 10, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => [`${value}%`, 'Weightage']}
                      labelFormatter={(label, payload) => payload?.[0]?.payload?.fullName || label}
                      contentStyle={TOOLTIP_STYLE}
                    />
                    <Bar dataKey="weightage" fill="#0D9488" radius={[0, 6, 6, 0]} maxBarSize={15} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          );
        })
      ) : (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-sm leading-6 text-slate-500">
          Run a past-paper analysis to see which units carry the marks.
        </p>
      )}
    </Card>
  );
}

function RecentAttempts({ attempts }) {
  return (
    <Card className={PANEL_CLASS}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-violet-50 text-violet-700">
              <Activity size={18} aria-hidden="true" />
            </span>
            <h2 className="font-landing text-base font-semibold text-[#0F172A]">Recent quiz attempts</h2>
          </div>
          <p className="mt-2 text-sm text-slate-500">Your latest completed quizzes.</p>
        </div>
        {attempts.length > 0 && (
          <Link
            to="/quiz"
            className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-900 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          >
            View quizzes <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </div>

      {attempts.length ? (
        <ul className="divide-y divide-slate-100">
          {attempts.map((attempt) => (
            <li
              key={attempt._id}
              className="grid min-w-0 gap-3 py-4 first:pt-1 last:pb-1 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_auto] sm:items-center"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800">{attempt.subject}</p>
                <p className="mt-1 text-xs text-slate-500">{fmtDate(attempt.createdAt)}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Score</p>
                <p className="mt-0.5 text-sm font-semibold text-slate-800">
                  {attempt.totalScore}/{attempt.maxScore}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Result</p>
                <p className="mt-0.5 text-sm font-semibold text-teal-700">{pct(attempt.percentage)}</p>
              </div>
              <Link
                to={`/quiz/results/${attempt._id}`}
                className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-900 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 sm:justify-self-end"
              >
                Review <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-sm text-slate-500">
          No quiz attempts yet.
        </p>
      )}
    </Card>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [activatingDemo, setActivatingDemo] = useState(false);
  const { data: d, loading, error, reload } = useAsync(() => analyticsApi.dashboard(), []);
  const demoState = useAsync(() => demoApi.resources(), []);
  const demo = demoState.data?.resources?.find((resource) => resource.demoKey === 'dbms-syllabus');
  useEffect(() => {
    if (demo?.status !== 'processing') return undefined;
    const timer = setInterval(() => demoState.reload(true), 3000);
    return () => clearInterval(timer);
  }, [demo?.status, demoState.reload]);
  const activateDemo = async () => {
    setActivatingDemo(true);
    try {
      const { topicMap } = await demoApi.activate();
      navigate(`/topic-map?topicMapId=${encodeURIComponent(topicMap._id)}`);
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    } finally {
      setActivatingDemo(false);
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError message={error} onRetry={reload} />;

  const firstName = (user?.name || '').trim().split(/\s+/).filter(Boolean)[0] || 'there';
  const empty = !d.totals.documents;
  const strongCount = d.topicPerformance.filter((topic) => topic.classification === 'strong').length;
  const mediumCount = d.mediumTopics.length;
  const weakCount = d.topicPerformance.filter((topic) => topic.classification === 'weak').length;
  const masteryCounts = [
    { key: 'strong', name: 'Strong', value: strongCount, color: DASHBOARD_LEVEL_COLORS.strong, background: 'bg-emerald-50 text-emerald-700' },
    { key: 'medium', name: 'Developing', value: mediumCount, color: DASHBOARD_LEVEL_COLORS.medium, background: 'bg-amber-50 text-amber-700' },
    { key: 'weak', name: 'Needs practice', value: weakCount, color: DASHBOARD_LEVEL_COLORS.weak, background: 'bg-rose-50 text-rose-700' },
  ];
  const stats = [
    {
      label: 'Documents',
      value: d.totals.documents,
      hint: `${d.totals.syllabi} syllabus · ${d.totals.pastPapers} past papers`,
      icon: Files,
      tone: 'bg-teal-50 text-teal-700',
    },
    {
      label: 'Study materials',
      value: d.totals.studyMaterials,
      hint: 'Uploaded notes and learning resources',
      icon: BookOpen,
      tone: 'bg-cyan-50 text-cyan-700',
    },
    {
      label: 'Quizzes attempted',
      value: d.totals.quizzesAttempted,
      hint: 'Completed diagnostic quizzes',
      icon: ClipboardCheck,
      tone: 'bg-violet-50 text-violet-700',
    },
    {
      label: 'Average score',
      value: pct(d.averageScore),
      hint: 'Average across quiz attempts',
      icon: TrendingUp,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Learning progress',
      value: pct(d.overallProgress),
      hint: 'Cumulative score across attempts',
      icon: Target,
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Topic coverage',
      value: pct(d.topicCoverage),
      hint: 'Share of syllabus topics tested',
      icon: BarChart3,
      tone: 'bg-rose-50 text-rose-700',
    },
  ];

  return (
    <div className="space-y-7 sm:space-y-8">
      <section className="relative isolate overflow-hidden rounded-[1.75rem] border border-teal-100 bg-gradient-to-br from-white via-teal-50 to-cyan-50 p-5 shadow-sm sm:p-7 lg:p-8">
        <div className="pointer-events-none absolute -right-12 -top-20 -z-10 size-64 rounded-full bg-teal-200/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-24 right-1/3 -z-10 size-56 rounded-full bg-cyan-200/25 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-teal-100 bg-white/80 px-3 py-1.5 text-xs font-semibold text-teal-800 shadow-sm">
              <Activity size={14} aria-hidden="true" />
              Your learning at a glance
            </p>
            <h1 className="font-landing text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">
              Welcome back, {firstName}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#64748B] sm:text-base">
              Your study picture, built only from the documents and quizzes you’ve added.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/documents/upload"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-teal-200 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              <Upload size={17} aria-hidden="true" />
              Upload documents
            </Link>
            <Link
              to="/quiz"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-teal-900/10 transition-colors hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              Take a quiz <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {empty && (
        <section className="flex flex-col gap-4 rounded-2xl border border-dashed border-teal-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700">
              <FileText size={19} aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-landing text-base font-semibold text-[#0F172A]">Start with your syllabus</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
                Upload a syllabus to build a topic map and begin shaping your study picture.
              </p>
            </div>
          </div>
          <Link
            to="/documents/upload"
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          >
            Upload syllabus <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      )}

      {demoState.data?.enabled && (
        <section className="flex flex-col gap-5 overflow-hidden rounded-3xl border border-cyan-100 bg-gradient-to-br from-white via-cyan-50/70 to-teal-50 p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white text-teal-700 shadow-sm ring-1 ring-teal-100">
              <Database size={22} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-landing text-lg font-semibold text-[#0F172A]">Explore the DBMS demo workspace</h2>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  demo?.status === 'ready' ? 'bg-emerald-50 text-emerald-700' : demo?.status === 'processing' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'
                }`}>
                  {demoState.loading ? 'Checking resources' : demo?.status === 'ready' ? 'Ready' : demo?.status === 'processing' ? 'Preparing' : 'Unavailable'}
                </span>
              </div>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
                Explore a sample DBMS syllabus, study material, and practice paper in your own private topic workspace.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={activateDemo}
            disabled={activatingDemo || demo?.status !== 'ready'}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {activatingDemo ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <BookOpen size={16} aria-hidden="true" />}
            {activatingDemo ? 'Opening workspace…' : 'Explore DBMS'}
            {!activatingDemo && <ArrowRight size={15} aria-hidden="true" />}
          </button>
        </section>
      )}

      <section aria-label="Key learning metrics" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {stats.map((stat) => <StatCard key={stat.label} {...stat} />)}
      </section>

      <section className="grid min-w-0 gap-5 xl:grid-cols-3" aria-label="Learning performance overview">
        <div className="min-w-0 space-y-5 xl:col-span-2">
          <MasteryOverview
            counts={masteryCounts}
            total={d.topicPerformance.length}
            topics={d.topicPerformance}
          />
          <div className="grid min-w-0 gap-5 md:grid-cols-2">
            <TopicPerformanceCard
              title="Topics to strengthen"
              description="Your lowest cumulative topic scores."
              tone="weak"
              topics={d.weakTopics}
              emptyMessage="No weak topics identified from your quiz results yet."
            />
            <TopicPerformanceCard
              title="Topics going well"
              description="Your highest cumulative topic scores."
              tone="strong"
              topics={d.strongTopics}
              emptyMessage="No strong topic results to show yet."
            />
          </div>
        </div>

        <div className="min-w-0 space-y-5">
          <RevisionCard revision={d.revision} />
          <Card className={`${PANEL_CLASS} bg-gradient-to-br from-[#115E59] to-[#0D9488] text-white`}>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-teal-100">
              Keep your momentum
            </p>
            <h2 className="mt-2 font-landing text-lg font-semibold !text-white">
              Make your next study session count.
            </h2>
            <p className="mt-2 text-sm leading-6 text-teal-50/90">
              Choose a tool and continue learning with your own materials and results.
            </p>
            <Link
              to="/tutor"
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Open AI Tutor <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </Card>
        </div>
      </section>

      <section aria-labelledby="quick-actions-title">
        <div className="mb-4">
          <h2 id="quick-actions-title" className="font-landing text-lg font-semibold text-[#0F172A]">
            Pick up where you left off
          </h2>
          <p className="mt-1 text-sm text-slate-500">Shortcuts to your study tools.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {quickActions.map((action) => (
            <QuickActionCard key={action.to} {...action} />
          ))}
        </div>
      </section>

      <section className="grid min-w-0 gap-5 lg:grid-cols-2" aria-label="Recent learning activity">
        <ScoreTrend points={d.scoreTrend} />
        <PastPaperWeightage weightage={d.weightage} />
      </section>

      <RecentAttempts attempts={d.recentAttempts} />
    </div>
  );
}
