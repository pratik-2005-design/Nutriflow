import { useState, useEffect } from "react";
import {
  ArrowRight,
  Leaf,
  Eye,
  EyeOff,
  Moon,
  Sun,
  Droplets,
  Flame,
  TrendingUp,
  Sparkles,
} from "lucide-react";
import { api, cache, problem, store, today } from "./core";

function clearSession() {
  sessionStorage.removeItem("profile");
  store.setState({ id: 0, date: today(), revision: 0 });
  cache.clear();
}
api.interceptors.request.use((config) => {
  const id = store.getState().id;
  if (id) config.headers["X-Profile"] = String(id);
  return config;
});
api.interceptors.response.use(undefined, (error) => {
  if (
    error.response?.status === 401 &&
    store.getState().id &&
    Number(error.config.headers["X-Profile"]) === store.getState().id
  )
    clearSession();
  return Promise.reject(error);
});
export async function signOut() {
  try {
    await api.post("logout");
  } finally {
    clearSession();
  }
}

export function Login() {
  const [dark, setDark] = useState(localStorage.theme === "dark");
  const [visible, reveal] = useState(false);
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  return (
    <div className="login">
      <header>
        <div className="brand">
          <span className="logo">
            <Leaf />
          </span>
          <b>NutriFlow</b>
        </div>
        <button aria-label="Toggle theme" onClick={() => setDark(!dark)}>
          {dark ? <Sun /> : <Moon />}
        </button>
      </header>
      <section>
        <div className="intro">
          <span className="intro-pill">
            <Sparkles />
            Personal Nutrition Studio
          </span>
          <div className="plate" aria-hidden="true">
            <img src="/images/hero-nutrition.svg" alt="" />
            <span className="float-chip chip-kcal">
              <Flame />
              <b>Balanced macros</b>
            </span>
            <span className="float-chip chip-water">
              <Droplets />
              <b>Hydration sync</b>
            </span>
            <span className="float-chip chip-trend">
              <TrendingUp />
              <b>Live streaks</b>
            </span>
          </div>
          <h2>Nourish every day with clarity</h2>
          <p>
            Plan meals, log macros, track hydration, and monitor your progress
            in one calm workspace.
          </p>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const fields = new FormData(e.currentTarget);
            setBusy(true);
            fail("");
            try {
              const { data } = await api.post(
                "login",
                Object.fromEntries(fields),
              );
              sessionStorage.profile = String(data.clientId);
              store.setState({ id: data.clientId });
            } catch (e) {
              fail(problem(e));
              setBusy(false);
            }
          }}
        >
          <div>
            <h1>Welcome back</h1>
            <p>Sign in to your NutriFlow account.</p>
          </div>
          <label>
            Full name
            <input
              name="name"
              required
              autoComplete="username"
              placeholder="e.g. Rohan Mehta"
            />
          </label>
          <div>
            <label htmlFor="password">Password</label>
            <div className="password">
              <input
                id="password"
                name="password"
                required
                autoComplete="current-password"
                inputMode="numeric"
                type={visible ? "text" : "password"}
                placeholder="Enter your password"
              />
              <button
                type="button"
                className="plain"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => reveal(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </div>
          {error && (
            <p className="warn" role="alert">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Signing in..." : "Sign in"}
            <ArrowRight />
          </button>
        </form>
      </section>
    </div>
  );
}
