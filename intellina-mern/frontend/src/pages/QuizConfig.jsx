import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Clock3,
  FileQuestion,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { quizApi, topicMapApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';
import SubjectSelect from '../components/SubjectSelect';
import { fmtDate, pct } from '../utils/format';

const PANEL = 'rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6';

function Skeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading quiz setup" aria-busy="true">
      <span className="sr-only">Loading quiz setup…</span>
      <div className="h-16 animate-pulse rounded-3xl bg-slate-200/70" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(270px,0.8fr)]">
        <div className="h-96 animate-pulse rounded-3xl bg-slate-200/70" />
        <div className="h-96 animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    </div>
  );
}

export default function QuizConfig() {
  const toast = useToast();
  const navigate = useNavigate();
  const [subject, setSubject] = useState('');
  const [picked, setPicked] = useState(new Set());
  const [difficulty, setDifficulty] = useState('mixed');
  const [num, setNum] = useState(8);
  const [qtype, setQtype] = useState('mixed');
  const [busy, setBusy] = useState(false);
  const map = useAsync(async () => {
    if (!subject) return null;
    const response = await topicMapApi.get(subject);
    if (!response?.topicMap || !Array.isArray(response.topicMap.topics)) {
      throw new Error('The server returned an invalid topic map. Please try again.');
    }
    return { subjectId: subject, topicMap: response.topicMap };
  }, [subject]);
  const history = useAsync(() => quizApi.list(), []);
  const mapMatchesSubject = map.data?.subjectId === subject;
  const topicMap = mapMatchesSubject ? map.data.topicMap : null;
  const topics = topicMap?.topics || [];
  const leaves = (unit) => (Array.isArray(unit.subtopics) && unit.subtopics.length ? unit.subtopics : [unit.name]);
  const allTopics = useMemo(() => topics.flatMap((unit) => leaves(unit)), [topics]);
  const count = [...picked].filter((topic) => allTopics.includes(topic)).length;

  const toggle = (name) => setPicked((current) => {
    const next = new Set(current);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    return next;
  });
  const toggleUnit = (unit) => setPicked((current) => {
    const next = new Set(current);
    const unitLeaves = leaves(unit);
    const allSelected = unitLeaves.every((leaf) => next.has(leaf));
    unitLeaves.forEach((leaf) => (allSelected ? next.delete(leaf) : next.add(leaf)));
    return next;
  });
  const selectAll = () => setPicked(new Set(allTopics));
  const clearAll = () => setPicked(new Set());

  const generate = async (event) => {
    event.preventDefault();
    if (!topicMap || !count || Number(num) < 1 || Number(num) > 20 || busy) return;
    setBusy(true);
    try {
      const response = await quizApi.generate({
        topicMapId: subject,
        topics: [...picked].filter((topic) => allTopics.includes(topic)),
        difficulty,
        numQuestions: Number(num),
        questionType: qtype,
      });
      response.quiz.warnings?.forEach((warning) => toast.info(warning));
      navigate(`/quiz/${response.quiz._id}`);
    } catch (requestError) {
      toast.error(errorMessage(requestError));
      setBusy(false);
    }
  };

  const quizzes = history.data?.quizzes || [];

  return (
    <div className="min-w-0 space-y-6 font-landing">
      <header className="max-w-3xl">
        <p className="mb-2 text-sm font-semibold text-teal-700">Practice with purpose</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">Diagnostic quiz</h1>
        <p className="mt-2 text-sm leading-6 text-[#64748B] sm:text-base">Choose a subject and topics. Your quiz questions are generated from your syllabus and available study resources.</p>
      </header>

      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(270px,0.8fr)]">
        <form onSubmit={generate} className="min-w-0 space-y-5">
          <section className={PANEL}>
            <div className="mb-4">
              <span className="grid size-10 place-items-center rounded-xl bg-teal-50 text-teal-700"><BookOpen size={19} aria-hidden="true" /></span>
              <h2 className="mt-3 text-lg font-semibold text-[#0F172A]">Build your practice set</h2>
              <p className="mt-1 text-sm text-slate-500">Select the syllabus topics you want to test.</p>
            </div>
            <label className="block max-w-sm">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Subject</span>
              <div className="[&_select]:!min-h-11 [&_select]:!rounded-xl [&_select]:!border-slate-200 [&_select]:!px-4 [&_select]:!text-sm [&_select]:!text-slate-700">
                <SubjectSelect value={subject} onChange={(value) => { setSubject(value); setPicked(new Set()); }} />
              </div>
            </label>

            {map.error && subject && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">
                <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <div className="flex-1">{map.error}<button type="button" onClick={() => map.reload()} className="ml-2 font-semibold underline">Try again</button></div>
              </div>
            )}

            {!subject ? (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                <p className="text-sm font-semibold text-slate-800">Choose a subject to get started</p>
                <p className="mt-1 text-sm text-slate-500">Your syllabus topics will appear here.</p>
              </div>
            ) : map.loading || !mapMatchesSubject ? (
              <div className="mt-5 space-y-3" role="status" aria-label="Loading syllabus topics">
                {[0, 1, 2, 3].map((item) => <div key={item} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}
              </div>
            ) : topicMap && (
              <div className="mt-5">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800">Topics <span className="ml-1 rounded-full bg-teal-50 px-2 py-0.5 text-xs text-teal-800">{count} selected</span></h3>
                    <p className="mt-1 text-xs text-slate-500">{allTopics.length} topics in {topicMap.subject || 'this subject'} syllabus</p>
                  </div>
                  <div className="flex gap-3 text-xs font-semibold">
                    <button type="button" className="text-teal-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700" onClick={selectAll}>Select all</button>
                    <button type="button" className="text-slate-500 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700" onClick={clearAll}>Clear</button>
                  </div>
                </div>
                {topics.length ? (
                  <div className="max-h-[440px] space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
                    {topics.map((unit, unitIndex) => {
                      const unitLeaves = leaves(unit);
                      const allSelected = unitLeaves.every((leaf) => picked.has(leaf));
                      const partiallySelected = unitLeaves.some((leaf) => picked.has(leaf));
                      return (
                        <fieldset key={`${unit.name}-${unitIndex}`} className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
                          <label className="flex min-h-8 items-start gap-3 text-sm font-semibold text-slate-800">
                            <input
                              type="checkbox"
                              checked={allSelected}
                              ref={(element) => { if (element) element.indeterminate = partiallySelected && !allSelected; }}
                              onChange={() => toggleUnit(unit)}
                              className="mt-0.5 size-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                            />
                            <span className="break-words">{unit.name}</span>
                            <span className="ml-auto shrink-0 text-xs font-normal text-slate-400">{unitLeaves.length}</span>
                          </label>
                          {unit.subtopics?.length > 0 && (
                            <div className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2">
                              {unit.subtopics.map((topic, topicIndex) => (
                                <label key={`${topic}-${topicIndex}`} className={`flex min-h-10 items-start gap-2.5 rounded-lg px-2.5 py-2 text-sm transition ${picked.has(topic) ? 'bg-teal-50 text-teal-900' : 'text-slate-600 hover:bg-slate-50'}`}>
                                  <input type="checkbox" checked={picked.has(topic)} onChange={() => toggle(topic)} className="mt-0.5 size-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600" />
                                  <span className="break-words leading-5">{topic}</span>
                                </label>
                              ))}
                            </div>
                          )}
                        </fieldset>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">No topics are available in this syllabus yet.</p>
                )}
              </div>
            )}
          </section>

          <section className={`${PANEL} space-y-4`}>
            <div>
              <h2 className="text-lg font-semibold text-[#0F172A]">Quiz format</h2>
              <p className="mt-1 text-sm text-slate-500">Choose the length and style that work for your practice session.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-slate-700">Difficulty</span>
                <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-500/10">
                  {['mixed', 'easy', 'medium', 'hard'].map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
                </select>
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-slate-700">Question types</span>
                <select value={qtype} onChange={(event) => setQtype(event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-500/10">
                  <option value="mixed">Multiple choice + short answer</option>
                  <option value="mcq">Multiple choice only</option>
                  <option value="short">Short answer only</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-slate-700">Number of questions</span>
                <span className="relative block">
                  <input type="number" min={1} max={20} value={num} onChange={(event) => setNum(event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 pr-10 text-sm text-slate-700 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-500/10" />
                  <FileQuestion size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                </span>
                <span className="mt-1 block text-xs text-slate-400">Choose between 1 and 20</span>
              </label>
            </div>
          </section>

          <button type="submit" disabled={!count || !topicMap || busy || num < 1 || num > 20} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-52">
            {busy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <Sparkles size={17} aria-hidden="true" />}
            {busy ? 'Writing your quiz…' : 'Generate quiz'}
            {!busy && <ArrowRight size={16} aria-hidden="true" />}
          </button>
        </form>

        <aside className={`${PANEL} h-fit lg:sticky lg:top-6`}>
          <div className="mb-4 flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-violet-50 text-violet-700"><Clock3 size={19} aria-hidden="true" /></span>
            <div>
              <h2 className="text-lg font-semibold text-[#0F172A]">Quiz history</h2>
              <p className="text-xs text-slate-500">Continue or review earlier quizzes.</p>
            </div>
          </div>
          {history.loading && !history.data ? (
            <div className="space-y-2" role="status" aria-label="Loading quiz history">{[0, 1, 2, 3].map((item) => <div key={item} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}</div>
          ) : history.error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">
              <p>{history.error}</p>
              <button type="button" onClick={() => history.reload()} className="mt-2 font-semibold underline">Try again</button>
            </div>
          ) : !history.data?.quizzes?.length ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
              <ClipboardCheck size={22} className="mx-auto text-slate-400" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-slate-700">No quizzes yet</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">Your completed and in-progress quizzes will appear here.</p>
            </div>
          ) : (
            <ul className="max-h-[640px] divide-y divide-slate-100 overflow-y-auto">
              {history.data.quizzes.slice(0, 30).map((quiz) => (
                <li key={quiz._id} className="flex min-w-0 items-center gap-3 py-3 first:pt-0">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-500"><ClipboardCheck size={16} aria-hidden="true" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-800">{quiz.subject}</p>
                    <p className="mt-1 text-xs text-slate-500">{fmtDate(quiz.createdAt)} · {quiz.questionCount} questions · {quiz.difficulty}</p>
                  </div>
                  {quiz.attemptId
                    ? <Link className="shrink-0 rounded-lg bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700" to={`/quiz/results/${quiz.attemptId}`}>{pct(quiz.percentage)}</Link>
                    : <Link className="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700" to={`/quiz/${quiz._id}`}>Continue</Link>}
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
