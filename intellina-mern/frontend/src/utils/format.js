export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '–');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '–');
export const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
export const pct = (n) => (n === null || n === undefined ? '–' : `${Math.round(n * 10) / 10}%`);
export const CATEGORY_LABEL = { syllabus: 'Syllabus', study_material: 'Study material', past_paper: 'Past paper' };
export const LEVEL_COLOR = { weak: '#C0392B', medium: '#B9791A', strong: '#2A8A57' };
export const ACTIVITY_LABEL = { concept_review: 'Concept review', practice: 'Practice questions', retest: 'Self-test', recap: 'Quick recap' };
