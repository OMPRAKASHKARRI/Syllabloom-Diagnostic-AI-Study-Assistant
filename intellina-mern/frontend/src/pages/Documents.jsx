import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, RefreshCw, Trash2, Upload, AlertCircle } from 'lucide-react';
import { documentsApi, topicMapApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui';
import { CATEGORY_LABEL, fmtDate, fmtSize } from '../utils/format';

const TABS = [['', 'All'], ['syllabus', 'Syllabus'], ['study_material', 'Study material'], ['past_paper', 'Past papers']];

export default function Documents() {
  const toast = useToast();
  const [cat, setCat] = useState('');
  const { data, loading, error, reload } = useAsync(() => documentsApi.list(cat), [cat]);
  const [busyId, setBusyId] = useState(null);
  const docs = data?.documents || [];
  const pending = docs.some((d) => d.status === 'processing' || d.analysisStatus === 'processing');

  // Poll while anything is processing so the UI always reaches a terminal state.
  useEffect(() => {
    if (!pending) return undefined;
    const t = setInterval(() => reload(true), 3000);
    return () => clearInterval(t);
  }, [pending, reload]);

  const act = async (id, fn, ok) => {
    setBusyId(id);
    try { await fn(); toast.success(ok); await reload(true); } catch (e) { toast.error(errorMessage(e)); } finally { setBusyId(null); }
  };
  const remove = (d) => { if (window.confirm(`Delete "${d.originalName}"? ${d.category === 'syllabus' ? 'Its topic map and past-paper analysis will be deleted too.' : ''}`)) act(d._id, () => documentsApi.remove(d._id), 'Document deleted'); };

  return (
    <>
      <PageHeader title="Document library" description="Everything you’ve uploaded, and whether it has finished processing." actions={<Link to="/documents/upload"><Button><Upload size={16} /> Upload</Button></Link>} />
      <div className="mb-4 flex flex-wrap gap-1" role="tablist">
        {TABS.map(([v, l]) => <button key={v} role="tab" aria-selected={cat === v} onClick={() => setCat(v)} className={`rounded-md px-3 py-1.5 text-sm ${cat === v ? 'bg-ink-900 text-white' : 'bg-white text-ink-600 hover:bg-ink-100'}`}>{l}</button>)}
      </div>
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !docs.length ? (
        <EmptyState title="No documents here yet" description="Upload a syllabus, study notes or past papers (PDF or TXT)." action={<Link to="/documents/upload"><Button>Upload documents</Button></Link>} />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-ink-50 text-left text-ink-500"><tr>{['Name', 'Category', 'Status', 'Pages', 'Chunks', 'Size', 'Uploaded', ''].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d._id} className="border-t border-ink-100 align-top">
                  <td className="max-w-[260px] px-4 py-3"><p className="truncate font-medium" title={d.originalName}>{d.originalName}</p>{d.topicMap?.subject && <p className="text-xs text-ink-500">Subject: {d.topicMap.subject}</p>}</td>
                  <td className="px-4 py-3"><Badge tone="brand">{CATEGORY_LABEL[d.category]}</Badge></td>
                  <td className="px-4 py-3">
                    {d.status === 'processing' && <span className="inline-flex items-center gap-1 text-ink-600"><Loader2 size={14} className="animate-spin" /> Processing</span>}
                    {d.status === 'ready' && <Badge tone="strong">Ready</Badge>}
                    {d.status === 'failed' && <div><span className="inline-flex items-center gap-1 text-weak"><AlertCircle size={14} /> Failed</span><p className="mt-1 max-w-[240px] text-xs text-ink-600">{d.error}</p></div>}
                    {d.category === 'syllabus' && d.status === 'ready' && (
                      <div className="mt-1 text-xs text-ink-500">
                        {d.analysisStatus === 'processing' && 'Building topic map…'}
                        {d.analysisStatus === 'ready' && <Link className="text-brand underline" to="/topic-map">Topic map ready</Link>}
                        {d.analysisStatus === 'failed' && <span className="text-weak">Topic map failed: {d.analysisError} <button className="ml-1 text-brand underline" onClick={() => act(d._id, () => topicMapApi.generate(d._id), 'Topic map generated')}>Retry</button></span>}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">{d.pageCount ?? '–'}</td>
                  <td className="px-4 py-3">{d.category === 'study_material' ? d.chunkCount : '–'}</td>
                  <td className="px-4 py-3">{fmtSize(d.size)}</td>
                  <td className="px-4 py-3">{fmtDate(d.createdAt)}</td>
                  <td className="px-4 py-3"><div className="flex justify-end gap-1">
                    {d.status === 'failed' && <Button size="sm" variant="secondary" loading={busyId === d._id} onClick={() => act(d._id, () => documentsApi.reprocess(d._id), 'Reprocessing started')}><RefreshCw size={13} /> Retry</Button>}
                    <Button size="sm" variant="ghost" aria-label={`Delete ${d.originalName}`} disabled={busyId === d._id} onClick={() => remove(d)}><Trash2 size={15} /></Button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
