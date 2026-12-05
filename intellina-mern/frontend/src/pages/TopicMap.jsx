import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, RefreshCw } from 'lucide-react';
import { pastPaperApi, topicMapApi } from '../api';
import { errorMessage } from '../api/client';
import useAsync from '../hooks/useAsync';
import { useToast } from '../context/ToastContext';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui';

export default function TopicMap() {
  const toast = useToast();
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
    } catch (error) {
      if (import.meta.env.DEV) console.error('[TopicMap] Failed to load topic maps:', error);
      throw error;
    }
  }, []);
  const topicMaps = mapsState.data || [];

  useEffect(() => {
    if (mapsState.loading || mapsState.error) return;
    if (!topicMaps.some((map) => map._id === subject)) {
      setSubject(topicMaps[0]?._id || '');
    }
  }, [mapsState.loading, mapsState.error, topicMaps, subject]);

  const mapState = useAsync(async () => {
    if (!subject) return null;
    try {
      const response = await topicMapApi.get(subject);
      if (!response?.topicMap || !Array.isArray(response.topicMap.topics)) {
        throw new Error('The server returned an incomplete topic map. Please try again.');
      }
      return response.topicMap;
    } catch (error) {
      if (import.meta.env.DEV) console.error('[TopicMap] Failed to load the selected topic map:', error);
      throw error;
    }
  }, [subject]);

  const analysisState = useAsync(async () => {
    if (!subject) return null;
    try {
      const response = await pastPaperApi.list(subject);
      if (!Array.isArray(response?.analyses)) {
        throw new Error('The server returned an invalid past-paper analysis response.');
      }
      return response.analyses[0] || null;
    } catch (error) {
      if (import.meta.env.DEV) console.error('[TopicMap] Failed to load past-paper weightage:', error);
      throw error;
    }
  }, [subject]);

  const map = mapState.data;
  const topics = Array.isArray(map?.topics) ? map.topics : [];
  const unitStats = Array.isArray(analysisState.data?.unitStats) ? analysisState.data.unitStats : [];
  const weight = (unit) => unitStats.find((item) => item?.unit === unit);

  const regenerate = async () => {
    if (!map?.document?._id) return;
    if (!window.confirm('Regenerate the topic map from the syllabus? Past-paper analysis for this subject will need to be re-run.')) return;
    setBusy(true);
    try {
      await topicMapApi.generate(map.document._id);
      toast.success('Topic map regenerated');
      mapState.reload();
      analysisState.reload();
    } catch (error) {
      if (import.meta.env.DEV) console.error('[TopicMap] Failed to regenerate the topic map:', error);
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  const toggle = (index) => setOpen((current) => ({ ...current, [index]: !current[index] }));

  return (
    <>
      <PageHeader
        title="Topic map"
        description="Units and topics extracted from your syllabus. Quizzes, weightage and revision plans all use this structure."
        actions={map?.document?._id && <Button variant="secondary" loading={busy} onClick={regenerate}><RefreshCw size={14} /> Regenerate</Button>}
      />
      {mapsState.loading ? <Spinner label="Loading your topic maps…" /> : mapsState.error ? <ErrorState message={mapsState.error} onRetry={mapsState.reload} /> :
        !topicMaps.length ? <EmptyState title="No topic map yet" description="Upload a syllabus; the topic map appears here once it has been analysed." action={<Link to="/documents/upload"><Button>Upload a syllabus</Button></Link>} /> :
          <>
            <div className="mb-5 max-w-sm">
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-ink-700">Subject</span>
                <select className="field" value={subject} onChange={(event) => setSubject(event.target.value)}>
                  {topicMaps.map((item) => <option key={item._id} value={item._id}>{item.subject || 'Untitled subject'}</option>)}
                </select>
              </label>
            </div>
            {!subject || mapState.loading ? <Spinner label="Loading the topic map…" /> : mapState.error ? <ErrorState message={mapState.error} onRetry={mapState.reload} /> :
              !map ? <ErrorState message="The selected topic map could not be found. Try selecting another subject or reload the list." onRetry={mapsState.reload} /> :
                <>
                  {analysisState.error && <p className="mb-4 text-sm text-weak-700" role="alert">Past-paper weightage could not be loaded: {analysisState.error}</p>}
                  {!analysisState.error && analysisState.loading && <p className="mb-4 text-sm text-ink-500" role="status">Loading past-paper weightage…</p>}
                  {!analysisState.error && !analysisState.loading && !analysisState.data && <p className="mb-4 text-sm text-ink-500">Past-paper weightage is not available yet.</p>}
                  <Card>
                    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="text-xl font-semibold">{map.subject || 'Untitled subject'}</h2>
                      <p className="text-sm text-ink-500">
                        From {map.document?.originalName || 'syllabus'} · {topics.length} units · {topics.reduce((count, unit) => count + (Array.isArray(unit?.subtopics) ? unit.subtopics.length : 0), 0)} topics
                      </p>
                    </div>
                    {!topics.length ? <p className="py-4 text-sm text-ink-500">No units or topics were found in this syllabus.</p> :
                      <ul className="divide-y divide-ink-100">
                        {topics.map((unit, index) => {
                          const subtopics = Array.isArray(unit?.subtopics) ? unit.subtopics.filter((item) => typeof item === 'string') : [];
                          const unitName = typeof unit?.name === 'string' ? unit.name : `Unit ${index + 1}`;
                          const unitWeight = weight(unitName);
                          return (
                            <li key={unitName + index} className="py-3">
                              <button className="flex w-full items-center gap-2 text-left" onClick={() => toggle(index)} aria-expanded={!!open[index]}>
                                {open[index] ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                                <span className="flex-1 font-medium">{unitName}</span>
                                {unitWeight && Number.isFinite(unitWeight.weightage) && <Badge tone="brand">{unitWeight.weightage}% of past-paper {analysisState.data?.basis === 'marks' ? 'marks' : 'questions (est.)'}</Badge>}
                                <span className="text-xs text-ink-500">{subtopics.length} topics</span>
                              </button>
                              {open[index] && <ul className="ml-6 mt-2 list-disc space-y-1 pl-4 text-sm text-ink-700">{subtopics.length ? subtopics.map((item, subIndex) => <li key={`${item}-${subIndex}`}>{item}</li>) : <li className="list-none text-ink-500">No subtopics listed in the syllabus.</li>}</ul>}
                            </li>
                          );
                        })}
                      </ul>
                    }
                  </Card>
                </>
            }
          </>
      }
    </>
  );
}
