import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  Loader2,
  Send,
} from 'lucide-react';
import { quizApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';

const PANEL = 'rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7';

export default function QuizTake() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => quizApi.get(id), [id]);
  const [answers, setAnswers] = useState({});
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-5" role="status" aria-label="Loading quiz" aria-busy="true">
        <span className="sr-only">Loading quiz…</span>
        <div className="h-16 animate-pulse rounded-3xl bg-slate-200/70" />
        <div className="h-96 animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    );
  }
  if (error) {
    return (
      <section className={`${PANEL} mx-auto max-w-3xl border-rose-200`} role="alert">
        <div className="flex items-start gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-600"><AlertCircle size={20} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold text-[#0F172A]">Quiz couldn’t load</h1>
            <p className="mt-1 text-sm leading-6 text-slate-600">{error}</p>
            <button type="button" onClick={() => reload()} className="mt-4 min-h-10 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700">Try again</button>
          </div>
        </div>
      </section>
    );
  }
  if (data.attemptId) return <Navigate to={`/quiz/results/${data.attemptId}`} replace />;

  const quiz = data.quiz;
  const questions = quiz.questions || [];
  if (!questions.length) {
    return (
      <section className={`${PANEL} mx-auto max-w-3xl text-center`}>
        <h1 className="text-xl font-semibold text-[#0F172A]">This quiz has no questions</h1>
        <p className="mt-2 text-sm text-slate-500">Return to quiz setup to generate another practice set.</p>
        <Link to="/quiz" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#115E59]"><ArrowLeft size={15} aria-hidden="true" /> Quiz setup</Link>
      </section>
    );
  }
  const currentQuestion = questions[Math.min(index, questions.length - 1)];
  const answered = (question) => (question.type === 'mcq'
    ? Number.isInteger(answers[question._id]?.selectedIndex)
    : Boolean(answers[question._id]?.text?.trim()));
  const answeredCount = questions.filter(answered).length;
  const answerQuestion = (patch) => setAnswers((current) => ({ ...current, [currentQuestion._id]: { ...current[currentQuestion._id], ...patch } }));
  const progress = Math.round(((index + 1) / questions.length) * 100);

  const submit = async () => {
    const missing = questions.length - answeredCount;
    if (missing && !window.confirm(`${missing} question${missing > 1 ? 's are' : ' is'} unanswered and will score 0. Submit anyway?`)) return;
    setBusy(true);
    try {
      const payload = questions.map((question) => ({
        questionId: question._id,
        ...(question.type === 'mcq'
          ? { selectedIndex: answers[question._id]?.selectedIndex }
          : { text: answers[question._id]?.text || '' }),
      }));
      const response = await quizApi.submit(id, payload);
      navigate(`/quiz/results/${response.attempt._id}`, { replace: true });
    } catch (requestError) {
      toast.error(`${errorMessage(requestError)} Your answers are still here, so you can submit again.`);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto min-w-0 max-w-5xl space-y-5 font-landing">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to="/quiz" className="inline-flex min-h-8 items-center gap-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"><ArrowLeft size={14} aria-hidden="true" /> Quiz setup</Link>
          <h1 className="mt-2 break-words text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-3xl">{quiz.title}</h1>
          <p className="mt-1 text-sm text-slate-500">{quiz.subject} · {quiz.difficulty} difficulty · {questions.length} questions</p>
        </div>
        <div className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
          <Clock3 size={15} className="text-teal-700" aria-hidden="true" /> Your progress is saved in this session
        </div>
      </header>

      <section className={PANEL}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Quiz progress</p>
            <p className="mt-1 text-lg font-semibold text-[#0F172A]">Question {index + 1} <span className="font-normal text-slate-400">of {questions.length}</span></p>
          </div>
          <p className="text-sm text-slate-500"><span className="font-semibold text-slate-800">{answeredCount}</span> answered · {questions.length - answeredCount} unanswered</p>
        </div>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Quiz question progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gradient-to-r from-[#0D9488] to-[#2DD4BF] transition-[width] duration-300" style={{ width: `${progress}%` }} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Jump to question">
          {questions.map((question, questionIndex) => {
            const isCurrent = questionIndex === index;
            const isAnswered = answered(question);
            return (
              <button
                key={question._id}
                type="button"
                onClick={() => setIndex(questionIndex)}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Question ${questionIndex + 1}${isAnswered ? ', answered' : ', unanswered'}`}
                className={`grid size-9 place-items-center rounded-xl text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                  isCurrent ? 'bg-[#0D9488] text-white shadow-sm'
                    : isAnswered ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
              >
                {isAnswered && !isCurrent ? <Check size={15} aria-hidden="true" /> : questionIndex + 1}
              </button>
            );
          })}
        </div>
      </section>

      <section className={`${PANEL} min-w-0`}>
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">{currentQuestion.topic}</span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">{currentQuestion.type === 'mcq' ? 'Multiple choice' : `Short answer · ${currentQuestion.marks} marks`}</span>
          {currentQuestion.unit && <span className="min-w-0 break-words text-xs text-slate-400">{currentQuestion.unit}</span>}
        </div>
        <h2 className="break-words text-xl font-semibold leading-8 text-[#0F172A] sm:text-2xl">{currentQuestion.question}</h2>

        {currentQuestion.type === 'mcq' ? (
          <fieldset className="mt-6 space-y-3">
            <legend className="sr-only">Choose your answer</legend>
            {currentQuestion.options.map((option, optionIndex) => {
              const selected = answers[currentQuestion._id]?.selectedIndex === optionIndex;
              return (
                <label key={`${optionIndex}-${option}`} className={`flex min-h-14 cursor-pointer items-start gap-3 rounded-2xl border p-4 text-sm leading-6 transition focus-within:ring-4 focus-within:ring-teal-500/10 ${
                  selected ? 'border-teal-400 bg-teal-50/70 ring-1 ring-teal-300' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}>
                  <input type="radio" name={currentQuestion._id} checked={selected} onChange={() => answerQuestion({ selectedIndex: optionIndex })} className="sr-only" />
                  <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold ${selected ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 bg-white text-slate-500'}`}>
                    {selected ? <Check size={13} aria-hidden="true" /> : String.fromCharCode(65 + optionIndex)}
                  </span>
                  <span className="min-w-0 flex-1 break-words text-slate-700">{option}</span>
                  {selected && <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-teal-700" aria-hidden="true" />}
                </label>
              );
            })}
          </fieldset>
        ) : (
          <label className="mt-6 block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Your answer</span>
            <textarea
              className="min-h-40 w-full resize-y rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-600 focus:ring-4 focus:ring-teal-500/10"
              placeholder="Write your answer here…"
              maxLength={5000}
              value={answers[currentQuestion._id]?.text || ''}
              onChange={(event) => answerQuestion({ text: event.target.value })}
              aria-label="Your answer"
            />
            <span className="mt-1 block text-right text-xs text-slate-400">{(answers[currentQuestion._id]?.text || '').length}/5000</span>
          </label>
        )}
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" disabled={index === 0 || busy} onClick={() => setIndex((current) => current - 1)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-40">
          <ArrowLeft size={16} aria-hidden="true" /> Previous
        </button>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {index < questions.length - 1 ? (
            <button type="button" onClick={() => setIndex((current) => current + 1)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white transition hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
              Next question <ArrowRight size={16} aria-hidden="true" />
            </button>
          ) : (
            <button type="button" onClick={submit} disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white transition hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50">
              {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
              {busy ? 'Marking your answers…' : 'Submit quiz'}
            </button>
          )}
          {index < questions.length - 1 && (
            <button type="button" onClick={submit} disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700 disabled:opacity-50">
              {busy ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Circle size={15} aria-hidden="true" />}
              Submit now
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
