import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Layers3,
  Loader2,
  RefreshCw,
  Target,
} from 'lucide-react';
import { gapApi, pastPaperApi, topicMapApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';

const PANEL = 'rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6';

function PageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading topic map" aria-busy="true">
      <span className="sr-only">Loading topic map…</span>
      <div className="h-24 animate-pulse rounded-3xl bg-slate-200/70" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />)}
      </div>
      <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-16 animate-pulse rounded-2xl bg-slate-100" />)}
      </div>
    </div>
  );
}

function PageError({ title, message, onRetry }) {
  return (
    <section className={`${PANEL} border-rose-200`} role="alert">
      <div className="flex items-start gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertCircle size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-[#0F172A]">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">{message}</p>
          {onRetry && (
            <button type="button" onClick={() => onRetry()} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
              <RefreshCw size={15} aria-hidden="true" /> Try again
            </button>
          )}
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
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}>
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-[#0F172A]">{value}</p>
      {hint && <p className="mt-1 text-xs leading-5 text-slate-500">{hint}</p>}
    </article>
  );
}

function TopicProgress({ result }) {
  if (!result || !Number.isFinite(result.percentage)) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
        <Target size={13} aria-hidden="true" /> Not assessed
      </span>
    );
  }

  const tone = {
    strong: 'text-emerald-700 bg-emerald-50',
    medium: 'text-amber-700 bg-amber-50',
    weak: 'text-rose-700 bg-rose-50',
  }[result.classification] || 'text-slate-700 bg-slate-100';
  const fill = {
    strong: 'bg-emerald-500',
    medium: 'bg-amber-500',
    weak: 'bg-rose-500',
  }[result.classification] || 'bg-slate-500';

  return (
    <div className="flex w-full min-w-28 max-w-36 shrink-0 items-center gap-2" aria-label={`${result.percentage}% quiz score`}>
      <div className="h-2 min-w-12 flex-1 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.max(0, Math.min(100, result.percentage))} aria-valuemin={0} aria-valuemax={100} aria-label="Topic quiz score">
        <div className={`h-full rounded-full ${fill}`} style={{ width: `${Math.max(0, Math.min(100, result.percentage))}%` }} />
      </div>
      <span className={`rounded-lg px-2 py-1 text-xs font-semibold ${tone}`}>{result.percentage}%</span>
    </div>
  );
}

