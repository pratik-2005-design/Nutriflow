import axios from "axios";
import { useQuery, QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
export type Row = Record<string, any>;
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  withCredentials: true,
  timeout: 45000,
});
export const cache = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000,
      retry: (attempt, error) =>
        attempt < 1 &&
        (!axios.isAxiosError(error) ||
          !error.response ||
          error.response.status >= 500),
    },
  },
});
export function useRead<T = Row>(
  url: string,
  params: Row = {},
  enabled = true,
) {
  return useQuery<T>({
    queryKey: [url, params],
    staleTime: params.size ? 120000 : 30000,
    enabled,
    queryFn: async ({ signal }) =>
      (await api.get(url, { params, signal })).data,
  });
}
export function problem(error: unknown) {
  if (axios.isAxiosError(error)) {
    const d = error.response?.data;
    return d?.message
      ? d.message +
          " " +
          Object.entries(d.fieldErrors || {})
            .map(([k, v]) => k + " " + v)
            .join(", ")
      : "Cannot reach the server. Check your connection and try again.";
  }
  return "Check the form and try again.";
}
export function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function nowTime() {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
}
export function mealTypeFromTime(time?: string | null) {
  if (!time) return "Lunch";
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h)) return "Lunch";
  const minutes = h * 60 + (Number.isNaN(m) ? 0 : m);
  if (minutes >= 240 && minutes < 660) return "Breakfast"; // 04:00–10:59
  if (minutes >= 660 && minutes < 930) return "Lunch"; // 11:00–15:29
  if (minutes >= 930 && minutes < 1140) return "Snacks"; // 15:30–18:59
  return "Dinner"; // 19:00–03:59
}
export function shift(day: string, n: number) {
  return new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
}
export const fmt = (
  day: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) =>
  new Date(day + "T00:00:00Z").toLocaleDateString("en-GB", {
    ...options,
    timeZone: "UTC",
  });
export const store = create<{ id: number; date: string; revision: number }>(
  () => ({
    id: Number(sessionStorage.profile) || 0,
    date: today(),
    revision: 0,
  }),
);
export function changed() {
  store.setState((s) => ({ revision: s.revision + 1 }));
  return cache.invalidateQueries();
}
export const slots = ["Breakfast", "Lunch", "Snacks", "Dinner"];
export const ids: Record<string, string> = {
  clients: "clientId",
  "meal-logs": "logId",
  "diet-plans": "planId",
  "weight-logs": "weightId",
  "water-logs": "waterId",
};
export const labels: Record<string, string> = {
  clients: "profile",
  "meal-logs": "meal",
  "diet-plans": "plan",
  "weight-logs": "weight",
  "water-logs": "water",
};
export function csv(rows: Row[]) {
  if (!rows.length) return "";
  const fields = Object.keys(rows[0]);
  const escape = (x: unknown) =>
    '"' +
    (typeof x === "string" && /^[\s]*[=+@-]/.test(x) ? "'" : "") +
    String(x ?? "").replaceAll('"', '""') +
    '"';
  return [fields, ...rows.map((row) => fields.map((k) => row[k]))]
    .map((line) => line.map(escape).join(","))
    .join("\r\n");
}
export function download(rows: Row[], name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\ufeff", csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  link.download = name + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
