import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FileText,
  FileUp,
  Files,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { documentsApi } from '../api';
import { errorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import SubjectSelect from '../components/SubjectSelect';
import { fmtSize } from '../utils/format';

const MAX_MB = 15;
const CATEGORIES = [
  {
    value: 'syllabus',
    label: 'Syllabus',
    description: 'Build a topic map from your course outline.',
    detail: 'Recommended first',
    icon: BookOpen,
    tone: 'bg-violet-50 text-violet-700',
  },
  {
    value: 'study_material',
    label: 'Study material',
    description: 'Add notes and textbooks for grounded study help.',
    detail: 'PDF or text notes',
    icon: Files,
    tone: 'bg-cyan-50 text-cyan-700',
  },
  {
    value: 'past_paper',
    label: 'Past paper',
    description: 'Analyze previous exams and topic weightage.',
    detail: 'Exam preparation',
    icon: ClipboardList,
    tone: 'bg-amber-50 text-amber-700',
  },
];

const WORKFLOW = [
  { title: 'Secure upload', description: 'Your file is associated with your account.', icon: ShieldCheck },
  { title: 'Background processing', description: 'Text is extracted and prepared for study.', icon: Sparkles },
  { title: 'Ready in your library', description: 'Follow status updates and retry if needed.', icon: CheckCircle2 },
];

export default function UploadDocuments() {
  const toast = useToast();
  const navigate = useNavigate();
  const input = useRef(null);
  const [category, setCategory] = useState('syllabus');
  const [subject, setSubject] = useState('');
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);

  const pick = (candidate) => {
    setError('');
    if (!candidate) return;
    if (!/\.(pdf|txt)$/i.test(candidate.name)) {
      setError('Only PDF and TXT files are supported.');
      return;
    }
    if (candidate.size > MAX_MB * 1024 * 1024) {
      setError(`That file is ${fmtSize(candidate.size)}. The limit is ${MAX_MB} MB.`);
      return;
    }
    if (!candidate.size) {
      setError('That file is empty.');
      return;
    }
    setFile(candidate);
  };

  const removeFile = () => {
    setFile(null);
    setError('');
    if (input.current) input.current.value = '';
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!file) {
      setError('Choose a file first.');
      return;
    }

    const formData = new FormData();
    formData.append('category', category);
    if (category !== 'syllabus' && subject) formData.append('topicMapId', subject);
    formData.append('file', file);
    setProgress(0);
    setUploading(true);
    setError('');
    try {
      await documentsApi.upload(formData, setProgress);
      toast.success('Uploaded. Processing has started.');
      navigate('/documents');
    } catch (requestError) {
      setError(errorMessage(requestError));
      setProgress(null);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-w-0 space-y-6 font-landing">
      <header className="space-y-4">
        <Link
          to="/documents"
          className="inline-flex min-h-9 items-center gap-2 rounded-lg text-sm font-medium text-slate-500 transition hover:text-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Back to document library
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="mb-2 text-sm font-semibold text-teal-700">Add to your study library</p>
            <h1 className="text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">Upload documents</h1>
            <p className="mt-2 text-sm leading-6 text-[#64748B] sm:text-base">
              Bring your syllabus, notes, and past papers together. Syllabloom will prepare them for your learning tools.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
            <FileText size={15} className="text-teal-700" aria-hidden="true" /> PDF or TXT · Up to {MAX_MB} MB
          </span>
        </div>
      </header>

      <form onSubmit={submit} className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.8fr)]">
        <div className="min-w-0 space-y-6">
          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <fieldset>
              <legend className="text-lg font-semibold text-[#0F172A]">Choose a document type</legend>
              <p className="mt-1 text-sm leading-5 text-slate-500">This helps organize your materials and select the right processing workflow.</p>
              <div className="mt-5 grid gap-3 md:grid-cols-3">
                {CATEGORIES.map(({ value, label, description, detail, icon: Icon, tone }) => {
                  const selected = category === value;
                  return (
                    <label key={value} className="relative block cursor-pointer">
                      <input
                        type="radio"
                        name="category"
                        value={value}
                        checked={selected}
                        onChange={() => setCategory(value)}
                        disabled={uploading}
                        className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                      />
                      <span className={`flex h-full min-h-40 flex-col rounded-2xl border p-4 transition ${
                        selected
                          ? 'border-teal-400 bg-teal-50/60 shadow-sm ring-1 ring-teal-300'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      } peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-teal-700`}>
                        <span className="flex items-start justify-between gap-2">
                          <span className={`grid size-10 place-items-center rounded-xl ${tone}`}>
                            <Icon size={19} aria-hidden="true" />
                          </span>
                          <span className={`mt-1 grid size-5 place-items-center rounded-full border ${selected ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 text-transparent'}`}>
                            <CheckCircle2 size={14} aria-hidden="true" />
                          </span>
                        </span>
                        <span className="mt-4 font-semibold text-slate-900">{label}</span>
                        <span className="mt-1 text-xs leading-5 text-slate-500">{description}</span>
                        <span className="mt-auto pt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{detail}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {category !== 'syllabus' && (
              <div className="mt-5 border-t border-slate-100 pt-5">
                <div className="mb-3">
                  <h2 className="text-sm font-semibold text-slate-800">Link to a subject <span className="font-normal text-slate-400">(optional)</span></h2>
                  <p className="mt-1 text-xs leading-5 text-slate-500">Choose the syllabus this material belongs to, or leave it unassigned.</p>
                </div>
                <div className="[&_select]:min-h-12 [&_select]:rounded-xl [&_select]:border-slate-200 [&_select]:px-4 [&_select]:text-sm [&_select]:text-slate-700 [&_select]:focus:border-teal-600 [&_select]:focus:ring-4 [&_select]:focus:ring-teal-500/10">
                  <SubjectSelect allowAll value={subject} onChange={setSubject} label="Subject" />
                </div>
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-[#0F172A]">Select a file</h2>
              <p className="mt-1 text-sm text-slate-500">Scanned, image-only PDFs can’t be read. Use a text-based PDF or TXT file.</p>
            </div>
            <div
              onDragOver={(event) => { event.preventDefault(); if (!uploading) setDrag(true); }}
              onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDrag(false); }}
              onDrop={(event) => {
                event.preventDefault();
                setDrag(false);
                if (!uploading) pick(event.dataTransfer.files[0]);
              }}
              className={`rounded-2xl border-2 border-dashed p-6 text-center transition sm:p-9 ${
                drag ? 'border-teal-500 bg-teal-50' : 'border-slate-300 bg-slate-50/70 hover:border-teal-300 hover:bg-teal-50/40'
              }`}
              aria-label="File drop area"
            >
              <span className={`mx-auto grid size-14 place-items-center rounded-2xl ${drag ? 'bg-white text-teal-700' : 'bg-white text-slate-500 shadow-sm'}`}>
                <FileUp size={25} aria-hidden="true" />
              </span>
              <p className="mt-4 text-sm font-semibold text-slate-800">
                {drag ? 'Drop your file to select it' : 'Drag and drop your file here'}
              </p>
              <p className="mt-1 text-xs text-slate-500">or browse your device · PDF and TXT · max {MAX_MB} MB</p>
              <input
                ref={input}
                type="file"
                accept=".pdf,.txt"
                className="sr-only"
                id="document-file"
                aria-label="Choose a PDF or TXT file"
                onChange={(event) => {
                  pick(event.target.files?.[0]);
                  event.target.value = '';
                }}
                disabled={uploading}
              />
              <button
                type="button"
                className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50"
                onClick={() => input.current?.click()}
                disabled={uploading}
              >
                <Upload size={16} aria-hidden="true" /> Browse files
              </button>
            </div>

            {file && (
              <div className="mt-4 flex min-w-0 items-center gap-3 rounded-2xl border border-teal-100 bg-teal-50/60 p-3.5 sm:p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-teal-700 shadow-sm">
                  {file.name.toLocaleLowerCase().endsWith('.pdf') ? <FileText size={19} aria-hidden="true" /> : <Files size={19} aria-hidden="true" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800" title={file.name}>{file.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{fmtSize(file.size)}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  onClick={removeFile}
                  disabled={uploading}
                  className="grid size-10 shrink-0 place-items-center rounded-xl text-slate-400 transition hover:bg-white hover:text-rose-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50"
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </div>
            )}
          </section>

          {error && (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert" aria-live="assertive">
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-white text-rose-600">
                <AlertCircle size={16} aria-hidden="true" />
              </span>
              <p className="leading-5">{error}</p>
            </div>
          )}

          {uploading && (
            <div className="rounded-2xl border border-teal-100 bg-white p-4" role="status" aria-live="polite">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                  <Loader2 size={16} className="animate-spin text-teal-700" aria-hidden="true" />
                  {progress !== null && progress >= 100 ? 'Saving upload and starting processing…' : 'Uploading your document…'}
                </span>
                {progress !== null && <span className="shrink-0 text-xs font-semibold text-teal-700">{progress}%</span>}
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Upload progress" aria-valuenow={progress ?? 0} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-[#0D9488] transition-[width] duration-300" style={{ width: `${progress ?? 0}%` }} />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={!file || uploading}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-48"
          >
            {uploading ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <Upload size={17} aria-hidden="true" />}
            {uploading ? 'Uploading…' : 'Upload document'}
            {!uploading && <ArrowRight size={16} aria-hidden="true" />}
          </button>
        </div>

        <aside className="h-fit space-y-5 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div>
            <span className="grid size-10 place-items-center rounded-xl bg-teal-50 text-teal-700">
              <Sparkles size={19} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-[#0F172A]">What happens next?</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">Processing runs in the background. You can leave this page and track progress in your library.</p>
          </div>
          <ol className="space-y-4">
            {WORKFLOW.map(({ title, description, icon: Icon }, index) => (
              <li key={title} className="flex gap-3">
                <span className="relative grid size-9 shrink-0 place-items-center rounded-xl bg-slate-50 text-teal-700 ring-1 ring-slate-200">
                  <Icon size={17} aria-hidden="true" />
                </span>
                <div className="min-w-0 pt-0.5">
                  <p className="text-sm font-semibold text-slate-800">{index + 1}. {title}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs leading-5 text-slate-600">
              Duplicate files in the same category are blocked. Uploading image-only scanned PDFs is not supported.
            </p>
          </div>
          <Link to="/documents" className="inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-semibold text-teal-700 hover:text-teal-900 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
            View document library <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </aside>
      </form>
    </div>
  );
}
