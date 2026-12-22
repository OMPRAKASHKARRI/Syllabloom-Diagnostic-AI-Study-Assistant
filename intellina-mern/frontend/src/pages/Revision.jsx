import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  Clock3,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { revisionApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';
import SubjectSelect from '../components/SubjectSelect';
import { ACTIVITY_LABEL, fmtDate } from '../utils/format';

const PANEL = 'rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6';
const CATEGORY = {
  weak: { label: 'Needs practice', tone: 'bg-rose-50 text-rose-700' },
  medium: { label: 'Developing', tone: 'bg-amber-50 text-amber-800' },
  strong: { label: 'Strong recap', tone: 'bg-emerald-50 text-emerald-700' },
  untested: { label: 'Not assessed', tone: 'bg-slate-100 text-slate-600' },
};

function Skeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading revision planner" aria-busy="true">
      <span className="sr-only">Loading revision planner…</span>
      <div className="h-16 animate-pulse rounded-3xl bg-slate-200/70" />
      <div className="grid gap-5 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.8fr)]"><div className="h-96 animate-pulse rounded-3xl bg-slate-200/70" /><div className="h-[520px] animate-pulse rounded-3xl bg-slate-200/70" /></div>
    </div>
  );
}

function InlineError({ message }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm leading-5 text-rose-800" role="alert">
      <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" /><p className="min-w-0 break-words">{message}</p>
    </div>
  );
}