export default function TopicMap() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const requestedMapId = searchParams.get('topicMapId');
  const [subject, setSubject] = useState('');
  const [open, setOpen] = useState({});
  const [busy, setBusy] = useState(false);

  const mapsState = useAsync(async () => {
    try {
      const response = await topicMapApi.list();
      if (!Array.isArray(response?.topicMaps) || response.topicMaps.some((map) => !map || typeof map._id !== 'string')) {
        throw new Error('The server returned an invalid topic map list. Please try again.');
      }
      return response.topicMaps;
    } catch (requestError) {
      if (import.meta.env.DEV) console.error('[TopicMap] Failed to load topic maps:', requestError);
      throw requestError;
    }
  }, []);
  const topicMaps = mapsState.data || [];

  useEffect(() => {
    if (mapsState.loading || mapsState.error) return;
    if (!topicMaps.some((map) => map._id === subject)) {
      setSubject(topicMaps.find((map) => map._id === requestedMapId)?._id || topicMaps[0]?._id || '');
      setOpen({});
    }
  }, [mapsState.loading, mapsState.error, topicMaps, subject, requestedMapId]);

  const mapState = useAsync(async () => {
    if (!subject) return null;
    try {
      const response = await topicMapApi.get(subject);
      if (!response?.topicMap || !Array.isArray(response.topicMap.topics)) {
        throw new Error('The server returned an incomplete topic map. Please try again.');
      }
      return { subjectId: subject, map: response.topicMap };
    } catch (requestError) {
      if (import.meta.env.DEV) console.error('[TopicMap] Failed to load the selected topic map:', requestError);
      throw requestError;
    }
  }, [subject]);

  const analysisState = useAsync(async () => {
    if (!subject) return null;
    try {
      const response = await pastPaperApi.list(subject);
      if (!Array.isArray(response?.analyses)) {
        throw new Error('The server returned an invalid past-paper analysis response.');
      }
      return { subjectId: subject, analysis: response.analyses[0] || null };
    } catch (requestError) {
      if (import.meta.env.DEV) console.error('[TopicMap] Failed to load past-paper weightage:', requestError);
      throw requestError;
    }
  }, [subject]);

  const assessmentState = useAsync(async () => {
    if (!subject) return null;
    const response = await gapApi.cumulative(subject);
    if (!Array.isArray(response?.topics) || !Number.isFinite(response.attemptCount)) {
      throw new Error('The server returned an invalid quiz progress response.');
    }
    return { subjectId: subject, ...response };
  }, [subject]);

  const map = mapState.data?.subjectId === subject ? mapState.data.map : null;
  const topics = Array.isArray(map?.topics) ? map.topics : [];
  const units = topics.map((unit, index) => ({
    name: typeof unit?.name === 'string' && unit.name.trim() ? unit.name : `Unit ${index + 1}`,
    subtopics: Array.isArray(unit?.subtopics) ? unit.subtopics.filter((item) => typeof item === 'string') : [],
  }));
  const totalTopics = units.reduce((count, unit) => count + unit.subtopics.length, 0);
  const assessment = assessmentState.data?.subjectId === subject ? assessmentState.data : null;
  const selectedAnalysis = analysisState.data?.subjectId === subject ? analysisState.data.analysis : null;
  const quizTopics = Array.isArray(assessment?.topics) ? assessment.topics : [];
  const resultByTopic = useMemo(() => new Map(
    quizTopics.map((result) => [`${result.unit}||${result.topic}`, result]),
  ), [quizTopics]);
  const assessedCount = units.reduce((count, unit) => (
    count + unit.subtopics.filter((topic) => {
      const result = resultByTopic.get(`${unit.name}||${topic}`);
      return result && Number.isFinite(result.percentage);
    }).length
  ), 0);
  const unitStats = Array.isArray(selectedAnalysis?.unitStats) ? selectedAnalysis.unitStats : [];
  const getUnitWeight = (unit) => unitStats.find((item) => item?.unit === unit);

  const regenerate = async () => {
    if (!map?.document?._id) return;
    if (!window.confirm('Regenerate the topic map from the syllabus? Past-paper analysis for this subject will need to be re-run.')) return;
    setBusy(true);
    try {
      await topicMapApi.generate(map.document._id);
      toast.success('Topic map regenerated');
      mapState.reload();
      analysisState.reload();
      assessmentState.reload();
    } catch (requestError) {
      if (import.meta.env.DEV) console.error('[TopicMap] Failed to regenerate the topic map:', requestError);
      toast.error(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (index) => setOpen((current) => ({ ...current, [index]: !current[index] }));

  return (
    <div className="min-w-0 space-y-6 font-landing">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <p className="mb-2 text-sm font-semibold text-teal-700">Organize your syllabus</p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">Topic map</h1>
          <p className="mt-2 text-sm leading-6 text-[#64748B] sm:text-base">
            Explore the units and topics extracted from your syllabus. Quiz results and past-paper weightage are shown as separate learning signals.
          </p>
        </div>
        {map?.document?._id && !map.demoKey && (
          <button type="button" onClick={regenerate} disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60">
            {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <RefreshCw size={16} aria-hidden="true" />}
            {busy ? 'Regenerating…' : 'Regenerate topic map'}
          </button>
        )}
      </header>

      {mapsState.loading ? <PageSkeleton /> : mapsState.error ? (
        <PageError title="Topic maps couldn’t load" message={mapsState.error} onRetry={mapsState.reload} />
      ) : !topicMaps.length ? (
        <section className={`${PANEL} flex flex-col items-center border-dashed py-12 text-center`}>
          <span className="grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal-700"><Layers3 size={25} aria-hidden="true" /></span>
          <h2 className="mt-4 text-lg font-semibold text-[#0F172A]">No topic map yet</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Upload a syllabus to build a structured map of its units and topics.</p>
          <Link to="/documents/upload" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
            <FileText size={16} aria-hidden="true" /> Upload a syllabus <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </section>
      ) : (
        <>
          <section className={`${PANEL} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`} aria-label="Select a subject">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[#0F172A]">Your syllabus</h2>
              <p className="mt-1 text-sm text-slate-500">Choose a subject to view its extracted units and learning progress.</p>
            </div>
            <label className="block w-full sm:max-w-sm">
              <span className="sr-only">Subject</span>
              <select value={subject} onChange={(event) => { setSubject(event.target.value); setOpen({}); }} className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 outline-none transition hover:border-slate-300 focus:border-teal-600 focus:ring-4 focus:ring-teal-500/10">
                {topicMaps.map((item) => <option key={item._id} value={item._id}>{item.subject || 'Untitled subject'}</option>)}
              </select>
            </label>
          </section>

          {mapState.loading ? <PageSkeleton /> : mapState.error ? (
            <PageError title="Selected topic map couldn’t load" message={mapState.error} onRetry={mapState.reload} />
          ) : !map ? (
            <PageError title="Topic map not found" message="The selected topic map is unavailable. Try selecting another subject or reload your topic maps." onRetry={mapsState.reload} />
          ) : (
            <>
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-teal-100 bg-gradient-to-r from-teal-50 via-white to-cyan-50 p-5 sm:p-6">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-teal-800">Selected syllabus</p>
                  <h2 className="mt-1 break-words text-xl font-semibold text-[#0F172A] sm:text-2xl">{map.subject || 'Untitled subject'}</h2>
                  <p className="mt-1 flex items-start gap-1.5 break-words text-xs leading-5 text-slate-500">
                    <FileText size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                    From {map.document?.originalName || 'syllabus'}
                  </p>
                </div>
                <Link to="/past-papers" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-3 text-sm font-semibold text-teal-700 shadow-sm ring-1 ring-teal-100 transition hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                  View past-paper analysis <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </section>

              <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Topic map summary">
                <SummaryCard label="Syllabus units" value={units.length} icon={Layers3} tone="bg-violet-50 text-violet-700" />
                <SummaryCard label="Topics" value={totalTopics} icon={BookOpen} tone="bg-cyan-50 text-cyan-700" />
                <SummaryCard
                  label="Quiz-assessed"
                  value={assessmentState.loading || !assessment ? '…' : assessedCount}
                  hint={totalTopics ? `of ${totalTopics} syllabus topics` : 'No topics listed'}
                  icon={Target}
                  tone="bg-emerald-50 text-emerald-700"
                />
                <SummaryCard
                  label="Quiz attempts"
                  value={assessmentState.loading || !assessment ? '…' : assessment.attemptCount ?? 0}
                  hint="For this subject"
                  icon={ClipboardCheck}
                  tone="bg-amber-50 text-amber-700"
                />
              </section>

              {assessmentState.error && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900" role="status">
                  Quiz progress couldn’t be loaded: {assessmentState.error}
                </div>
              )}
              {analysisState.error && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900" role="status">
                  Past-paper weightage couldn’t be loaded: {analysisState.error}
                </div>
              )}

              {!units.length ? (
                <section className={`${PANEL} border-dashed text-center`}>
                  <BookOpen size={24} className="mx-auto text-slate-400" aria-hidden="true" />
                  <h2 className="mt-3 font-semibold text-slate-800">No units or topics found</h2>
                  <p className="mt-1 text-sm leading-6 text-slate-500">This syllabus did not produce any units. You can try regenerating the topic map.</p>
                </section>
              ) : (
                <section className="space-y-3" aria-label="Syllabus units">
                  <div className="flex flex-wrap items-end justify-between gap-2 px-1">
                    <div>
                      <h2 className="text-lg font-semibold text-[#0F172A]">Units and topics</h2>
                      <p className="mt-1 text-sm text-slate-500">Expand a unit to review its topics and any available quiz scores.</p>
                    </div>
                    {analysisState.loading ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-500" role="status"><Loader2 size={14} className="animate-spin" aria-hidden="true" /> Loading paper weightage</span>
                    ) : selectedAnalysis && (
                      <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                        Paper weightage · {selectedAnalysis.basis === 'marks' ? 'marks' : 'question-frequency estimate'}
                      </span>
                    )}
                  </div>

                  {units.map((unit, index) => {
                    const unitWeight = getUnitWeight(unit.name);
                    return (
                      <article key={`${unit.name}-${index}`} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                        <h3>
                          <button
                            type="button"
                            onClick={() => toggle(index)}
                            aria-expanded={!!open[index]}
                            aria-controls={`topic-unit-${index}`}
                            className="flex min-h-[76px] w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-700 sm:px-5"
                          >
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
                              <Layers3 size={19} aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block break-words font-semibold text-slate-900">{unit.name}</span>
                              <span className="mt-1 block text-xs text-slate-500">{unit.subtopics.length} {unit.subtopics.length === 1 ? 'topic' : 'topics'}</span>
                            </span>
                            {unitWeight && Number.isFinite(unitWeight.weightage) && (
                              <span className="hidden shrink-0 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 sm:inline-flex">
                                {unitWeight.weightage}% paper weight
                              </span>
                            )}
                            {open[index] ? <ChevronDown size={18} className="shrink-0 text-slate-400" aria-hidden="true" /> : <ChevronRight size={18} className="shrink-0 text-slate-400" aria-hidden="true" />}
                          </button>
                        </h3>
                        {open[index] && (
                          <div id={`topic-unit-${index}`} className="border-t border-slate-100 bg-slate-50/60 p-4 sm:p-5">
                            {unitWeight && Number.isFinite(unitWeight.weightage) && (
                              <p className="mb-3 inline-flex rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 sm:hidden">
                                {unitWeight.weightage}% paper weight
                              </p>
                            )}
                            {unit.subtopics.length ? (
                              <ul className="grid gap-2 md:grid-cols-2">
                                {unit.subtopics.map((topic, topicIndex) => {
                                  const result = resultByTopic.get(`${unit.name}||${topic}`);
                                  return (
                                    <li key={`${topic}-${topicIndex}`} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5">
                                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-cyan-50 text-cyan-700">
                                        <BookOpen size={16} aria-hidden="true" />
                                      </span>
                                      <span className="min-w-0 flex-1 break-words text-sm font-medium leading-5 text-slate-800">{topic}</span>
                                      <TopicProgress result={result} />
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : (
                              <p className="rounded-xl border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500">No topics listed for this unit.</p>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </section>
              )}

              <section className={`${PANEL} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
                <div>
                  <h2 className="font-semibold text-[#0F172A]">Build topic mastery</h2>
                  <p className="mt-1 text-sm text-slate-500">Complete a quiz to record scores for topics in this syllabus.</p>
                </div>
                <Link to="/quiz" className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-teal-700 transition hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                  View diagnostic quizzes <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
