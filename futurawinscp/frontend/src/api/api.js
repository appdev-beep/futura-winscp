import axios from "axios";

const API = axios.create({
  baseURL: // after
"http://10.10.1.243:3000/api", // your backend base URL
});

// Attach token automatically
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default API;
