import api from './client';

// One function per endpoint. Components call these instead of building URLs.
// Every response is { success, data }, so each function returns `data`.
const data = (r) => r.data.data;

// Build multipart form data (used when a photo may be attached).
// Empty strings are sent, so a field can be cleared; undefined/null are skipped.
function toFormData(fields, photo) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null) form.append(key, value);
  }
  if (photo) form.append('photo', photo);
  return form;
}

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then(data),
  login: (payload) => api.post('/auth/login', payload).then(data),
  me: () => api.get('/auth/me').then((r) => r.data.data.user),
};

export const boardApi = {
  list: (params) => api.get('/board', { params }).then(data),
  get: (id) => api.get(`/board/${id}`).then(data),
};

export const claimsApi = {
  create: (fields, photo) => api.post('/claims', toFormData(fields, photo)).then(data),
  mine: () => api.get('/claims/mine').then(data),
  cancel: (id) => api.delete(`/claims/${id}`).then(data),
  queue: (status = 'pending') => api.get('/claims', { params: { status } }).then(data),
  get: (id) => api.get(`/claims/${id}`).then(data),
  approve: (id, checks) => api.post(`/claims/${id}/approve`, { checks }).then(data),
  reject: (id, reason) => api.post(`/claims/${id}/reject`, { reason }).then(data),
};

export const itemsApi = {
  create: (fields, photo) => api.post('/items', toFormData(fields, photo)).then(data),
  mine: () => api.get('/items/mine').then(data),
  register: (params) => api.get('/items', { params }).then(data),
  get: (id) => api.get(`/items/${id}`).then(data),
  update: (id, fields, photo) => api.patch(`/items/${id}`, toFormData(fields, photo)).then(data),
  dispose: (id, note) => api.post(`/items/${id}/dispose`, { note }).then(data),
  stats: () => api.get('/items/stats').then(data),
  handoverLookup: (roll) => api.get('/items/handover', { params: { roll } }).then(data),
  handover: (id, payload) => api.post(`/items/${id}/handover`, payload).then(data),
  // The CSV needs the login token, so it is fetched as a file, not opened as a link.
  exportCsv: () => api.get('/items/export.csv', { responseType: 'blob' }).then((r) => r.data),
};

export const usersApi = {
  staff: () => api.get('/users/staff').then(data),
  createStaff: (payload) => api.post('/users/staff', payload).then(data),
};
