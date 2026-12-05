const { classify } = require('./gap');

const SESSION_MAX = 45; // minutes
const SESSION_MIN = 15;
const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);

/**
 * Pure priority model.
 *  need       = 1 - performance (0.5 when untested)
 *  importance = topic weightage / max weightage (past papers)
 *  priority   = need*0.65 + importance*0.35  (or need only when no past-paper data)
 */
function prioritise(topics, hasWeightage) {
  const maxW = Math.max(0, ...topics.map((t) => t.weightage || 0));
  return topics
    .map((t) => {
      const tested = t.performance !== null && t.performance !== undefined;
      const need = tested ? 1 - t.performance / 100 : 0.5;
      const importance = hasWeightage && maxW > 0 ? (t.weightage || 0) / maxW : 0;
      const priority = hasWeightage ? need * 0.65 + importance * 0.35 : need;
      return { ...t, category: tested ? classify(t.performance) : 'untested', priority: Math.round(priority * 1000) / 1000 };
    })
    .sort((a, b) => b.priority - a.priority);
}

/**
 * Builds a day-by-day schedule.
 * topics: [{ topic, unit, performance|null, weightage, focusConcepts[] }]
 * Weak/untested/medium topics share the time budget proportionally to priority^1.5; strong topics get one short recap
 * at the end of the queue (dropped, and reported in `deferred`, if there is no time left).
 */
function buildSchedule({ topics, days, minutesPerDay, startDate, hasWeightage }) {
  const ranked = prioritise(topics, hasWeightage);
  const budget = days * minutesPerDay;
  const study = ranked.filter((t) => t.category !== 'strong');
  const strong = ranked.filter((t) => t.category === 'strong');

  const recapBudget = Math.min(strong.length * 15, Math.floor(budget * 0.1));
  const studyBudget = budget - (strong.length ? recapBudget : 0);
  const totalW = study.reduce((s, t) => s + t.priority ** 1.5, 0) || 1;

  const queue = []; // { topic, activity, minutes, sessionIdx }
  const deferred = [];
  study.forEach((t) => {
    const minutes = round5((t.priority ** 1.5 / totalW) * studyBudget);
    if (minutes < SESSION_MIN) { deferred.push(t.topic); return; }
    const sessions = Math.ceil(minutes / SESSION_MAX);
    const each = round5(minutes / sessions);
    for (let s = 0; s < sessions; s++) {
      const activity = s === 0 ? 'concept_review' : s === sessions - 1 && sessions > 2 ? 'retest' : 'practice';
      queue.push({ t, activity, minutes: each, sessionIdx: s });
    }
  });
  // first sessions of every topic come first (highest priority earliest), then follow-up sessions
  queue.sort((a, b) => a.sessionIdx - b.sessionIdx || b.t.priority - a.t.priority);
  strong.forEach((t) => queue.push({ t, activity: 'recap', minutes: 15, sessionIdx: 99 }));

  const schedule = Array.from({ length: days }, (_, i) => ({ date: addDays(startDate, i), tasks: [], used: 0 }));
  let d = 0;
  for (const item of queue) {
    while (d < days && schedule[d].used + item.minutes > minutesPerDay && schedule[d].used > 0) d++;
    if (d >= days) { if (!deferred.includes(item.t.topic)) deferred.push(item.t.topic); continue; }
    schedule[d].used += item.minutes;
    schedule[d].tasks.push({
      topic: item.t.topic, unit: item.t.unit, activity: item.activity, minutes: item.minutes,
      priority: item.t.priority, category: item.t.category, focusConcepts: item.t.focusConcepts || [], completed: false,
    });
  }
  return { schedule: schedule.map(({ date, tasks }) => ({ date, tasks })), deferred };
}

function addDays(yyyyMmDd, n) {
  const d = new Date(`${yyyyMmDd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function progress(schedule) {
  const tasks = schedule.flatMap((d) => d.tasks);
  const done = tasks.filter((t) => t.completed).length;
  return { total: tasks.length, completed: done, percentage: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}

module.exports = { prioritise, buildSchedule, progress, addDays };
