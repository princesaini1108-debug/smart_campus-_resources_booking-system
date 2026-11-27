const BASE = import.meta.env.VITE_API_BASE || '/api';
const TOKEN_KEY = 'campusBookingToken';
const USER_KEY = 'campusBookingUser';

export const session = {
  token: () => localStorage.getItem(TOKEN_KEY) || '',
  user: () => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  },
  save: (token, user) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
};

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && session.token()) headers.Authorization = `Bearer ${session.token()}`;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new ApiError('Could not connect to the API server. Ensure the backend server is running on port 4000.', 0);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) {
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status);
  }
  return data;
}

export const api = {
  health: () => request('/health', { auth: false }),
  login: (email, password) => request('/login', { method: 'POST', body: { email, password }, auth: false }),
  signup: (payload) => request('/signup', { method: 'POST', body: payload, auth: false }),
  logout: () => request('/logout', { method: 'POST' }),
  resources: (search = '') => request(`/resources${search ? `?search=${encodeURIComponent(search)}` : ''}`, { auth: false }),
  resourceSchedule: (id) => request(`/resources/${id}/schedule`),
  setResourceStatus: (id, status) => request(`/resources/${id}/status`, { method: 'PATCH', body: { status } }),
  bookings: () => request('/bookings'),
  createBooking: (payload) => request('/bookings', { method: 'POST', body: payload }),
  cancelBooking: (id) => request(`/bookings/${id}`, { method: 'DELETE' }),
  decide: (id, decision, remarks = null) => request(`/bookings/${id}/decision`, { method: 'PATCH', body: { decision, remarks } }),
  reports: () => request('/maintenance-reports', { auth: false }),
  addReport: (payload) => request('/maintenance-reports', { method: 'POST', body: payload, auth: false }),
  updateReportStatus: (id, status) => request(`/maintenance-reports/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } })
};
