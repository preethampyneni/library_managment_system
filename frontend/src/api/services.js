import api from './client.js';

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data.user),
};

export const booksApi = {
  list: (params) => api.get('/books', { params }).then((r) => r.data.data),
  get: (id) => api.get(`/books/${id}`).then((r) => r.data.data.book),
  create: (payload) => api.post('/books', payload).then((r) => r.data.data.book),
  update: (id, payload) => api.put(`/books/${id}`, payload).then((r) => r.data.data.book),
  remove: (id) => api.delete(`/books/${id}`).then((r) => r.data.data),
  importCsv: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api
      .post('/books/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data);
  },
};

export const requestsApi = {
  create: (bookId) => api.post('/requests', { book_id: bookId }).then((r) => r.data.data.request),
  my: () => api.get('/requests/my').then((r) => r.data.data.items),
  listAll: (params) => api.get('/requests', { params }).then((r) => r.data.data.items),
  approve: (id) => api.patch(`/requests/${id}/approve`).then((r) => r.data.data.request),
  reject: (id) => api.patch(`/requests/${id}/reject`).then((r) => r.data.data.request),
  returnBook: (id) => api.patch(`/requests/${id}/return`).then((r) => r.data.data.request),
};

export const adminApi = {
  stats: () => api.get('/dashboard/stats').then((r) => r.data.data),
  students: () => api.get('/students').then((r) => r.data.data.items),
  deleteStudent: (id) => api.delete(`/students/${id}`).then((r) => r.data.data),
  activity: (params) => api.get('/activity', { params }).then((r) => r.data.data),
  downloadHistoryCsv: async () => {
    const response = await api.get('/reports/history.csv', { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'borrowing-history.csv');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const reviewsApi = {
  list: (bookId, params) => api.get(`/books/${bookId}/reviews`, { params }).then((r) => r.data.data),
  create: (bookId, payload) => api.post(`/books/${bookId}/reviews`, payload).then((r) => r.data.data.review),
  update: (id, payload) => api.put(`/reviews/${id}`, payload).then((r) => r.data.data.review),
  remove: (id) => api.delete(`/reviews/${id}`).then((r) => r.data.data),
};
