import axios from 'axios';

export const TOKEN_KEY = 'lostfound_token';

// Where the API lives. Locally this is empty and Vite forwards /api and
// /uploads to the Express server. After deploying, set VITE_API_URL.
export const API_ORIGIN = import.meta.env.VITE_API_URL || '';

const api = axios.create({ baseURL: `${API_ORIGIN}/api`, timeout: 20000 });

// Attach the JWT to every request if we have one.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Lets the auth context log out when the server says the token is no longer valid.
let onUnauthorized = () => {};
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const isLoginCall = url.startsWith('/auth/login') || url.startsWith('/auth/register');
    if (error.response?.status === 401 && !isLoginCall) onUnauthorized();
    return Promise.reject(error);
  }
);

// Full URL of an uploaded photo ("/uploads/abc.jpg" -> usable <img src>).
export function photoUrl(path) {
  return path ? `${API_ORIGIN}${path}` : null;
}

// Turns any axios error into what the UI shows:
//   { message, messageKey, fieldErrors: { field: message } }
// messageKey is set for network problems, so the UI can translate them.
export function parseApiError(error) {
  if (!error.response) {
    const messageKey = error.code === 'ECONNABORTED' ? 'common.timeout' : 'common.serverDown';
    return { message: '', messageKey, fieldErrors: {} };
  }
  const { message, details } = error.response.data || {};
  const fieldErrors = {};
  for (const d of details || []) {
    if (!fieldErrors[d.field]) fieldErrors[d.field] = d.message;
  }
  return { message: message || '', messageKey: message ? null : 'common.somethingWrong', fieldErrors };
}

export default api;
