import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MinusCircle,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { quizApi } from '../api';
import useAsync from '../hooks/useAsync';
import { fmtDateTime, pct } from '../utils/format';
import { classify } from '../utils/level';

const PANEL = 'rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6';

function MasterySummary({ levels }) {
  const total = levels.weak + levels.medium + levels.strong;
  const segments = [
    { key: 'weak', label: 'Needs practice', value: levels.weak, color: '#EF4444', tone: 'bg-rose-50 text-rose-700' },
    { key: 'medium', label: 'Developing', value: levels.medium, color: '#F59E0B', tone: 'bg-amber-50 text-amber-800' },
    { key: 'strong', label: 'Strong', value: levels.strong, color: '#22C55E', tone: 'bg-emerald-50 text-emerald-700' },
  ];
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${levels.weak} weak, ${levels.medium} developing, ${levels.strong} strong topics`}>
        {segments.map((segment) => segment.value > 0 && <span key={segment.key} style={{ width: `${segment.value / total * 100}%`, backgroundColor: segment.color }} />)}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {segments.map((segment) => (
          <div key={segment.key} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
            <span className="truncate text-xs font-medium text-slate-600">{segment.label}</span>
            <span className={`rounded-lg px-2 py-1 text-xs font-semibold ${segment.tone}`}>{segment.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TopicResult({ topic }) {
  const level = classify(topic.percentage);
  const colors = {
    weak: { bar: '#EF4444', label: 'bg-rose-50 text-rose-700' },
    medium: { bar: '#F59E0B', label: 'bg-amber-50 text-amber-800' },
    strong: { bar: '#22C55E', label: 'bg-emerald-50 text-emerald-700' },
  }[level];
  return (
    <li className="rounded-2xl border border-slate-200/80 bg-white p-4">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold text-slate-800">{topic.topic}</p>
          <p className="mt-1 break-words text-xs text-slate-500">{topic.unit}</p>
        </div>
        <span className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${colors.label}`}>{pct(topic.percentage)}</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.max(0, Math.min(100, topic.percentage))} aria-valuemin={0} aria-valuemax={100} aria-label={`${topic.topic} score`}>
        <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, topic.percentage))}%`, backgroundColor: colors.bar }} />
      </div>
      <p className="mt-2 text-xs text-slate-500">{topic.score}/{topic.maxMarks} marks</p>
    </li>
  );
}

function QuestionReview({ result, index }) {
  const unanswered = !result.userAnswer?.trim();
  const correct = Boolean(result.isCorrect);
  const partial = !unanswered && !correct && result.score > 0;
  const status = unanswered
    ? { label: 'Unanswered', Icon: MinusCircle, tone: 'border-slate-200 bg-slate-50 text-slate-600' }
    : correct
      ? { label: 'Correct', Icon: CheckCircle2, tone: 'border-emerald-200 bg-emerald-50 text-emerald-800' }
      : partial
        ? { label: 'Partially correct', Icon: MinusCircle, tone: 'border-amber-200 bg-amber-50 text-amber-900' }
        : { label: 'Incorrect', Icon: XCircle, tone: 'border-rose-200 bg-rose-50 text-rose-800' };
  const Icon = status.Icon;

  return (
    <article className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-4 sm:px-5">
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${status.tone}`}>
          <Icon size={14} aria-hidden="true" /> {status.label}
        </span>
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Question {index + 1}</span>
        <span className="min-w-0 max-w-full truncate rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">{result.topic}</span>
        {result.unit && <span className="min-w-0 break-words text-xs text-slate-500">{result.unit}</span>}
        <span className="ml-auto shrink-0 text-sm font-semibold text-slate-700">{result.score}/{result.maxMarks}</span>
      </div>
      <div className="p-4 sm:p-5">
        <h3 className="break-words text-base font-semibold leading-7 text-slate-900">{result.question}</h3>
        <dl className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="min-w-0 rounded-2xl bg-slate-50 p-4">
            <dt className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Your answer</dt>
            <dd className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{result.userAnswer || <span className="italic text-slate-400">No answer provided</span>}</dd>
          </div>
          <div className="min-w-0 rounded-2xl bg-teal-50/60 p-4">
            <dt className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-teal-800">{result.type === 'mcq' ? 'Correct answer' : 'Model answer'}</dt>
            <dd className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{result.correctAnswer}</dd>
          </div>
        </dl>
        {result.feedback && <p className="mt-4 break-words text-sm leading-6 text-slate-700"><span className="font-semibold">Feedback:</span> {result.feedback}</p>}
        {result.explanation && <p className="mt-2 break-words text-sm leading-6 text-slate-600"><span className="font-semibold text-slate-700">Explanation:</span> {result.explanation}</p>}
        {result.strengths?.length > 0 && <p className="mt-2 break-words text-sm leading-6 text-emerald-800"><span className="font-semibold">Strengths:</span> {result.strengths.join('; ')}</p>}
        {result.missingConcepts?.length > 0 && <p className="mt-2 break-words text-sm leading-6 text-rose-800"><span className="font-semibold">Review these concepts:</span> {result.missingConcepts.join('; ')}</p>}
        {result.suggestedImprovements?.length > 0 && <p className="mt-2 break-words text-sm leading-6 text-slate-700"><span className="font-semibold">To improve:</span> {result.suggestedImprovements.join('; ')}</p>}
      </div>
    </article>
  );
}

