import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileUp } from 'lucide-react';
import { documentsApi } from '../api';
import { errorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import SubjectSelect from '../components/SubjectSelect';
import { Button, Card, PageHeader, ProgressBar } from '../components/ui';
import { fmtSize } from '../utils/format';

const MAX_MB = 15;
const CATS = [
  ['syllabus', 'Syllabus', 'Builds your topic map. Upload this first.'],
  ['study_material', 'Study material', 'Notes and textbooks. Powers the study assistant and quiz questions.'],
  ['past_paper', 'Past paper', 'Previous exams. Shows which topics carry the marks.'],
];

export default function UploadDocuments() {
  const toast = useToast();
  const navigate = useNavigate();
  const input = useRef(null);
  const [category, setCategory] = useState('syllabus');
  const [subject, setSubject] = useState('');
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);

  const pick = (f) => {
    setError('');
    if (!f) return;
    if (!/\.(pdf|txt)$/i.test(f.name)) return setError('Only PDF and TXT files are supported.');
    if (f.size > MAX_MB * 1024 * 1024) return setError(`That file is ${fmtSize(f.size)}. The limit is ${MAX_MB} MB.`);
    if (!f.size) return setError('That file is empty.');
    setFile(f);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return setError('Choose a file first.');
    const fd = new FormData();
    fd.append('category', category);
    if (category !== 'syllabus' && subject) fd.append('topicMapId', subject);
    fd.append('file', file); // file last so text fields are parsed first
    setProgress(0); setError('');
    try {
      await documentsApi.upload(fd, setProgress);
      toast.success('Uploaded. Processing has started.');
      navigate('/documents');
    } catch (err) { setError(errorMessage(err)); setProgress(null); }
  };

  const uploading = progress !== null;
  return (
    <>
      <PageHeader title="Upload documents" description={`PDF or TXT, up to ${MAX_MB} MB. Scanned (image-only) PDFs can’t be read.`} />
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <fieldset><legend className="mb-3 font-serif text-lg font-semibold">What is this document?</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {CATS.map(([v, l, h]) => (
                  <label key={v} className={`cursor-pointer rounded-md border p-3 text-sm ${category === v ? 'border-brand bg-brand-50' : 'border-ink-200 hover:bg-ink-50'}`}>
                    <input type="radio" name="category" className="sr-only" checked={category === v} onChange={() => setCategory(v)} />
                    <span className="block font-medium">{l}</span><span className="mt-1 block text-xs text-ink-500">{h}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {category !== 'syllabus' && <div className="mt-4 max-w-sm"><SubjectSelect allowAll value={subject} onChange={setSubject} label="Belongs to subject (optional)" /></div>}
          </Card>
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
            className={`flex flex-col items-center rounded-lg border-2 border-dashed p-10 text-center ${drag ? 'border-brand bg-brand-50' : 'border-ink-300 bg-white'}`}
          >
            <FileUp className="mb-2 text-ink-400" size={30} aria-hidden />
            {file ? <p className="font-medium">{file.name} <span className="font-normal text-ink-500">({fmtSize(file.size)})</span></p> : <p className="text-sm text-ink-600">Drag a file here, or</p>}
            <input ref={input} type="file" accept=".pdf,.txt" className="sr-only" id="file" onChange={(e) => pick(e.target.files[0])} />
            <Button type="button" variant="secondary" className="mt-3" onClick={() => input.current.click()} disabled={uploading}>{file ? 'Choose a different file' : 'Browse files'}</Button>
          </div>
          {error && <p className="rounded-md bg-weak-50 p-3 text-sm text-weak-700" role="alert">{error}</p>}
          {uploading && <div><ProgressBar value={progress} label="Upload progress" /><p className="mt-1 text-xs text-ink-500">{progress < 100 ? `Uploading… ${progress}%` : 'Upload complete, saving…'}</p></div>}
          <Button type="submit" loading={uploading} disabled={!file}>Upload {file ? '' : 'document'}</Button>
        </div>
        <Card className="h-fit text-sm text-ink-600">
          <h2 className="mb-2 font-serif text-lg font-semibold text-ink-900">What happens next</h2>
          <p>Files are stored safely, then processed in the background: text is extracted, study material is split into searchable chunks, and a syllabus is turned into a topic map. You can leave this page; the library shows progress.</p>
          <p className="mt-2">Uploading the same file twice in a category is blocked.</p>
        </Card>
      </form>
    </>
  );
}
