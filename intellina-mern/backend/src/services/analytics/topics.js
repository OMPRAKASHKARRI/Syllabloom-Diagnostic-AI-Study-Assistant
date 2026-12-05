// Helpers for working with a TopicMap's [{ name, subtopics[] }] structure.

/** Flattens to leaves: each subtopic (or the unit itself when it has none), with a stable id T1..Tn. */
function leaves(topics) {
  const out = [];
  topics.forEach((unit) => {
    const subs = (unit.subtopics || []).filter(Boolean);
    if (!subs.length) out.push({ id: `T${out.length + 1}`, topic: unit.name, unit: unit.name });
    else subs.forEach((s) => out.push({ id: `T${out.length + 1}`, topic: s, unit: unit.name }));
  });
  return out;
}

/** Expands user-selected names (unit names and/or subtopic names) to leaves. */
function resolveSelection(topics, selected) {
  const all = leaves(topics);
  const wanted = new Set(selected.map((s) => s.trim().toLowerCase()));
  const picked = all.filter((l) => wanted.has(l.topic.toLowerCase()) || wanted.has(l.unit.toLowerCase()));
  // de-duplicate (a unit with no subtopics matches on both fields)
  return picked.filter((l, i) => picked.findIndex((p) => p.topic === l.topic && p.unit === l.unit) === i);
}

module.exports = { leaves, resolveSelection };
