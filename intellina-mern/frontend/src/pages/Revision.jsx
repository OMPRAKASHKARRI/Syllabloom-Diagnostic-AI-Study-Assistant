import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { revisionApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';
import SubjectSelect from '../components/SubjectSelect';
import { Badge, Button, Card, EmptyState, ErrorState, Field, PageHeader, ProgressBar, Spinner } from '../components/ui';
import { ACTIVITY_LABEL, fmtDate } from '../utils/format';

export default function Revision() {
  const toast = useToast();
  const [subject, setSubject] = useState('');
  const [days, setDays] = useState(7);
  const [hours, setHours] = useState(2);
  const [busy, setBusy] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const [plan, setPlan] = useState(null);
  const list = useAsync(() => revisionApi.list(), []);
  const plans = list.data?.plans || [];

  useEffect(() => { if (!activeId && plans.length) setActiveId(plans[0]._id); }, [plans, activeId]);
  useEffect(() => {
    if (!activeId) { setPlan(null); return; }
    revisionApi.get(activeId).then((r) => setPlan(r.plan)).catch((e) => toast.error(errorMessage(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  const generate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { const r = await revisionApi.generate({ topicMapId: subject, days: Number(days), hoursPerDay: Number(hours) }); setPlan(r.plan); setActiveId(r.plan._id); await list.reload(true); toast.success('Revision plan created'); } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };
  const toggle = async (task) => {
    const prev = plan;
    setPlan({ ...plan, schedule: plan.schedule.map((d) => ({ ...d, tasks: d.tasks.map((t) => (t._id === task._id ? { ...t, completed: !t.completed } : t)) })) });
    try { const r = await revisionApi.toggleTask(plan._id, task._id, !task.completed); setPlan(r.plan); list.reload(true); } catch (e) { setPlan(prev); toast.error(errorMessage(e)); }
  };
  const remove = async () => {
    if (!window.confirm('Delete this plan?')) return;
    try { await revisionApi.remove(plan._id); setActiveId(null); setPlan(null); await list.reload(true); } catch (e) { toast.error(errorMessage(e)); }
  };

  return (
    <>
      <PageHeader title="Revision planner" description="Weak topics and topics that carry more past-paper marks come first. Topics you haven’t been quizzed on are treated as unknown, not as strong." />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Card>
            <form onSubmit={generate} className="space-y-3">
              <h2 className="font-serif text-lg font-semibold">New plan</h2>
              <SubjectSelect value={subject} onChange={setSubject} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Days"><input className="field" type="number" min={1} max={30} value={days} onChange={(e) => setDays(e.target.value)} /></Field>
                <Field label="Hours per day"><input className="field" type="number" min={0.5} max={12} step={0.5} value={hours} onChange={(e) => setHours(e.target.value)} /></Field>
              </div>
              <Button type="submit" loading={busy} disabled={!subject} className="w-full">Generate plan</Button>
            </form>
          </Card>
          <Card>
            <h2 className="mb-2 font-serif text-lg font-semibold">History</h2>
            {list.loading ? <Spinner /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : !plans.length ? <p className="text-sm text-ink-500">No plans yet.</p> : (
              <ul className="space-y-1">{plans.map((p) => (
                <li key={p._id}><button onClick={() => setActiveId(p._id)} className={`w-full rounded-md p-2 text-left text-sm ${p._id === activeId ? 'bg-brand-50' : 'hover:bg-ink-100'}`}>
                  <span className="block truncate font-medium">{p.title}</span><span className="text-xs text-ink-500">{fmtDate(p.createdAt)} · {p.progress.percentage}% done</span></button></li>))}</ul>
            )}
          </Card>
        </div>
        <div className="lg:col-span-2">
          {!plan ? <EmptyState title="No plan selected" description="Generate a plan for a subject. For the best result, take a quiz and run a past-paper analysis first." action={<Link to="/quiz"><Button variant="secondary">Take a quiz</Button></Link>} /> : (
            <div className="space-y-4">
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-serif text-lg font-semibold">{plan.title}</h2><Button size="sm" variant="ghost" onClick={remove} aria-label="Delete plan"><Trash2 size={15} /></Button></div>
                <p className="mb-2 text-sm text-ink-500">Based on {plan.basedOn.quizAttempts} quiz attempt{plan.basedOn.quizAttempts === 1 ? '' : 's'}{plan.basedOn.hasPastPaperWeightage ? ' and past-paper weightage' : ' (no past-paper analysis yet)'} · {plan.minutesPerDay / 60} h/day</p>
                <ProgressBar value={plan.progress.percentage} label="Plan progress" />
                <p className="mt-1 text-xs text-ink-500">{plan.progress.completed} of {plan.progress.total} tasks done</p>
                {plan.deferredTopics?.length > 0 && <p className="mt-2 text-xs text-medium-700">Didn’t fit in the time available: {plan.deferredTopics.join(', ')}. Add days or hours to include them.</p>}
              </Card>
              {plan.schedule.map((d, di) => (
                <Card key={d.date}>
                  <h3 className="mb-2 font-medium">Day {di + 1} <span className="text-sm font-normal text-ink-500">· {fmtDate(d.date)} · {d.tasks.reduce((s, t) => s + t.minutes, 0)} min</span></h3>
                  {!d.tasks.length ? <p className="text-sm text-ink-500">Rest day.</p> : (
                    <ul className="space-y-2">{d.tasks.map((t) => (
                      <li key={t._id} className="flex items-start gap-3 rounded-md border border-ink-100 p-3">
                        <input type="checkbox" className="mt-1" checked={t.completed} onChange={() => toggle(t)} aria-label={`Mark ${t.topic} done`} />
                        <div className={`min-w-0 flex-1 text-sm ${t.completed ? 'text-ink-400 line-through' : ''}`}>
                          <p className="font-medium">{t.topic}</p>
                          <p className="text-ink-500">{ACTIVITY_LABEL[t.activity]} · {t.minutes} min · {t.unit}</p>
                          {t.focusConcepts?.length > 0 && <p className="text-xs text-ink-600">Focus on: {t.focusConcepts.join('; ')}</p>}
                        </div>
                        <Badge tone={t.category}>{t.category}</Badge>
                      </li>))}</ul>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
