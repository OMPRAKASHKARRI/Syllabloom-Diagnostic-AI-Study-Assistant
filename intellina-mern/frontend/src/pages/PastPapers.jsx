import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FileText,
  Loader2,
  RotateCw,
  Search,
  Target,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { documentsApi, pastPaperApi, topicMapApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';
import SubjectSelect from '../components/SubjectSelect';

const CHART_TOOLTIP = {
  border: '1px solid #E2E8F0',
  borderRadius: '12px',
  boxShadow: '0 12px 30px rgba(15, 23, 42, 0.1)',
  fontSize: '12px',
};

const CARD = 'rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6';

function PageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading past-paper analysis" aria-busy="true">
      <span className="sr-only">Loading past-paper data…</span>
      <div className="h-20 animate-pulse rounded-3xl bg-slate-200/70" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />)}
      </div>
      <div className="grid gap-5 2xl:grid-cols-2">
        <div className="h-80 animate-pulse rounded-3xl bg-slate-200/70" />
        <div className="h-80 animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    </div>
  );
}

function PageError({ message, onRetry }) {
  return (
    <section className={`${CARD} border-rose-200`} role="alert">
      <div className="flex items-start gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-600"><AlertCircle size={20} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-[#0F172A]">Past-paper data couldn’t load</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">{message}</p>
          <button type="button" onClick={() => onRetry()} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
            <RotateCw size={15} aria-hidden="true" /> Try again
          </button>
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

function PaperStatus({ status }) {
  const config = {
    ready: ['Ready', 'bg-emerald-50 text-emerald-700', CheckCircle2],
    processing: ['Processing', 'bg-amber-50 text-amber-700', Loader2],
    failed: ['Failed', 'bg-rose-50 text-rose-700', AlertCircle],
    pending: ['Pending', 'bg-slate-100 text-slate-600', AlertCircle],
  }[status] || ['Unknown', 'bg-slate-100 text-slate-600', AlertCircle];
  const Icon = config[2];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${config[1]}`}>
      <Icon size={13} className={status === 'processing' ? 'animate-spin' : ''} aria-hidden="true" /> {config[0]}
    </span>
  );
}

function EmptyState({ icon: Icon = ClipboardList, title, description, action }) {
  return (
    <section className={`${CARD} flex flex-col items-center border-dashed py-10 text-center`}>
      <span className="grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal-700"><Icon size={25} aria-hidden="true" /></span>
      <h2 className="mt-4 text-lg font-semibold text-[#0F172A]">{title}</h2>
      <p className="mt-2 max-w-lg text-sm leading-6 text-slate-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </section>
  );
}

function UnitWeightageChart({ unitStats, basis }) {
  if (!unitStats.length) {
    return <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-sm text-slate-500">No unit weightage data was returned for this analysis.</p>;
  }
  const data = unitStats.map((item) => ({ ...item, name: item.unit || item.topic || 'Unit' }));
  return (
    <div className="min-w-0">
      <p className="mb-3 text-xs text-slate-500">{basis === 'marks' ? 'Weightage based on extracted marks.' : 'Estimated from question frequency because some marks were unavailable.'}</p>
      <ResponsiveContainer width="100%" height={Math.max(180, data.length * 38)}>
        <BarChart data={data} layout="vertical" margin={{ left: 5, right: 18, top: 4, bottom: 4 }}>
          <CartesianGrid horizontal={false} stroke="#E2E8F0" />
          <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="name"
            width={125}
            tick={{ fontSize: 11, fill: '#64748B' }}
            tickFormatter={(value) => value.length > 20 ? `${value.slice(0, 19)}…` : value}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(value) => [`${value}%`, basis === 'marks' ? 'Marks weightage' : 'Estimated weightage']}
            labelFormatter={(label, payload) => payload?.[0]?.payload?.unit || label}
            contentStyle={CHART_TOOLTIP}
          />
          <Bar dataKey="weightage" fill="#0D9488" radius={[0, 6, 6, 0]} maxBarSize={20} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function TopicDistributionChart({ topicStats }) {
  if (!topicStats.length) {
    return <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-sm text-slate-500">No mapped topic distribution data was returned for this analysis.</p>;
  }
  const data = topicStats.map((item) => ({ ...item, name: item.topic || 'Topic' }));
  return (
    <ResponsiveContainer width="100%" height={Math.max(220, data.length * 34)}>
      <BarChart data={data} layout="vertical" margin={{ left: 5, right: 18, top: 4, bottom: 4 }}>
        <CartesianGrid horizontal={false} stroke="#E2E8F0" />
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
        <YAxis
          type="category"
          dataKey="name"
          width={135}
          tick={{ fontSize: 11, fill: '#64748B' }}
          tickFormatter={(value) => value.length > 22 ? `${value.slice(0, 21)}…` : value}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          formatter={(value, name) => [value, name]}
          labelFormatter={(label, payload) => payload?.[0]?.payload?.topic || label}
          contentStyle={CHART_TOOLTIP}
        />
        <Legend wrapperStyle={{ fontSize: 11, color: '#64748B' }} />
        <Bar dataKey="questionCount" name="Questions" fill="#0D9488" radius={[0, 6, 6, 0]} maxBarSize={18}>
          {data.map((item, index) => <Cell key={`${item.unit}-${item.topic}-${index}`} fill={item.repeated ? '#0F766E' : '#2DD4BF'} />)}
        </Bar>
        <Bar dataKey="frequency" name="Papers appearing" fill="#F59E0B" radius={[0, 6, 6, 0]} maxBarSize={18} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function TopicStatCard({ item, basis }) {
  return (
    <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-sm font-semibold leading-5 text-slate-900">{item.topic}</h3>
          <p className="mt-1 break-words text-xs text-slate-500">{item.relatedUnits?.length ? item.relatedUnits.join(', ') : item.unit}</p>
        </div>
        {item.repeated && <span className="shrink-0 rounded-full bg-teal-50 px-2 py-1 text-[11px] font-semibold text-teal-800">Repeated</span>}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        <div><p className="text-slate-400">Questions</p><p className="mt-1 font-semibold text-slate-800">{item.questionCount ?? '—'}</p></div>
        <div><p className="text-slate-400">Papers</p><p className="mt-1 font-semibold text-slate-800">{item.frequency ?? '—'}</p></div>
        <div><p className="text-slate-400">Marks</p><p className="mt-1 font-semibold text-slate-800">{basis === 'marks' ? item.totalMarks ?? '—' : 'Not stated'}</p></div>
        <div><p className="text-slate-400">Weightage</p><p className="mt-1 font-semibold text-teal-800">{item.weightage ?? '—'}%</p></div>
      </div>
    </article>
  );
}

function QuestionCard({ question, index, papers }) {
  const isUnmapped = question.topic === 'Unmapped';
  const source = papers.find((paper) => String(paper._id) === String(question.document));
  const hasMarks = question.marks !== null && question.marks !== undefined;
  return (
    <li className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Question {index + 1}</span>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${isUnmapped ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>
          {isUnmapped ? <Search size={13} aria-hidden="true" /> : <CheckCircle2 size={13} aria-hidden="true" />}
          {isUnmapped ? 'Unmapped' : 'Mapped'}
        </span>
      </div>
      <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-800">{question.text}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        {!isUnmapped && <span className="break-words font-medium text-teal-800">{question.unit ? `${question.unit} › ` : ''}{question.topic}</span>}
        <span>{hasMarks ? `${question.marks} ${question.marks === 1 ? 'mark' : 'marks'}` : 'Marks not stated'}</span>
        {source && <span className="break-words">Source: {source.originalName}</span>}
      </div>
    </li>
  );
}

export default function PastPapers() {
  const toast = useToast();
  const [subject, setSubject] = useState('');
  const [running, setRunning] = useState(false);
  const [showQuestions, setShowQuestions] = useState(false);
  const [runError, setRunError] = useState('');
  const { data, loading, error, reload } = useAsync(async () => {
    if (!subject) return null;
    const [analysisResponse, documentResponse, mapResponse] = await Promise.all([
      pastPaperApi.list(subject),
      documentsApi.list('past_paper'),
      topicMapApi.get(subject),
    ]);
    if (!Array.isArray(analysisResponse?.analyses)) {
      throw new Error('The server returned an invalid past-paper analysis response.');
    }
    if (!Array.isArray(documentResponse?.documents)) {
      throw new Error('The server returned an invalid past-paper document list.');
    }
    const analysis = analysisResponse.analyses[0] || null;
    if (analysis && (
      !Array.isArray(analysis.questions) ||
      !Array.isArray(analysis.topicStats) ||
      !Array.isArray(analysis.unitStats)
    )) {
      throw new Error('The server returned an incomplete past-paper analysis. Try running the analysis again.');
    }
    return {
      subjectId: subject,
      analysis,
      papers: documentResponse.documents,
      subjectName: mapResponse.topicMap.subject,
    };
  }, [subject]);

  const currentData = data?.subjectId === subject ? data : null;
  const allPapers = currentData?.papers || [];
  const subjectPapers = useMemo(() => allPapers.filter((paper) => {
    if (paper.isDemo) return currentData?.subjectName === 'DBMS' && paper.demoKey === 'dbms-past-paper';
    const topicMapId = typeof paper.topicMap === 'string' ? paper.topicMap : paper.topicMap?._id;
    return !topicMapId || String(topicMapId) === String(subject);
  }), [allPapers, currentData?.subjectName, subject]);
  const readyPapers = subjectPapers.filter((paper) => paper.status === 'ready');
  const processingPapers = subjectPapers.filter((paper) => paper.status === 'processing');
  const failedPapers = subjectPapers.filter((paper) => paper.status === 'failed');
  const analysis = currentData?.analysis;
  const questions = Array.isArray(analysis?.questions) ? analysis.questions : [];
  const topicStats = Array.isArray(analysis?.topicStats) ? analysis.topicStats : [];
  const unitStats = Array.isArray(analysis?.unitStats) ? analysis.unitStats : [];
  const unmappedCount = Number.isFinite(analysis?.unmappedQuestions) ? analysis.unmappedQuestions : 0;
  const mappedCount = Math.max(0, questions.length - unmappedCount);

  const run = async () => {
    if (!subject || !readyPapers.length || running) return;
    setRunning(true);
    setRunError('');
    try {
      await pastPaperApi.analyze(subject);
      toast.success('Past-paper analysis complete');
      await reload(true);
    } catch (requestError) {
      const message = errorMessage(requestError);
      setRunError(message);
      toast.error(message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="min-w-0 space-y-6 font-landing">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <p className="mb-2 text-sm font-semibold text-teal-700">See what your exams emphasize</p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">Past paper analysis</h1>
          <p className="mt-2 text-sm leading-6 text-[#64748B] sm:text-base">
            Map questions to your syllabus and review topic frequency and available marks from your past papers.
          </p>
        </div>
        {subject && currentData && (
          <button
            type="button"
            onClick={run}
            disabled={running || !readyPapers.length}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {running ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : analysis ? <RotateCw size={16} aria-hidden="true" /> : <BarChart3 size={16} aria-hidden="true" />}
            {running ? 'Analyzing papers…' : analysis ? 'Re-run analysis' : 'Run analysis'}
          </button>
        )}
      </header>

      <section className={`${CARD} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`} aria-label="Select analysis subject">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-[#0F172A]">Select a subject</h2>
          <p className="mt-1 text-sm text-slate-500">Past papers linked to this subject and unassigned papers are included.</p>
        </div>
        <div className="[&_select]:!min-h-11 [&_select]:!rounded-xl [&_select]:!border-slate-200 [&_select]:!px-4 [&_select]:!text-sm [&_select]:!text-slate-700 sm:w-full sm:max-w-sm">
          <SubjectSelect value={subject} onChange={(value) => { setSubject(value); setRunError(''); setShowQuestions(false); }} />
        </div>
      </section>

      {!subject ? (
        <EmptyState
          icon={BookOpen}
          title="Upload a syllabus first"
          description="Past papers are mapped to a subject’s syllabus. Add a syllabus, then choose its subject here."
          action={<Link to="/documents/upload" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"><FileText size={16} aria-hidden="true" /> Upload a syllabus <ArrowRight size={15} aria-hidden="true" /></Link>}
        />
      ) : loading && !currentData ? (
        <PageSkeleton />
      ) : error ? (
        <PageError message={error} onRetry={reload} />
      ) : !currentData ? (
        <PageError message="Analysis data is not available for the selected subject. Try reloading it." onRetry={reload} />
      ) : (
        <>
          {runError && (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">
              <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
              <p className="leading-5">{runError}</p>
            </div>
          )}

          {!subjectPapers.length ? (
            <EmptyState
              title="No past papers for this subject yet"
              description="Upload a past paper and link it to this subject, or leave it unassigned. Once processing finishes, it will be available for analysis."
              action={<Link to="/documents/upload" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"><FileText size={16} aria-hidden="true" /> Upload past papers <ArrowRight size={15} aria-hidden="true" /></Link>}
            />
          ) : (
            <>
              <section className={`${CARD} space-y-4`} aria-label="Past papers available for the selected subject">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-[#0F172A]">Past papers for this subject</h2>
                    <p className="mt-1 text-sm text-slate-500">Ready papers and unassigned papers are included when analysis runs.</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{subjectPapers.length} {subjectPapers.length === 1 ? 'paper' : 'papers'}</span>
                </div>
                <ul className="grid gap-2 md:grid-cols-2">
                  {subjectPapers.map((paper) => (
                    <li key={paper._id} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-teal-700 shadow-sm"><FileText size={17} aria-hidden="true" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-800" title={paper.originalName}>{paper.originalName}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{paper.topicMap?.subject || 'Unassigned · available to this subject'}</p>
                      </div>
                      <PaperStatus status={paper.status} />
                    </li>
                  ))}
                </ul>
                {!readyPapers.length && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm leading-5 text-amber-900" role="status">
                    {processingPapers.length
                      ? 'Your past papers are still processing. Analysis becomes available when at least one is ready.'
                      : failedPapers.length
                        ? 'No past paper is ready yet. Retry failed documents from the Document Library.'
                        : 'No ready papers are available for this subject.'}
                  </p>
                )}
              </section>

              {running && (
                <section className="flex items-start gap-3 rounded-2xl border border-teal-100 bg-teal-50/70 p-4" role="status" aria-live="polite">
                  <Loader2 size={18} className="mt-0.5 shrink-0 animate-spin text-teal-700" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-teal-900">Reading papers and mapping questions</p>
                    <p className="mt-1 text-xs leading-5 text-teal-800">This can take a minute. Keep this page open while the analysis runs.</p>
                  </div>
                </section>
              )}

                {!analysis && readyPapers.length > 0 && !running && (
                  <section className={`${CARD} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
                    <div>
                      <h2 className="font-semibold text-[#0F172A]">Ready to analyze</h2>
                      <p className="mt-1 text-sm text-slate-500">{readyPapers.length} ready {readyPapers.length === 1 ? 'paper is' : 'papers are'} available for this subject.</p>
                    </div>
                  </section>
                )}

              {analysis && (
                <>
                  <section className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${analysis.basis === 'marks' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                      {analysis.basis === 'marks' ? 'Weightage from marks' : 'Estimate from question frequency'}
                    </span>
                    <p className="text-xs leading-5 text-slate-600">
                      {analysis.basis === 'frequency'
                        ? 'Some question marks were unavailable, so weightage uses question counts as an estimate.'
                        : 'All mapped question weightage is based on available marks.'}
                    </p>
                    {analysis.paperCount < 2 && <p className="w-full text-xs leading-5 text-slate-500">Only one paper was analyzed; repeated-topic indicators need multiple papers.</p>}
                  </section>

                  <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Analysis summary">
                    <SummaryCard label="Papers analyzed" value={analysis.paperCount ?? 0} icon={FileText} tone="bg-cyan-50 text-cyan-700" />
                    <SummaryCard label="Questions extracted" value={questions.length} icon={ClipboardList} tone="bg-violet-50 text-violet-700" />
                    <SummaryCard label="Mapped questions" value={mappedCount} hint="Matched to syllabus topics" icon={CheckCircle2} tone="bg-emerald-50 text-emerald-700" />
                    <SummaryCard label="Unmapped questions" value={unmappedCount} hint="Excluded from topic weightage" icon={Target} tone="bg-amber-50 text-amber-700" />
                  </section>

                  <section className="grid min-w-0 gap-5 2xl:grid-cols-2" aria-label="Analysis charts">
                    <article className={CARD}>
                      <div className="mb-4 flex items-start gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700"><BarChart3 size={19} aria-hidden="true" /></span>
                        <div>
                          <h2 className="text-lg font-semibold text-[#0F172A]">Weightage by unit</h2>
                          <p className="mt-1 text-xs leading-5 text-slate-500">Share of mapped questions by syllabus unit.</p>
                        </div>
                      </div>
                      <UnitWeightageChart unitStats={unitStats} basis={analysis.basis} />
                    </article>
                    <article className={CARD}>
                      <div className="mb-4 flex items-start gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cyan-50 text-cyan-700"><BookOpen size={19} aria-hidden="true" /></span>
                        <div>
                          <h2 className="text-lg font-semibold text-[#0F172A]">Question distribution by topic</h2>
                          <p className="mt-1 text-xs leading-5 text-slate-500">Hover over a bar for the full topic name. Darker bars are repeated in multiple papers.</p>
                        </div>
                      </div>
                      <TopicDistributionChart topicStats={topicStats} />
                    </article>
                  </section>

                  <section className={`${CARD} space-y-4`} aria-label="Topic mapping details">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-semibold text-[#0F172A]">Question-to-topic mapping</h2>
                        <p className="mt-1 text-sm text-slate-500">Per-topic counts, appearance frequency, available marks, and weightage.</p>
                      </div>
                      <span className="text-xs text-slate-500">{topicStats.length} mapped topics</span>
                    </div>
                    {topicStats.length ? (
                      <div className="grid gap-3 md:grid-cols-2">
                        {topicStats.map((item, index) => <TopicStatCard key={`${item.unit}-${item.topic}-${index}`} item={item} basis={analysis.basis} />)}
                      </div>
                    ) : (
                      <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-sm text-slate-500">The analysis did not return topic-level mapping statistics.</p>
                    )}
                  </section>

                  <section className={`${CARD} space-y-4`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-semibold text-[#0F172A]">Extracted questions</h2>
                        <p className="mt-1 text-sm text-slate-500">Review each extracted question and its mapped syllabus topic.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowQuestions((current) => !current)}
                        aria-expanded={showQuestions}
                        aria-controls="past-paper-questions"
                        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                      >
                        {showQuestions ? 'Hide questions' : 'Show questions'} ({questions.length})
                        <ChevronDown size={16} className={`transition-transform ${showQuestions ? 'rotate-180' : ''}`} aria-hidden="true" />
                      </button>
                    </div>
                    {showQuestions && (
                      <ul id="past-paper-questions" className="grid gap-3 md:grid-cols-2">
                        {questions.map((question, index) => <QuestionCard key={`${question.document || 'paper'}-${index}`} question={question} index={index} papers={subjectPapers} />)}
                      </ul>
                    )}
                  </section>
                </>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
