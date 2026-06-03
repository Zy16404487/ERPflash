import axios from "axios";
import router from "@/router";

const client = axios.create({
  baseURL: "/api/v1",
  timeout: 30000,
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Try refresh
      const refreshToken = localStorage.getItem("refreshToken");
      if (refreshToken && !error.config._retry) {
        error.config._retry = true;
        try {
          const { data } = await axios.post("/api/v1/auth/refresh", { refreshToken });
          localStorage.setItem("accessToken", data.data.accessToken);
          error.config.headers.Authorization = `Bearer ${data.data.accessToken}`;
          return client(error.config);
        } catch {
          localStorage.clear();
          router.push("/login");
        }
      } else {
        localStorage.clear();
        router.push("/login");
      }
    }
    // 402 = license expired / payment required
    if (error.response?.status === 402) {
      const currentPath = window.location.pathname;
      if (currentPath !== "/license") {
        window.location.href = "/license";
      }
    }

    return Promise.reject(error);
  }
);

export default client;
