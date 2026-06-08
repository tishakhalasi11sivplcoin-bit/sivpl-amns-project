import axios from "axios";
const api = axios.create({
  baseURL: "/api",
  timeout: 3e4
});
const dispatchLogApi = {
  list: (params) => api.get("/dispatch-log", { params }).then((r) => r.data),
  summary: (params) => api.get("/dispatch-log/summary", { params }).then((r) => r.data),
  bulk: (rows) => api.post("/dispatch-log/bulk", { rows }).then((r) => r.data)
};
export {
  api,
  dispatchLogApi
};