function TaskCard({ task, onToggle, disabled }) {
  const category = CATEGORY[task.category] || CATEGORY.untested;
  return (
    <li className={`flex min-w-0 items-start gap-3 rounded-2xl border p-3.5 transition sm:p-4 ${task.completed ? 'border-emerald-100 bg-emerald-50/40' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
      <label className="mt-0.5 grid size-6 shrink-0 cursor-pointer place-items-center">
        <input
          type="checkbox"
          checked={Boolean(task.completed)}
          onChange={onToggle}
          disabled={disabled}
          aria-label={`${task.completed ? 'Mark' : 'Mark'} ${task.topic} ${task.completed ? 'not done' : 'done'}`}
          className="peer sr-only"
        />
        <span className={`grid size-5 place-items-center rounded-md border transition peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-teal-700 ${task.completed ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 bg-white text-transparent peer-hover:border-teal-500'}`}>
          <Check size={13} strokeWidth={3} aria-hidden="true" />
        </span>
      </label>
      <div className={`min-w-0 flex-1 ${task.completed ? 'opacity-65' : ''}`}>
        <div className="flex flex-wrap items-start gap-2">
          <h3 className={`min-w-0 flex-1 break-words text-sm font-semibold leading-5 ${task.completed ? 'text-slate-500 line-through' : 'text-slate-900'}`}>{task.topic}</h3>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${category.tone}`}>{category.label}</span>
        </div>
        <p className="mt-1 break-words text-xs leading-5 text-slate-500">{task.unit}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1"><BookOpen size={13} aria-hidden="true" />{ACTIVITY_LABEL[task.activity] || task.activity}</span>
          <span className="inline-flex items-center gap-1"><Clock3 size={13} aria-hidden="true" />{task.minutes} min</span>
          {Number.isFinite(task.priority) && <span>Priority {task.priority}</span>}
        </div>
        {task.focusConcepts?.length > 0 && <p className="mt-2 break-words text-xs leading-5 text-slate-600"><span className="font-semibold">Focus:</span> {task.focusConcepts.join('; ')}</p>}
        {task.tip && <p className="mt-2 break-words rounded-xl bg-teal-50/70 px-3 py-2 text-xs leading-5 text-teal-900">{task.tip}</p>}
      </div>
    </li>
  );
}

export default function Revision() {
  const toast = useToast();
  const [subject, setSubject] = useState('');
  const [days, setDays] = useState(7);
  const [hours, setHours] = useState(2);
  const [busy, setBusy] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const [plan, setPlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState('');
  const [planReload, setPlanReload] = useState(0);
  const [actionError, setActionError] = useState('');
  const [toggling, setToggling] = useState({});
  const list = useAsync(() => revisionApi.list(), []);
  const plans = list.data?.plans || [];

  useEffect(() => {
    if (!activeId && plans.length) setActiveId(plans[0]._id);
  }, [plans, activeId]);

  useEffect(() => {
    if (!activeId) {
      setPlan(null);
      setPlanLoading(false);
      setPlanError('');
      return undefined;
    }
    let active = true;
    setPlanLoading(true);
    setPlanError('');
    revisionApi.get(activeId)
      .then((response) => { if (active) setPlan(response.plan); })
      .catch((requestError) => { if (active) setPlanError(errorMessage(requestError)); })
      .finally(() => { if (active) setPlanLoading(false); });
    return () => { active = false; };
  }, [activeId, planReload]);

  const generate = async (event) => {
    event.preventDefault();
    if (!subject || busy || Number(days) < 1 || Number(days) > 30 || Number(hours) < 0.5 || Number(hours) > 12) return;
    setBusy(true);
    setActionError('');
    try {
      const response = await revisionApi.generate({ topicMapId: subject, days: Number(days), hoursPerDay: Number(hours) });
      setPlan(response.plan);
      setActiveId(response.plan._id);
      await list.reload(true);
      toast.success('Revision plan created');
    } catch (requestError) {
      setActionError(errorMessage(requestError));
      toast.error(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (task) => {
    if (!plan || toggling[task._id]) return;
    const previous = plan;
    const completed = !task.completed;
    setToggling((current) => ({ ...current, [task._id]: true }));
    setPlan({
      ...plan,
      schedule: plan.schedule.map((day) => ({
        ...day,
        tasks: day.tasks.map((item) => item._id === task._id ? { ...item, completed } : item),
      })),
      progress: {
        ...plan.progress,
        completed: plan.progress.completed + (completed ? 1 : -1),
        percentage: plan.progress.total ? Math.round((plan.progress.completed + (completed ? 1 : -1)) / plan.progress.total * 100) : 0,
      },
    });
    try {
      const response = await revisionApi.toggleTask(plan._id, task._id, completed);
      setPlan(response.plan);
      await list.reload(true);
    } catch (requestError) {
      setPlan(previous);
      toast.error(errorMessage(requestError));
    } finally {
      setToggling((current) => ({ ...current, [task._id]: false }));
    }
  };

  const remove = async () => {
    if (!plan || !window.confirm('Delete this plan?')) return;
    try {
      await revisionApi.remove(plan._id);
      setActiveId(null);
      setPlan(null);
      await list.reload(true);
      toast.success('Revision plan deleted');
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    }
  };

  const taskStats = useMemo(() => {
    const tasks = plan?.schedule?.flatMap((day) => day.tasks) || [];
    return {
      total: tasks.length,
      completed: tasks.filter((task) => task.completed).length,
      remaining: tasks.filter((task) => !task.completed).length,
      minutes: tasks.filter((task) => !task.completed).reduce((sum, task) => sum + (task.minutes || 0), 0),
    };
  }, [plan]);
  const percentage = plan?.progress?.percentage ?? (taskStats.total ? Math.round(taskStats.completed / taskStats.total * 100) : 0);

  return (
    <div className="min-w-0 space-y-6 font-landing">
      <header className="max-w-3xl">
        <p className="mb-2 text-sm font-semibold text-teal-700">A clear next step for every study day</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">Revision planner</h1>
        <p className="mt-2 text-sm leading-6 text-[#64748B] sm:text-base">Your plan prioritizes weaker and unassessed topics, with past-paper importance included when available.</p>
      </header>

      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(275px,0.78fr)_minmax(0,1.8fr)]">
        <aside className="min-w-0 space-y-5">
          <section className={PANEL}>
            <div className="mb-4 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-teal-50 text-teal-700"><Sparkles size={19} aria-hidden="true" /></span>
              <div><h2 className="font-semibold text-[#0F172A]">Create a new plan</h2><p className="text-xs text-slate-500">Choose your study time budget.</p></div>
            </div>
            <form onSubmit={generate} className="space-y-4">
              <div className="[&_select]:!min-h-11 [&_select]:!rounded-xl [&_select]:!border-slate-200 [&_select]:!px-4 [&_select]:!text-sm [&_select]:!text-slate-700">
                <SubjectSelect value={subject} onChange={(value) => { setSubject(value); setActionError(''); }} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-slate-700">Days</span>
                  <input type="number" min={1} max={30} value={days} onChange={(event) => setDays(event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-500/10" />
                  <span className="mt-1 block text-[11px] text-slate-400">1–30 days</span>
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-slate-700">Hours / day</span>
                  <input type="number" min={0.5} max={12} step={0.5} value={hours} onChange={(event) => setHours(event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-500/10" />
                  <span className="mt-1 block text-[11px] text-slate-400">0.5–12 hours</span>
                </label>
              </div>
              <InlineError message={actionError} />
              <button type="submit" disabled={!subject || busy || days < 1 || days > 30 || hours < 0.5 || hours > 12} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white transition hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50">
                {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />}
                {busy ? 'Building your schedule…' : 'Generate revision plan'}
              </button>
              {busy && <p className="text-center text-xs text-slate-500" role="status">Prioritizing topics and arranging study sessions…</p>}
            </form>
          </section>

          <section className={PANEL}>
            <div className="mb-3 flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-slate-100 text-slate-600"><CalendarDays size={17} aria-hidden="true" /></span>
              <div><h2 className="font-semibold text-[#0F172A]">Plan history</h2><p className="text-xs text-slate-500">Open a previously created plan.</p></div>
            </div>
            {list.loading && !list.data ? (
              <div className="space-y-2" role="status" aria-label="Loading plan history">{[0, 1, 2].map((item) => <div key={item} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}</div>
            ) : list.error ? (
              <InlineError message={list.error} />
            ) : !plans.length ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Your saved plans will appear here.</p>
            ) : (
              <ul className="max-h-[380px] space-y-2 overflow-y-auto">
                {plans.map((item) => (
                  <li key={item._id}>
                    <button type="button" onClick={() => setActiveId(item._id)} aria-current={item._id === activeId ? 'true' : undefined} className={`w-full rounded-xl border p-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700 ${item._id === activeId ? 'border-teal-200 bg-teal-50/70' : 'border-transparent bg-slate-50 hover:border-slate-200 hover:bg-white'}`}>
                      <span className="block break-words text-sm font-semibold text-slate-800">{item.title}</span>
                      <span className="mt-1 block text-xs text-slate-500">{item.subject} · {fmtDate(item.createdAt)}</span>
                      <span className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200"><span className="block h-full rounded-full bg-teal-600" style={{ width: `${item.progress?.percentage || 0}%` }} /></span>
                        {item.progress?.percentage || 0}% done
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>

        <main className="min-w-0">
          {planLoading ? <Skeleton /> : planError ? (
            <section className={`${PANEL} border-rose-200`} role="alert">
              <h2 className="font-semibold text-[#0F172A]">Plan couldn’t load</h2>
              <p className="mt-1 text-sm text-slate-600">{planError}</p>
              <button type="button" onClick={() => setPlanReload((current) => current + 1)} className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-xl bg-teal-700 px-3 text-sm font-semibold text-white"><RefreshCw size={14} aria-hidden="true" /> Reload plan</button>
            </section>
          ) : !plan ? (
            <section className={`${PANEL} flex min-h-64 flex-col items-center justify-center border-dashed text-center`}>
              <span className="grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal-700"><CalendarDays size={25} aria-hidden="true" /></span>
              <h2 className="mt-4 text-lg font-semibold text-[#0F172A]">No plan selected</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Generate a personalized plan to organize your next revision sessions. A quiz and past-paper analysis can provide extra signals.</p>
              <Link to="/quiz" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-teal-700 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700">Take a diagnostic quiz <ArrowRight size={14} aria-hidden="true" /></Link>
            </section>
          ) : (
            <div className="min-w-0 space-y-4">
              <section className="rounded-3xl bg-gradient-to-br from-[#115E59] to-[#0D9488] p-5 text-white shadow-sm sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-teal-100">{plan.subject} · {plan.days}-day plan</p>
                    <h2 className="mt-1 break-words text-xl font-semibold sm:text-2xl">{plan.title}</h2>
                    <p className="mt-2 text-sm text-teal-50/90">Based on {plan.basedOn?.quizAttempts || 0} quiz attempts{plan.basedOn?.hasPastPaperWeightage ? ' and past-paper weightage' : ' · no past-paper analysis yet'} · {plan.minutesPerDay / 60} h/day</p>
                  </div>
                  <button type="button" onClick={remove} aria-label="Delete plan" className="grid size-10 shrink-0 place-items-center rounded-xl text-teal-50 transition hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><Trash2 size={17} aria-hidden="true" /></button>
                </div>
                <div className="mt-5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-semibold">{percentage}% complete</span>
                    <span className="text-xs text-teal-50">{taskStats.completed} done · {taskStats.remaining} remaining of {taskStats.total} tasks</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuenow={percentage} aria-valuemin={0} aria-valuemax={100} aria-label="Revision plan progress">
                    <div className="h-full rounded-full bg-white transition-[width] duration-300" style={{ width: `${percentage}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-teal-50">{Math.floor(taskStats.minutes / 60)}h {taskStats.minutes % 60}m of unfinished study time remaining</p>
                </div>
              </section>

              {plan.deferredTopics?.length > 0 && (
                <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <h3 className="text-sm font-semibold text-amber-900">Some topics didn’t fit the available time</h3>
                  <p className="mt-1 break-words text-sm leading-6 text-amber-800">{plan.deferredTopics.join(', ')}. Add more days or study hours to include them in a new plan.</p>
                </section>
              )}

              <div className="space-y-4">
                {plan.schedule.map((day, dayIndex) => {
                  const minutes = day.tasks.reduce((sum, task) => sum + task.minutes, 0);
                  const completed = day.tasks.filter((task) => task.completed).length;
                  return (
                    <section key={day.date} className={`${PANEL} min-w-0`}>
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-sm font-bold text-teal-800">{String(dayIndex + 1).padStart(2, '0')}</span>
                          <div>
                            <h3 className="font-semibold text-[#0F172A]">Day {dayIndex + 1}</h3>
                            <p className="text-xs text-slate-500">{fmtDate(day.date)}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 rounded-full bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
                          <Clock3 size={14} className="text-teal-700" aria-hidden="true" /> {minutes} min · {completed}/{day.tasks.length} done
                        </div>
                      </div>
                      {!day.tasks.length ? (
                        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Rest day — no study tasks scheduled.</p>
                      ) : (
                        <ul className="space-y-2.5">
                          {day.tasks.map((task) => (
                            <TaskCard
                              key={task._id}
                              task={task}
                              disabled={Boolean(toggling[task._id])}
                              onToggle={() => toggle(task)}
                            />
                          ))}
                        </ul>
                      )}
                    </section>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
