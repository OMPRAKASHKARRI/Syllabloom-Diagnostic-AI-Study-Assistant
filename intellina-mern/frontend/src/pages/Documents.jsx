import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  File,
  FileText,
  Files,
  Loader2,
  Download,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { documentsApi, topicMapApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';
import { fmtDate, fmtSize } from '../utils/format';

const CATEGORIES = [
  { value: '', label: 'All documents', shortLabel: 'All', icon: Files },
  { value: 'syllabus', label: 'Syllabus', shortLabel: 'Syllabus', icon: BookOpen },
  { value: 'study_material', label: 'Study material', shortLabel: 'Study material', icon: FileText },
  { value: 'past_paper', label: 'Past papers', shortLabel: 'Past papers', icon: ClipboardList },
];

const STATUS_STYLES = {
  ready: { label: 'Ready', icon: CheckCircle2, className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  processing: { label: 'Processing', icon: Loader2, className: 'bg-amber-50 text-amber-700 ring-amber-200' },
  pending: { label: 'Pending', icon: AlertCircle, className: 'bg-slate-100 text-slate-600 ring-slate-200' },
  failed: { label: 'Failed', icon: AlertCircle, className: 'bg-rose-50 text-rose-700 ring-rose-200' },
  unavailable: { label: 'Unavailable', icon: AlertCircle, className: 'bg-slate-100 text-slate-600 ring-slate-200' },
};

function DocumentStatus({ status }) {
  const config = STATUS_STYLES[status] || {
    label: status ? 'Unknown' : 'Pending',
    icon: AlertCircle,
    className: 'bg-slate-100 text-slate-600 ring-slate-200',
  };
  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${config.className}`}>
      <Icon size={14} className={status === 'processing' ? 'animate-spin' : ''} aria-hidden="true" />
      {config.label}
    </span>
  );
}

function CategoryBadge({ category }) {
  const config = {
    syllabus: ['Syllabus', 'bg-violet-50 text-violet-700'],
    study_material: ['Study material', 'bg-cyan-50 text-cyan-700'],
    past_paper: ['Past paper', 'bg-amber-50 text-amber-700'],
  }[category] || ['Document', 'bg-slate-100 text-slate-600'];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${config[1]}`}>{config[0]}</span>;
}

function ProcessingDetails({ document, onRetry, busy }) {
  const details = [];
  if (document.error) details.push({ label: 'Document processing error', error: document.error });
  if (document.analysisError) details.push({ label: 'Topic map error', error: document.analysisError });
  if (!details.length) return null;

  return (
    <div className="mt-2 space-y-2">
      {details.map(({ label, error }) => (
        <details key={label} className="max-w-sm rounded-xl border border-rose-100 bg-rose-50/70 px-3 py-2 text-xs text-rose-800">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
            <span className="flex items-center gap-1.5"><AlertCircle size={14} aria-hidden="true" />{label}</span>
            <ChevronDown size={14} aria-hidden="true" />
          </summary>
          <p className="mt-2 break-words leading-5">{error}</p>
        </details>
      ))}
      {document.category === 'syllabus' && document.analysisStatus === 'failed' && (
        <button
          type="button"
          onClick={onRetry}
          disabled={busy}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-teal-700 transition hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50"
        >
          <RefreshCw size={13} aria-hidden="true" /> Retry topic map
        </button>
      )}
    </div>
  );
}

function DocumentActions({ document, busy, onRetry, onDelete, onDownload }) {
  if (document.isDemo) {
    return (
      <button
        type="button"
        onClick={onDownload}
        disabled={document.status === 'unavailable'}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Download size={14} aria-hidden="true" /> Download
      </button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      {document.status === 'failed' && (
        <button
          type="button"
          onClick={onRetry}
          disabled={busy}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50"
        >
          {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" />}
          Retry
        </button>
      )}
      <button
        type="button"
        aria-label={`Delete ${document.originalName}`}
        onClick={onDelete}
        disabled={busy}
        className="grid size-10 place-items-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 disabled:opacity-50"
      >
        <Trash2 size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

function DocumentSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading documents" aria-busy="true">
      <span className="sr-only">Loading your documents…</span>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />)}
      </div>
      <div className="h-16 animate-pulse rounded-2xl bg-slate-200/70" />
      <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5">
        {Array.from({ length: 5 }, (_, index) => <div key={index} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}
      </div>
    </div>
  );
}

export default function Documents() {
  const toast = useToast();
  const [category, setCategory] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const { data, loading, error, reload } = useAsync(() => documentsApi.list(), []);
  const documents = data?.documents || [];
  const pending = documents.some((document) => (
    document.status === 'processing' ||
    document.analysisStatus === 'processing'
  ));

  useEffect(() => {
    if (!pending) return undefined;
    const timer = setInterval(() => reload(true), 3000);
    return () => clearInterval(timer);
  }, [pending, reload]);

  useEffect(() => {
    if (!deleteTarget) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setDeleteTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget]);

  const counts = useMemo(() => ({
    total: documents.length,
    ready: documents.filter((document) => document.status === 'ready').length,
    processing: documents.filter((document) => document.status === 'processing').length,
    failed: documents.filter((document) => document.status === 'failed').length,
  }), [documents]);

  const filteredDocuments = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return documents.filter((document) => {
      if (sourceFilter === 'samples' && !document.isDemo) return false;
      if (sourceFilter === 'uploads' && document.isDemo) return false;
      if (category && document.category !== category) return false;
      if (!query) return true;
      return [document.originalName, document.topicMap?.subject, document.category]
        .some((value) => value?.toLocaleLowerCase().includes(query));
    });
  }, [documents, category, search, sourceFilter]);

  const act = async (id, action, successMessage) => {
    setBusyId(id);
    try {
      await action();
      toast.success(successMessage);
      await reload(true);
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = () => {
    const document = deleteTarget;
    setDeleteTarget(null);
    if (!document) return;
    act(
      document._id,
      () => documentsApi.remove(document._id),
      'Document deleted',
    );
  };

  const retryDocument = (document) => act(
    document._id,
    () => documentsApi.reprocess(document._id),
    'Reprocessing started',
  );
  const retryTopicMap = (document) => act(
    document._id,
    () => topicMapApi.generate(document._id),
    'Topic map generation started',
  );
  const downloadDemo = (document) => act(
    document._id,
    () => documentsApi.downloadDemo(document.demoKey),
    'Sample resource downloaded',
  );

  const renderDocumentInfo = (document) => (
    <div className="flex min-w-0 items-start gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700">
        {document.originalName?.toLocaleLowerCase().endsWith('.pdf')
          ? <FileText size={19} aria-hidden="true" />
          : <File size={19} aria-hidden="true" />}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate font-semibold text-slate-900" title={document.originalName}>{document.originalName}</p>
          {document.isDemo && (
            <>
              <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700">Sample</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">Read-only</span>
            </>
          )}
        </div>
        <p className="mt-1 truncate text-xs text-slate-500">
          {document.topicMap?.subject ? `Subject: ${document.topicMap.subject}` : 'No subject linked'}
        </p>
      </div>
    </div>
  );

  const renderProcessing = (document) => (
    <div>
      <DocumentStatus status={document.status} />
      {document.isDemo && document.category === 'syllabus' && document.status === 'ready' && (
        <p className="mt-2 text-xs text-slate-500">A predefined DBMS map is available when you explore the demo.</p>
      )}
      {!document.isDemo && document.category === 'syllabus' && document.status === 'ready' && (
        <div className="mt-2 text-xs">
          {document.analysisStatus === 'processing' && (
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <Loader2 size={13} className="animate-spin" aria-hidden="true" /> Building topic map
            </span>
          )}
          {document.analysisStatus === 'ready' && <Link className="font-semibold text-teal-700 hover:underline" to="/topic-map">Topic map ready</Link>}
          {(!document.analysisStatus || document.analysisStatus === 'none') && (
            <span className="text-slate-500">Topic map pending</span>
          )}
        </div>
      )}
      <ProcessingDetails
        document={document}
        busy={busyId === document._id}
        onRetry={() => retryTopicMap(document)}
      />
    </div>
  );

  const renderActions = (document) => (
    <DocumentActions
      document={document}
      busy={busyId === document._id}
      onRetry={() => retryDocument(document)}
      onDelete={() => setDeleteTarget(document)}
      onDownload={() => downloadDemo(document)}
    />
  );

  const summary = [
    { label: 'All documents', value: counts.total, icon: Files, tone: 'bg-teal-50 text-teal-700' },
    { label: 'Ready', value: counts.ready, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-700' },
    { label: 'Processing', value: counts.processing, icon: Loader2, tone: 'bg-amber-50 text-amber-700' },
    { label: 'Failed', value: counts.failed, icon: AlertCircle, tone: 'bg-rose-50 text-rose-700' },
  ];

  return (
    <div className="min-w-0 space-y-6 font-landing">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="mb-2 text-sm font-semibold text-teal-700">Your study library</p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">Document library</h1>
          <p className="mt-2 text-sm leading-6 text-[#64748B] sm:text-base">
            Find your materials and check their processing progress.
          </p>
        </div>
        <Link
          to="/documents/upload"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <Upload size={17} aria-hidden="true" /> Upload documents
        </Link>
      </header>

      {loading && !data ? <DocumentSkeleton /> : error ? (
        <section className="rounded-3xl border border-rose-200 bg-white p-6 shadow-sm" role="alert">
          <div className="flex items-start gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-600">
              <AlertCircle size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold text-[#0F172A]">Your documents couldn’t load</h2>
              <p className="mt-1 text-sm leading-6 text-[#64748B]">{error}</p>
              <button
                type="button"
                onClick={() => reload()}
                className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <RefreshCw size={15} aria-hidden="true" /> Try again
              </button>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Document status summary">
            {summary.map(({ label, value, icon: Icon, tone }) => (
              <article key={label} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-500">{label}</p>
                  <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}>
                    <Icon size={18} aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-semibold tracking-tight text-[#0F172A]">{value}</p>
              </article>
            ))}
          </section>

          <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5" aria-label="Search and filter documents">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex flex-wrap gap-2" aria-label="Filter by source">
                {[
                  ['all', 'All Documents'],
                  ['samples', 'Sample Resources'],
                  ['uploads', 'My Uploads'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={sourceFilter === value}
                    onClick={() => setSourceFilter(value)}
                    className={`min-h-10 rounded-xl px-3 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                      sourceFilter === value
                        ? 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-200'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    {label}
                    <span className={`ml-2 rounded-md px-1.5 py-0.5 text-[11px] ${sourceFilter === value ? 'bg-white/80 text-teal-800' : 'bg-slate-100 text-slate-500'}`}>
                      {value === 'all' ? documents.length : documents.filter((document) => (value === 'samples' ? document.isDemo : !document.isDemo)).length}
                    </span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2" aria-label="Filter by category">
                {CATEGORIES.map(({ value, label, shortLabel, icon: Icon }) => {
                  const count = value ? documents.filter((document) => document.category === value).length : documents.length;
                  return (
                    <button
                      key={value || 'all'}
                      type="button"
                      aria-pressed={category === value}
                      onClick={() => setCategory(value)}
                      className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                        category === value
                          ? 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-200'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span className="sm:hidden">{shortLabel}</span>
                      <span className="hidden sm:inline">{label}</span>
                      <span className={`rounded-md px-1.5 py-0.5 text-[11px] ${category === value ? 'bg-white/80 text-teal-800' : 'bg-slate-100 text-slate-500'}`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
              <label className="relative block w-full xl:max-w-sm">
                <span className="sr-only">Search documents</span>
                <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search files or subjects"
                  className="min-h-11 w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-600 focus:ring-4 focus:ring-teal-500/10"
                />
              </label>
            </div>
          </section>

          {!documents.length ? (
            <section className="flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <span className="grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal-700">
                <Files size={25} aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-lg font-semibold text-[#0F172A]">Your library is ready for its first document</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Upload a syllabus, study material, or past paper to begin organizing your learning resources.</p>
              <Link to="/documents/upload" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                <Upload size={16} aria-hidden="true" /> Upload your first document
              </Link>
            </section>
          ) : !filteredDocuments.length ? (
            <section className="flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <span className="grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500"><Search size={21} aria-hidden="true" /></span>
              <h2 className="mt-4 text-lg font-semibold text-[#0F172A]">No matching documents</h2>
              <p className="mt-1 text-sm text-slate-500">Try another search or category filter.</p>
              <button type="button" onClick={() => { setSearch(''); setCategory(''); setSourceFilter('all'); }} className="mt-4 min-h-10 rounded-xl px-3 text-sm font-semibold text-teal-700 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                Clear filters
              </button>
            </section>
          ) : (
            <section aria-label="Documents">
              <div className="hidden overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm xl:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[980px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        {['Document', 'Category', 'Status', 'Pages', 'Chunks', 'File size', 'Uploaded', 'Actions'].map((heading) => (
                          <th key={heading} scope="col" className="px-4 py-3.5 first:pl-5 last:pr-5">{heading}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredDocuments.map((document) => (
                        <tr key={document._id} className="align-top transition-colors hover:bg-slate-50/70">
                          <td className="max-w-[280px] px-5 py-4">{renderDocumentInfo(document)}</td>
                          <td className="px-4 py-4"><CategoryBadge category={document.category} /></td>
                          <td className="max-w-[280px] px-4 py-4">{renderProcessing(document)}</td>
                          <td className="px-4 py-4 text-slate-600">{document.pageCount ?? '—'}</td>
                          <td className="px-4 py-4 text-slate-600">{document.category === 'study_material' ? document.chunkCount ?? '—' : '—'}</td>
                          <td className="px-4 py-4 whitespace-nowrap text-slate-600">{fmtSize(document.size)}</td>
                          <td className="px-4 py-4 whitespace-nowrap text-slate-600">{fmtDate(document.createdAt)}</td>
                          <td className="px-4 py-4">{renderActions(document)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid gap-3 xl:hidden">
                {filteredDocuments.map((document) => (
                  <article key={document._id} className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">{renderDocumentInfo(document)}</div>
                      {renderActions(document)}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <CategoryBadge category={document.category} />
                      <DocumentStatus status={document.status} />
                    </div>
                    <ProcessingDetails
                      document={document}
                      busy={busyId === document._id}
                      onRetry={() => retryTopicMap(document)}
                    />
                    {!document.isDemo && document.category === 'syllabus' && document.status === 'ready' && document.analysisStatus && (
                      <p className="mt-2 text-xs text-slate-500">
                        Topic map: {document.analysisStatus === 'ready'
                          ? <Link className="font-semibold text-teal-700 hover:underline" to="/topic-map">Ready</Link>
                          : document.analysisStatus === 'processing' ? 'Processing' : document.analysisStatus === 'failed' ? 'Failed' : 'Pending'}
                      </p>
                    )}
                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-4">
                      <div><dt className="text-slate-400">Pages</dt><dd className="mt-1 font-medium text-slate-700">{document.pageCount ?? '—'}</dd></div>
                      <div><dt className="text-slate-400">Chunks</dt><dd className="mt-1 font-medium text-slate-700">{document.category === 'study_material' ? document.chunkCount ?? '—' : '—'}</dd></div>
                      <div><dt className="text-slate-400">File size</dt><dd className="mt-1 font-medium text-slate-700">{fmtSize(document.size)}</dd></div>
                      <div><dt className="text-slate-400">Uploaded</dt><dd className="mt-1 font-medium text-slate-700">{fmtDate(document.createdAt)}</dd></div>
                    </dl>
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setDeleteTarget(null); }}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-document-title"
            aria-describedby="delete-document-description"
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <span className="grid size-11 place-items-center rounded-2xl bg-rose-50 text-rose-600"><Trash2 size={20} aria-hidden="true" /></span>
              <button type="button" aria-label="Close confirmation" onClick={() => setDeleteTarget(null)} className="grid size-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <h2 id="delete-document-title" className="mt-4 text-xl font-semibold text-[#0F172A]">Delete this document?</h2>
            <p id="delete-document-description" className="mt-2 break-words text-sm leading-6 text-slate-600">
              “{deleteTarget.originalName}” will be permanently removed.
              {deleteTarget.category === 'syllabus' && ' Its topic map and related past-paper analysis will also be deleted.'}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setDeleteTarget(null)} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                Cancel
              </button>
              <button type="button" onClick={confirmDelete} className="min-h-11 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700">
                Delete document
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
