import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { documentsApi, pastPaperApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';
import SubjectSelect from '../components/SubjectSelect';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, ProgressBar, Spinner } from '../components/ui';

export default function PastPapers() {
  const toast = useToast();
  const [subject, setSubject] = useState('');
  const [running, setRunning] = useState(false);
  const [showQ, setShowQ] = useState(false);
  const { data, loading, error, reload } = useAsync(async () => {
    if (!subject) return null;
    const [a, d] = await Promise.all([pastPaperApi.list(subject), documentsApi.list('past_paper')]);
    return { analysis: a.analyses[0], papers: d.documents };
  }, [subject]);
  const a = data?.analysis;
  const ready = (data?.papers || []).filter((p) => p.status === 'ready');

  const run = async () => {
    setRunning(true);
    try { await pastPaperApi.analyze(subject); toast.success('Past-paper analysis complete'); await reload(true); } catch (e) { toast.error(errorMessage(e)); } finally { setRunning(false); }
  };

  return (
    <>
      <PageHeader title="Past paper analysis" description="Questions are extracted from your past papers and mapped to your syllabus topics. Weightage comes from the papers themselves." actions={subject && <Button loading={running} disabled={!ready.length} onClick={run}>{a ? 'Re-run analysis' : 'Run analysis'}</Button>} />
      <div className="mb-5 max-w-sm"><SubjectSelect value={subject} onChange={setSubject} /></div>
      {!subject ? <EmptyState title="Upload a syllabus first" description="Past papers are mapped to the topics in your syllabus." action={<Link to="/documents/upload"><Button>Upload</Button></Link>} />
        : loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : (
          <div className="space-y-6">
            {running && <Spinner label="Reading papers and mapping questions. This can take a minute…" />}
            {!ready.length && <EmptyState title="No past papers yet" description="Upload at least one past paper, wait for it to finish processing, then run the analysis." action={<Link to="/documents/upload"><Button>Upload past papers</Button></Link>} />}
            {ready.length > 0 && !a && !running && <Card className="text-sm text-ink-600">{ready.length} past paper{ready.length > 1 ? 's are' : ' is'} ready. Choose “Run analysis”.</Card>}
            {a && (
              <>
                <Card>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge tone={a.basis === 'marks' ? 'strong' : 'medium'}>{a.basis === 'marks' ? 'Weightage from marks' : 'Estimate from question frequency'}</Badge>
                    <span className="text-ink-600">{a.questions.length} questions from {a.paperCount} paper{a.paperCount > 1 ? 's' : ''}{a.unmappedQuestions > 0 && ` · ${a.unmappedQuestions} didn’t match any topic and are excluded`}</span>
                  </div>
                  {a.basis === 'frequency' && <p className="mt-2 text-sm text-medium-700">Some questions don’t state marks, so percentages are based on how many questions each topic received. Treat them as estimates.</p>}
                  {a.paperCount < 2 && <p className="mt-2 text-sm text-ink-500">With a single paper, “repeated” can’t be detected. Add more papers for better signal.</p>}
                </Card>
                <Card>
                  <h2 className="mb-3 text-lg font-semibold">Weightage by unit</h2>
                  <ResponsiveContainer width="100%" height={Math.max(140, a.unitStats.length * 36)}>
                    <BarChart data={a.unitStats.map((u) => ({ name: u.unit.slice(0, 34), weightage: u.weightage }))} layout="vertical" margin={{ left: 10, right: 20 }}>
                      <XAxis type="number" unit="%" tick={{ fontSize: 12 }} /><YAxis type="category" dataKey="name" width={200} tick={{ fontSize: 12 }} /><Tooltip formatter={(v) => `${v}%`} /><Bar dataKey="weightage" fill="#0B6E6E" radius={[0, 3, 3, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </Card>
                <Card className="overflow-x-auto p-0">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead className="bg-ink-50 text-left text-ink-500"><tr>{['Topic', 'Unit', 'Questions', 'Frequency', 'Marks', 'Weightage'].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
                    <tbody>{a.topicStats.map((t) => (
                      <tr key={t.unit + t.topic} className="border-t border-ink-100">
                        <td className="px-4 py-2.5 font-medium">{t.topic} {t.repeated && <Badge tone="brand">repeated</Badge>}</td>
                        <td className="px-4 py-2.5 text-ink-600">{t.relatedUnits.join(', ')}</td>
                        <td className="px-4 py-2.5">{t.questionCount}</td>
                        <td className="px-4 py-2.5">{t.frequency} / {a.paperCount} papers</td>
                        <td className="px-4 py-2.5">{t.totalMarks || '–'}</td>
                        <td className="w-44 px-4 py-2.5"><div className="flex items-center gap-2"><div className="flex-1"><ProgressBar value={t.weightage} label={`${t.topic} weightage`} /></div><span className="w-12 text-right">{t.weightage}%</span></div></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </Card>
                <Card>
                  <button className="font-serif text-lg font-semibold" onClick={() => setShowQ((s) => !s)}>{showQ ? 'Hide' : 'Show'} extracted questions ({a.questions.length})</button>
                  {showQ && <ul className="mt-3 divide-y divide-ink-100 text-sm">{a.questions.map((q, i) => <li key={i} className="py-2"><p>{q.text}</p><p className="text-xs text-ink-500">{q.topic === 'Unmapped' ? 'Unmapped' : `${q.unit} › ${q.topic}`}{q.marks ? ` · ${q.marks} marks` : ' · marks not stated'}</p></li>)}</ul>}
                </Card>
              </>
            )}
          </div>
        )}
    </>
  );
}
