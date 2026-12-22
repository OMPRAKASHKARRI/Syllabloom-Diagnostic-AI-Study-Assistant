import api from './client';

const d = (p) => p.then((r) => r.data);

export const authApi = {
  register: (body) => d(api.post('/auth/register', body)),
  login: (body) => d(api.post('/auth/login', body)),
  me: () => d(api.get('/auth/me')),
  updateProfile: (body) => d(api.patch('/auth/me', body)),
  logout: () => d(api.post('/auth/logout')),
};
export const documentsApi = {
  list: (category) => d(api.get('/documents', { params: category ? { category } : {} })),
  upload: (formData, onProgress) =>
    d(api.post('/documents', formData, { onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)) })),
  reprocess: (id) => d(api.post(`/documents/${id}/reprocess`)),
  remove: (id) => d(api.delete(`/documents/${id}`)),
  downloadDemo: async (key) => {
    const response = await api.get(`/demo/resources/${key}/download`, { responseType: 'blob' });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = response.headers['content-disposition']?.match(/filename="([^"]+)"/)?.[1] || `${key}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  },
};
export const demoApi = {
  resources: () => d(api.get('/demo/resources')),
  activate: () => d(api.post('/demo/activate')),
};
export const topicMapApi = {
  list: () => d(api.get('/topic-maps')),
  get: (id) => d(api.get(`/topic-maps/${id}`)),
  generate: (documentId) => d(api.post('/topic-maps/generate', { documentId })),
  remove: (id) => d(api.delete(`/topic-maps/${id}`)),
};
export const pastPaperApi = {
  list: (topicMapId) => d(api.get('/past-papers', { params: topicMapId ? { topicMapId } : {} })),
  analyze: (topicMapId, documentIds) => d(api.post('/past-papers/analyze', { topicMapId, documentIds })),
};
export const tutorApi = {
  ask: (body) => d(api.post('/tutor/ask', body)),
  conversations: () => d(api.get('/tutor/conversations')),
  conversation: (id) => d(api.get(`/tutor/conversations/${id}`)),
  remove: (id) => d(api.delete(`/tutor/conversations/${id}`)),
};
export const quizApi = {
  generate: (body) => d(api.post('/quizzes/generate', body)),
  list: () => d(api.get('/quizzes')),
  get: (id) => d(api.get(`/quizzes/${id}`)),
  submit: (id, answers) => d(api.post(`/quizzes/${id}/submit`, { answers })),
  attempts: () => d(api.get('/quizzes/attempts')),
  attempt: (id) => d(api.get(`/quizzes/attempts/${id}`)),
};
export const gapApi = {
  list: () => d(api.get('/gap-reports')),
  cumulative: (topicMapId) => d(api.get('/gap-reports/cumulative', { params: topicMapId ? { topicMapId } : {} })),
  get: (id) => d(api.get(`/gap-reports/${id}`)),
};
export const revisionApi = {
  list: () => d(api.get('/revision-plans')),
  get: (id) => d(api.get(`/revision-plans/${id}`)),
  generate: (body) => d(api.post('/revision-plans/generate', body)),
  toggleTask: (id, taskId, completed) => d(api.patch(`/revision-plans/${id}/tasks/${taskId}`, { completed })),
  remove: (id) => d(api.delete(`/revision-plans/${id}`)),
};
export const analyticsApi = {
  dashboard: () => d(api.get('/analytics/dashboard')),
  weightage: (topicMapId) => d(api.get('/analytics/weightage', { params: topicMapId ? { topicMapId } : {} })),
  topicPerformance: (topicMapId) => d(api.get('/analytics/topic-performance', { params: topicMapId ? { topicMapId } : {} })),
};
