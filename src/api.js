import axios from "axios";

// One place for the API base URL and the auth header.
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Token ${token}`;
  return config;
});

// App registers what to do when the server rejects the saved token.
// The interceptor is added here, at import time, so it also covers requests
// that child components send before App's effects have run.
let unauthorizedHandler = null;

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

api.interceptors.response.use(undefined, (error) => {
  // Only react when we were signed in; a failed login attempt is also a 401.
  if (error.response?.status === 401 && localStorage.getItem("token")) {
    unauthorizedHandler?.();
  }
  return Promise.reject(error);
});

export default api;