export default function QuizResults() {
  const { attemptId } = useParams();
  const { data, loading, error, reload } = useAsync(() => quizApi.attempt(attemptId), [attemptId]);

  if (loading) {
    return (
      <div className="space-y-5" role="status" aria-label="Loading quiz results" aria-busy="true">
        <span className="sr-only">Loading quiz results…</span>
        <div className="h-20 animate-pulse rounded-3xl bg-slate-200/70" />
        <div className="grid gap-5 lg:grid-cols-3"><div className="h-60 animate-pulse rounded-3xl bg-slate-200/70" /><div className="h-60 animate-pulse rounded-3xl bg-slate-200/70 lg:col-span-2" /></div>
        <div className="h-80 animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    );
  }
  if (error) {
    return (
      <section className={`${PANEL} border-rose-200`} role="alert">
        <h1 className="text-xl font-semibold text-[#0F172A]">Results couldn’t load</h1>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
        <button type="button" onClick={() => reload()} className="mt-4 min-h-10 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#115E59]">Try again</button>
      </section>
    );
  }

  const response = data || {};
  const attempt = response.attempt;
  const topics = attempt.topicPerformance || [];
  const results = attempt.results || [];
  const levels = { weak: 0, medium: 0, strong: 0 };
  topics.forEach((topic) => { levels[classify(topic.percentage)] += 1; });
  const scoreTone = {
    weak: 'text-rose-200',
    medium: 'text-amber-200',
    strong: 'text-emerald-200',
  }[classify(attempt.percentage)];

  return (
    <div className="min-w-0 space-y-6 font-landing">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link to="/quiz" className="inline-flex min-h-8 items-center gap-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"><ArrowLeft size={14} aria-hidden="true" /> Quiz history</Link>
          <p className="mt-2 text-sm font-semibold text-teal-700">Practice review</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">Quiz results</h1>
          <p className="mt-2 text-sm text-slate-500">{attempt.subject} · {fmtDateTime(attempt.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {response.gapReportId && <Link to={`/gap-report/${response.gapReportId}`} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"><Target size={16} aria-hidden="true" /> Learning gap report</Link>}
          <Link to="/quiz" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0D9488] px-3 text-sm font-semibold text-white hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"><ArrowRight size={16} aria-hidden="true" /> New quiz</Link>
        </div>
      </header>

      <section className="grid min-w-0 gap-5 lg:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.6fr)]">
        <article className="rounded-3xl bg-gradient-to-br from-[#115E59] to-[#0D9488] p-6 text-white shadow-sm sm:p-7">
          <div className="flex items-center gap-2 text-sm font-semibold text-teal-50"><TrendingUp size={17} aria-hidden="true" /> Overall score</div>
          <p className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">{attempt.totalScore}<span className="ml-1 text-xl font-medium text-teal-100">/ {attempt.maxScore}</span></p>
          <p className={`mt-2 text-2xl font-semibold ${scoreTone}`}>{pct(attempt.percentage)}</p>
          <div className="mt-6 border-t border-white/20 pt-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-teal-100">Topic mastery</p>
            {topics.length ? <MasterySummary levels={levels} /> : <p className="text-sm text-teal-50/80">No topic-level score data.</p>}
          </div>
        </article>

        <article className={`${PANEL} min-w-0`}>
          <div className="mb-4 flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700"><Target size={19} aria-hidden="true" /></span>
            <div>
              <h2 className="text-lg font-semibold text-[#0F172A]">Performance by topic</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">Scores from this quiz, using your existing topic mastery thresholds.</p>
            </div>
          </div>
          {topics.length ? (
            <ul className="grid gap-3 sm:grid-cols-2">{topics.map((topic) => <TopicResult key={`${topic.unit}-${topic.topic}`} topic={topic} />)}</ul>
          ) : <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Topic performance is not available for this attempt.</p>}
        </article>
      </section>

      <section>
        <div className="mb-4">
          <p className="text-sm font-semibold text-teal-700">Review and learn</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#0F172A]">Question review</h2>
          <p className="mt-1 text-sm text-slate-500">Review correct answers, feedback, and concepts to revisit.</p>
        </div>
        <div className="space-y-4">{results.map((result, index) => <QuestionReview key={result.questionId || index} result={result} index={index} />)}</div>
      </section>
    </div>
  );
}
