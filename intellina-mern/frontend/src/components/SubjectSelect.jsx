import { useEffect } from 'react';
import { topicMapApi } from '../api';
import useAsync from '../hooks/useAsync';

/** Loads the user's subjects (topic maps) and selects the first one by default. */
export default function SubjectSelect({ value, onChange, allowAll = false, label = 'Subject', onLoaded }) {
  const { data, loading } = useAsync(() => topicMapApi.list(), []);
  const maps = data?.topicMaps || [];
  useEffect(() => {
    if (!data) return;
    onLoaded?.(maps);
    if (!allowAll && !value && maps.length) onChange(maps[0]._id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-ink-700">{label}</span>
      <select className="field" value={value || ''} onChange={(e) => onChange(e.target.value)} disabled={loading}>
        {allowAll && <option value="">All subjects</option>}
        {!allowAll && !maps.length && <option value="">No subjects yet – upload a syllabus</option>}
        {maps.map((m) => <option key={m._id} value={m._id}>{m.subject}</option>)}
      </select>
    </label>
  );
}
