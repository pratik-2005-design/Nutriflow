import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  NavLink,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  Leaf,
  LayoutDashboard,
  UserRound,
  LogOut,
  ClipboardList,
  Utensils,
  ChartNoAxesCombined,
  Sparkles,
  FileText,
  PanelLeft,
  Sun,
  Moon,
  Plus,
  ChevronRight,
  Trash2,
  Pencil,
  Printer,
  Download,
  Droplets,
  Flame,
  Menu,
  ArrowRight,
  CalendarDays,
  X,
  Ruler,
  Scale,
  Target,
  Activity,
  Wallet,
  UtensilsCrossed,
  HeartPulse,
  Mail,
  Phone,
  Bell,
} from "lucide-react";
import {
  cache,
  store,
  useRead,
  api,
  changed,
  problem,
  slots,
  ids,
  labels,
  today,
  shift,
  fmt,
  download,
  type Row,
} from "./core";
import { Login, signOut } from "./Login";
import { Assistant } from "./Assistant";
import {
  Avatar,
  Badge,
  EmptyState,
  HydrationMeter,
  MacroPill,
  MealSlotIcon,
  StatCard,
} from "./components/UI";
import "@fontsource-variable/inter";
import "./index.css";

const Charts = lazy(() => import("./Charts"));
const Editor = lazy(() =>
  import("./Editor").then((module) => ({ default: module.Editor })),
);
const navigation = [
  ["", "Dashboard", LayoutDashboard],
  ["profile", "My profile", UserRound],
  ["diet-plans", "Diet Plans", ClipboardList],
  ["meal-logs", "Meal Logs", Utensils],
  ["progress", "Progress", ChartNoAxesCombined],
  ["assistant", "AI Assistant", Sparkles],
  ["reports", "Reports", FileText],
] as const;
const statMeta = [
  ["calories", "Calories (kcal)", Flame, "green"],
  ["entries", "Foods logged", Utensils, "blue"],
  ["waterMl", "Water (ml)", Droplets, "violet"],
  ["streak", "Day streak", CalendarDays, "amber"],
] as const;
type Edit = (kind: string, row?: Row) => void;
const reminders = new Set<string>();

function App() {
  const { id } = store();
  const nav = useNavigate();
  const path = useLocation().pathname.split("/")[1];
  useEffect(() => {
    if (!id || !navigation.some(([url]) => url === path))
      nav(id ? "/" : "/login", { replace: true });
  }, [id, path, nav]);
  const detail = useRead("clients/" + id, {}, !!id);
  if (!id) return <Login />;
  if (detail.isError)
    return (
      <div className="content">
        <Retry />
        <button onClick={signOut}>Sign out</button>
      </div>
    );
  if (!detail.data)
    return (
      <div className="content">
        <Loading />
      </div>
    );
  return (
    <Home
      client={detail.data}
      page={navigation.some(([url]) => url === path) ? path : ""}
    />
  );
}

function Home({ client, page }: { client: Row; page: string }) {
  const { id, date, revision } = store();
  const [editor, edit] = useState<{ kind: string; row: Row }>(),
    [notice, tell] = useState(""),
    [drawer, open] = useState(false);
  const [dark, theme] = useState(localStorage.theme === "dark"),
    [mini, collapse] = useState(localStorage.sidebar === "mini"),
    [remind, enable] = useState(false);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
    localStorage.sidebar = mini ? "mini" : "full";
  }, [dark, mini]);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => tell(""), 4500);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  useEffect(() => {
    if (!remind || !client) return;
    const check = () => {
      const hour = Number(
        new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
        }).format(new Date()),
      );
      const slot = slots[[8, 13, 16, 20].indexOf(hour)],
        key = id + today() + slot;
      if (slot && !reminders.has(key)) {
        reminders.add(key);
        tell(client.fullName + " · Time to log " + slot);
      }
    };
    const timer = setInterval(check, 30000);
    check();
    return () => clearInterval(timer);
  }, [remind, id, client]);
  const show: Edit = (kind, row = {}) => edit({ kind, row });
  const daily = useRead("clients/" + id + "/daily-summary", { date }, !!id);
  const heading = navigation.find(([url]) => url === page)?.[1] || "Dashboard";
  const action =
    page === "diet-plans" || page === "profile"
      ? "diet-plans"
      : page === "progress"
        ? "weight-logs"
        : "meal-logs";
  return (
    <div className={(mini ? "mini " : "") + (drawer ? "opened" : "")}>
      {drawer && (
        <button
          aria-label="Dismiss menu"
          className="shade"
          onClick={() => open(false)}
        />
      )}
      <aside>
        <div className="brand">
          <span className="logo">
            <Leaf />
          </span>
          <b>NutriFlow</b>
          <button
            className="mobile"
            onClick={() => open(false)}
            aria-label="Close menu"
          >
            <X />
          </button>
        </div>
        <small>Workspace</small>
        <nav>
          {navigation.map(([url, name, Icon]) => (
            <NavLink
              key={url}
              to={"/" + url}
              end={!url}
              title={name}
              onClick={() => open(false)}
            >
              <Icon />
              <span>{name}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidefoot">
          <button
            className="plain desktop"
            aria-label="Collapse sidebar"
            onClick={() => collapse(!mini)}
          >
            <PanelLeft />
            <span>{mini ? "Expand" : "Collapse menu"}</span>
          </button>
          <NavLink
            to="/profile"
            aria-label="Open profile"
            title="My profile"
            className={({ isActive }) =>
              `profile${isActive ? " active" : ""}`
            }
            onClick={() => open(false)}
          >
            <Avatar name={client.fullName} size="sm" status />
            <div className="profile-meta">
              <b>{client.fullName}</b>
              <small>Personal workspace</small>
            </div>
            <ChevronRight className="profile-chevron" />
          </NavLink>
        </div>
      </aside>
      <main>
        <div className="toolbar">
          <button
            className="mobile"
            aria-label="Open menu"
            onClick={() => open(true)}
          >
            <Menu />
          </button>
          <span className="desktop crumb">
            Workspace <ChevronRight /> <b>{heading}</b>
          </span>
          <div className="grow" />
          <div className="date">
            <CalendarDays />
            <input
              aria-label="Selected date"
              type="date"
              value={date}
              onChange={(e) =>
                e.target.value && store.setState({ date: e.target.value })
              }
            />
          </div>
          <button aria-label="Sign out" title="Sign out" onClick={signOut}>
            <LogOut />
            <span className="desktop">Sign out</span>
          </button>
          <button aria-label="Toggle theme" onClick={() => theme(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
        </div>
        <div className="content">
          {page !== "profile" && (
            <header className="heading">
              <div>
                <h1>{heading}</h1>
                <p>
                  {client.fullName +
                    " \u00b7 " +
                    fmt(date, { dateStyle: "long" })}
                </p>
              </div>
              {!["assistant", "reports"].includes(page) && (
                <button className="primary" onClick={() => show(action)}>
                  <Plus />
                  {action === "meal-logs"
                    ? "Quick Log"
                    : "Add " + labels[action]}
                </button>
              )}
            </header>
          )}
          <Suspense fallback={<Loading />}>
            {daily.isError && <Retry />}
            <Workspace
              key={[page, id, date].join(":")}
              {...{
                client,
                show,
                page,
                revision,
                remind,
                enable,
                action,
              }}
              daily={daily.data || {}}
            />
          </Suspense>
        </div>
      </main>
      {editor && (
        <Suspense fallback={<Loading />}>
          <Editor
            {...editor}
            client={client || {}}
            close={(saved) => {
              edit(undefined);
              if (saved) tell("Saved successfully");
            }}
          />
        </Suspense>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}

function Retry() {
  return (
    <article role="alert" className="nf-retry">
      <span>Unable to load records.</span>
      <button onClick={() => cache.invalidateQueries()}>Retry</button>
    </article>
  );
}

function Loading() {
  return (
    <article className="loading" role="status">
      Loading records…
    </article>
  );
}

function Workspace({
  page,
  client,
  daily,
  show,
  revision,
  remind,
  enable,
  action,
}: {
  page: string;
  client: Row;
  daily: Row;
  show: Edit;
  revision: number;
  remind: boolean;
  enable: (v: boolean) => void;
  action: string;
}) {
  const { id, date } = store(),
    nav = useNavigate();
  const dashboard = useRead("dashboard/summary", {}, !page);
  const week = useRead<Row[]>(
    "clients/" + id + "/weekly-summary",
    { endDate: date },
    !page,
  );
  const [error, fail] = useState(""),
    [tab, choose] = useState("diet-plans");
  const [params, filter] = useSearchParams(),
    index = Number(params.get("page")) || 0;
  const status = params.get("status") || "";
  const section = page === "profile" ? tab : page;
  const records = useRead(
    section,
    {
      page: index,
      size: section === "meal-logs" ? 100 : 10,
      clientId: id,
      ...(section === "meal-logs" && { date }),
      ...(section === "diet-plans" && { status }),
    },
    ["diet-plans", "meal-logs"].includes(section),
  );
  const weights = useRead(
    "weight-logs",
    { clientId: id, size: 200 },
    page === "progress",
  );
  const waters = useRead(
    "water-logs",
    { clientId: id, from: date, to: date, size: 200 },
    page === "progress",
  );
  async function remove(kind: string, row: Row) {
    if (!confirm("Delete this " + labels[kind] + "? This cannot be undone."))
      return;
    try {
      await api.delete(kind + "/" + row[ids[kind]]);
      await changed();
    } catch (e) {
      fail(problem(e));
    }
  }
  async function removeMealGroup(group: Row[]) {
    if (
      !confirm(
        `Delete this meal (${group.length} items)? This cannot be undone.`,
      )
    )
      return;
    try {
      for (const item of group) {
        await api.delete("meal-logs/" + item.logId);
      }
      await changed();
    } catch (e) {
      fail(problem(e));
    }
  }
  function actions(kind: string, row: Row) {
    return (
      <div className="row actions">
        <button
          aria-label={"Edit " + labels[kind]}
          onClick={() => show(kind, row)}
        >
          <Pencil />
        </button>
        <button
          aria-label={"Delete " + labels[kind]}
          onClick={() => remove(kind, row)}
        >
          <Trash2 />
        </button>
      </div>
    );
  }
  const rows: Row[] = records.data?.items || [],
    history: Row[] = weights.data?.items || [];
  const start = history.at(-1)?.weightKg,
    target = client.targetWeightKg;
  const percentage =
    target && start && start !== target
      ? Math.round(((client.weightKg - start) * 100) / (target - start))
      : null;
  const plan = client.activePlan;

  if (page === "assistant")
    return (
      <Assistant
        key={id}
        client={client}
        daily={daily}
        review={(prompt) => show("meal-logs", { prompt })}
      />
    );

  if (page === "reports") return <Reports {...{ client, daily, revision }} />;

  if (!page) {
    const firstName = client.fullName.split(" ")[0];
    return (
      <>
        <section className="nf-hero">
          <div className="nf-hero-copy">
            <div className="row nf-hero-badges">
              <Badge tone="green">{client.fitnessGoal || "Wellness"}</Badge>
              {plan && <Badge tone="blue">{plan.planName}</Badge>}
            </div>
            <h2 className="nf-hero-title">Good to see you, {firstName}</h2>
            <p className="nf-hero-desc">
              {daily.remaining != null && daily.remaining > 0
                ? `You have ${daily.remaining.toLocaleString()} kcal remaining today. Keep your streak alive.`
                : daily.excess
                  ? `You are ${daily.excess.toLocaleString()} kcal above today’s target. Review your meals anytime.`
                  : "Log your meals and hydration to track daily balance in real time."}
            </p>
            <div className="row nf-hero-actions">
              <button className="primary" onClick={() => show("meal-logs")}>
                <Plus />
                Log a meal
              </button>
              <button onClick={() => nav("/assistant")}>
                <Sparkles />
                Ask AI Assistant
              </button>
            </div>
          </div>
          <div className="nf-hero-art" aria-hidden="true">
            <img src="/images/hero-nutrition.svg" alt="" />
          </div>
        </section>

        <div className="stats">
          {statMeta.map(([field, name, Icon, tone]) => (
            <StatCard
              key={field}
              label={name}
              value={daily[field] ?? "—"}
              tone={tone}
              icon={<Icon />}
              sub={
                field === "calories" && daily.target
                  ? `of ${daily.target.toLocaleString()} goal`
                  : field === "waterMl" && client.dailyWaterTargetMl
                    ? `of ${client.dailyWaterTargetMl.toLocaleString()} goal`
                    : field === "streak"
                      ? "consecutive days"
                      : "entries today"
              }
            />
          ))}
        </div>
        {(dashboard.isError || week.isError) && <Retry />}
        <header className="person">
          <div className="row">
            <Avatar name={client.fullName} size="md" status />
            <div>
              <h2>{client.fullName}</h2>
              <small>
                {client.dietaryPreference || "Flexible"} ·{" "}
                {client.preferredCuisine || "All cuisines"}
              </small>
            </div>
            <em>{client.fitnessGoal}</em>
          </div>
          <button className="link" onClick={() => nav("/profile")}>
            View profile <ArrowRight />
          </button>
        </header>
        <div className="split">
          <article className="nf-card">
            <header>
              <div>
                <h2>Calorie intake</h2>
                <small>
                  {fmt(shift(date, -6))} – {fmt(date)}
                </small>
              </div>
              <div className="legend">
                <span />
                Logged <span />
                Target
              </div>
            </header>
            {week.data ? <Charts days={week.data} /> : <Loading />}
          </article>
          <Nutrition daily={daily} />
        </div>
        <article className="nf-card">
          <header>
            <div>
              <h2>Recent activity</h2>
              <small>Latest logged meals across your plan</small>
            </div>
            <button className="link" onClick={() => nav("/meal-logs")}>
              Meal logs <ArrowRight />
            </button>
          </header>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Food</th>
                  <th>Meal</th>
                  <th>Date</th>
                  <th>Calories</th>
                </tr>
              </thead>
              <tbody>
                {dashboard.data?.recent?.length ? (
                  dashboard.data.recent.map((r: Row, i: number) => (
                    <tr key={i}>
                      <td>
                        <div className="row nf-food-cell">
                          <MealSlotIcon slot={r.mealType || "Lunch"} />
                          <b>{r.foodName}</b>
                        </div>
                      </td>
                      <td>
                        <Badge tone="slate">{r.mealType}</Badge>
                      </td>
                      <td>{fmt(r.mealDate)}</td>
                      <td>
                        <Badge tone="green">{r.calories} kcal</Badge>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4}>
                      <EmptyState
                        title="No meals logged yet"
                        description="Start by logging your first meal of the day."
                        action={
                          <button
                            className="primary"
                            onClick={() => show("meal-logs")}
                          >
                            <Plus />
                            Quick Log
                          </button>
                        }
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </article>
      </>
    );
  }

  if (page === "progress")
    return (
      <>
        {error && <p className="warn">{error}</p>}
        {(weights.isError || waters.isError) && <Retry />}
        <div className="split">
          <article className="nf-card">
            <header>
              <div>
                <h2>Weight history</h2>
                <small>
                  {start ?? "—"} kg starting · {client.weightKg} kg current ·{" "}
                  {target ?? "—"} kg goal ·{" "}
                  {percentage == null ? "—" : percentage + "%"}
                </small>
              </div>
              <Badge tone="green">
                {percentage == null ? "Tracking" : `${percentage}% goal`}
              </Badge>
            </header>
            <div className="nf-mini-kpis">
              <div>
                <small>Starting</small>
                <b>{start ?? "—"} kg</b>
              </div>
              <div>
                <small>Current</small>
                <b>{client.weightKg} kg</b>
              </div>
              <div>
                <small>Target</small>
                <b>{target ?? "—"} kg</b>
              </div>
            </div>
            <Charts days={[...history].reverse()} weight goal={target} />
          </article>
          <article className="nf-card nf-hydration-card">
            <h2>
              <Droplets />
              Hydration
            </h2>
            <HydrationMeter
              current={daily.waterMl || 0}
              target={client.dailyWaterTargetMl}
            />
            <button className="primary" onClick={() => show("water-logs")}>
              <Plus />
              Log water
            </button>
            <div className="nf-streak-box">
              <span className="nf-streak-icon">
                <Flame />
              </span>
              <div>
                <b>{daily.streak ?? 0} day streak</b>
                <small>Keep logging consistently to build momentum</small>
              </div>
            </div>
            <label className="row nf-reminder-toggle">
              <Bell />
              <span className="grow">Meal reminders in this tab</span>
              <input
                type="checkbox"
                checked={remind}
                onChange={(e) => enable(e.target.checked)}
              />
            </label>
            <small>Scheduled for 08:00, 13:00, 16:00 and 20:00 IST</small>
          </article>
        </div>
        <div className="nf-two-col">
          {["weight-logs", "water-logs"].map((kind, i) => {
            const list: Row[] = i ? waters.data?.items || [] : history;
            return (
              <article className="nf-card" key={kind}>
                <header>
                  <h2>{i ? "Water today · " + fmt(date) : "Measurements"}</h2>
                  <Badge tone={i ? "blue" : "green"}>{list.length}</Badge>
                </header>
                {list.length ? (
                  <div className="nf-record-list">
                    {list.map((r: Row) => (
                      <div className="nf-record-item" key={r[ids[kind]]}>
                        <div className="row">
                          <span className={`nf-record-dot ${i ? "blue" : "green"}`}>
                            {i ? <Droplets /> : <Scale />}
                          </span>
                          <div>
                            <b>
                              {i ? r.quantityMl + " ml" : r.weightKg + " kg"}
                            </b>
                            <small>
                              {i
                                ? new Date(r.recordedAt + "Z").toLocaleTimeString(
                                    "en-GB",
                                    { timeZone: "Asia/Kolkata" },
                                  )
                                : fmt(r.recordedDate, { dateStyle: "medium" })}
                            </small>
                          </div>
                        </div>
                        {actions(kind, r)}
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title={i ? "No water logged" : "No measurements yet"}
                    description={
                      i
                        ? "Tap Log water to record your hydration."
                        : "Add a weight entry to start your trend line."
                    }
                  />
                )}
              </article>
            );
          })}
        </div>
      </>
    );

  return (
    <>
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
      {page === "profile" && (
        <>
          <article className="nf-profile-card">
            <div className="nf-profile-cover">
              <img src="/images/profile-cover.svg" alt="" aria-hidden="true" />
            </div>
            <div className="nf-profile-body">
              <div className="nf-profile-top">
                <Avatar
                  name={client.fullName}
                  size="xl"
                  status
                  className="nf-profile-avatar"
                />
                <div className="nf-profile-identity">
                  <div className="row">
                    <h1>{client.fullName}</h1>
                    <Badge tone="green">{client.fitnessGoal}</Badge>
                    {plan && <Badge tone="blue">{plan.planName}</Badge>}
                  </div>
                  <p className="nf-profile-sub">
                    <Mail /> {client.email}
                    {client.phone && (
                      <>
                        {" · "}
                        <Phone /> {client.phone}
                      </>
                    )}
                  </p>
                </div>
                <div className="row nf-profile-actions">
                  <button onClick={() => show("clients", client)}>
                    <Pencil />
                    Edit profile
                  </button>
                  <button onClick={() => nav("/progress")}>
                    <Scale />
                    Measurements
                  </button>
                  <button className="primary" onClick={() => show(action)}>
                    <Plus />
                    Add {labels[action]}
                  </button>
                </div>
              </div>

              <div className="nf-profile-metrics">
                <div className="nf-metric-tile">
                  <span className="nf-metric-icon green">
                    <HeartPulse />
                  </span>
                  <div>
                    <small>Body Mass Index</small>
                    <b>BMI {client.bmi ?? "—"}</b>
                  </div>
                </div>
                <div className="nf-metric-tile">
                  <span className="nf-metric-icon blue">
                    <Ruler />
                  </span>
                  <div>
                    <small>Height</small>
                    <b>{client.heightCm ?? "—"} cm</b>
                  </div>
                </div>
                <div className="nf-metric-tile">
                  <span className="nf-metric-icon violet">
                    <Scale />
                  </span>
                  <div>
                    <small>Current Weight</small>
                    <b>{client.weightKg ?? "—"} kg</b>
                  </div>
                </div>
                <div className="nf-metric-tile">
                  <span className="nf-metric-icon amber">
                    <Target />
                  </span>
                  <div>
                    <small>Target Weight</small>
                    <b>{client.targetWeightKg ?? "—"} kg</b>
                  </div>
                </div>
                <div className="nf-metric-tile">
                  <span className="nf-metric-icon blue">
                    <Droplets />
                  </span>
                  <div>
                    <small>Water Target</small>
                    <b>
                      {client.dailyWaterTargetMl
                        ? `${client.dailyWaterTargetMl.toLocaleString()} ml`
                        : "—"}
                    </b>
                  </div>
                </div>
                <div className="nf-metric-tile">
                  <span className="nf-metric-icon green">
                    <Wallet />
                  </span>
                  <div>
                    <small>Daily Budget</small>
                    <b>
                      {client.dailyBudget != null
                        ? `₹${client.dailyBudget}`
                        : "—"}
                    </b>
                  </div>
                </div>
              </div>

              <div className="nf-profile-details">
                <div>
                  <small>
                    <UtensilsCrossed /> Dietary preference
                  </small>
                  <b>{client.dietaryPreference || "Not specified"}</b>
                </div>
                <div>
                  <small>
                    <Activity /> Activity level
                  </small>
                  <b>{client.activityLevel || "Not specified"}</b>
                </div>
                <div>
                  <small>Preferred cuisine</small>
                  <b>{client.preferredCuisine || "Any"}</b>
                </div>
                <div>
                  <small>Active plan</small>
                  <b>
                    {plan?.planName || "No active plan"}
                    {plan?.endDate && ` · ends ${plan.endDate}`}
                  </b>
                </div>
                <div>
                  <small>Food allergies</small>
                  <b>{client.foodAllergies || "None listed"}</b>
                </div>
                <div>
                  <small>Food dislikes</small>
                  <b>{client.foodDislikes || "None listed"}</b>
                </div>
                <div>
                  <small>Date of birth</small>
                  <b>
                    {client.dateOfBirth
                      ? fmt(client.dateOfBirth, { dateStyle: "medium" })
                      : "—"}
                  </b>
                </div>
                <div>
                  <small>Gender</small>
                  <b>{client.gender || "—"}</b>
                </div>
              </div>
            </div>
          </article>

          <div className="tabs">
            {["diet-plans", "meal-logs"].map((t, i) => (
              <button
                className={tab === t ? "chosen" : ""}
                key={t}
                onClick={() => choose(t)}
              >
                {i ? <Utensils /> : <ClipboardList />}
                {i ? "Meals" : "Plan history"}
              </button>
            ))}
          </div>
        </>
      )}

      {section === "diet-plans" && (
        <>
          <div className="tabs">
            {["", "active", "upcoming", "expired"].map((s) => (
              <button
                className={status === s ? "chosen" : ""}
                key={s}
                onClick={() => filter({ status: s })}
              >
                {s || "All plans"}
              </button>
            ))}
          </div>
          {rows.map((p) => (
            <article className="plan nf-card" key={p.planId}>
              <header>
                <div>
                  <h2>
                    {p.planName}{" "}
                    <Badge
                      tone={
                        p.status === "active"
                          ? "green"
                          : p.status === "upcoming"
                            ? "blue"
                            : "slate"
                      }
                    >
                      {p.status}
                    </Badge>
                  </h2>
                  <small>
                    {p.startDate} – {p.endDate} · {p.dailyCalories} kcal · ₹
                    {p.estimatedDailyCost ?? "—"} / day
                  </small>
                </div>
                <div className="row">
                  <button onClick={() => window.print()}>
                    <Printer />
                    Print plans
                  </button>
                  {actions(section, p)}
                </div>
              </header>
              <div className="row nf-macro-row">
                <MacroPill
                  label="Calories"
                  value={`${p.dailyCalories} kcal`}
                  tone="slate"
                />
                <MacroPill
                  label="Protein"
                  value={`${p.proteinG ?? "—"} g`}
                  tone="green"
                />
                <MacroPill
                  label="Carbs"
                  value={`${p.carbohydratesG ?? "—"} g`}
                  tone="blue"
                />
                <MacroPill
                  label="Fat"
                  value={`${p.fatsG ?? "—"} g`}
                  tone="amber"
                />
              </div>
              <div className="nf-meal-grid">
                {slots.map((s) => (
                  <div className="nf-meal-card" key={s}>
                    <div className="row">
                      <MealSlotIcon slot={s} />
                      <b>{s}</b>
                    </div>
                    <p>{p[s.toLowerCase()] || "—"}</p>
                  </div>
                ))}
              </div>
              {p.notes && <p className="nf-plan-notes">{p.notes}</p>}
            </article>
          ))}
        </>
      )}

      {section === "meal-logs" && (
        <>
          <div className="tabs nf-day-strip">
            {Array.from({ length: 7 }, (_, i) => shift(date, i - 3)).map(
              (d) => (
                <button
                  className={d === date ? "chosen" : ""}
                  key={d}
                  onClick={() => store.setState({ date: d })}
                >
                  {fmt(d)}
                </button>
              ),
            )}
          </div>
          <div className="split">
            <div className="nf-slot-stack">
              {slots.map((slot) => {
                const slotRows = rows.filter((r) => r.mealType === slot);
                const subtotal = slotRows.reduce(
                  (sum, item) => sum + (Number(item.calories) || 0),
                  0,
                );
                return (
                  <article className="nf-card nf-slot-card" key={slot}>
                    <header>
                      <div className="row">
                        <MealSlotIcon slot={slot} />
                        <div>
                          <h2>{slot}</h2>
                          <small>
                            {slotRows.length}{" "}
                            {slotRows.length === 1 ? "item" : "items"}
                          </small>
                        </div>
                      </div>
                      <Badge tone={subtotal > 0 ? "green" : "slate"}>
                        {subtotal} kcal
                      </Badge>
                    </header>
                    {slotRows.length ? (
                      <div className="nf-record-list">
                        {Object.values(
                          slotRows.reduce<Record<string, Row[]>>((acc, r) => {
                            const groupKey = r.requestId || String(r.logId);
                            (acc[groupKey] ||= []).push(r);
                            return acc;
                          }, {}),
                        ).map((group) => {
                          if (group.length === 1) {
                            const r = group[0];
                            return (
                              <div className="nf-record-item" key={r.logId}>
                                <div>
                                  <b>{r.foodName}</b>
                                  <small>
                                    {r.quantity} · {r.mealTime?.slice(0, 5)} ·{" "}
                                    {r.calories} kcal
                                  </small>
                                </div>
                                {actions(section, r)}
                              </div>
                            );
                          }
                          const ordered = [...group].sort(
                            (a, b) => (a.itemNo ?? 0) - (b.itemNo ?? 0),
                          );
                          const totalCal = ordered.reduce(
                            (sum, item) => sum + (Number(item.calories) || 0),
                            0,
                          );
                          const timeLabel = ordered[0].mealTime?.slice(0, 5);
                          const titleList = ordered
                            .map((x) => x.foodName)
                            .join(", ");
                          return (
                            <div
                              className="nf-meal-group"
                              key={ordered[0].requestId || ordered[0].logId}
                            >
                              <div className="nf-meal-group-head">
                                <div className="grow">
                                  <b>{titleList}</b>
                                  <small>
                                    {ordered.length} items
                                    {timeLabel ? ` · ${timeLabel}` : ""} ·{" "}
                                    {totalCal} kcal
                                  </small>
                                </div>
                                <div className="row actions">
                                  <Badge tone="green">{totalCal} kcal</Badge>
                                  <button
                                    aria-label="Delete meal"
                                    title="Delete entire meal"
                                    onClick={() => removeMealGroup(ordered)}
                                  >
                                    <Trash2 />
                                  </button>
                                </div>
                              </div>
                              <div className="nf-meal-group-items">
                                {ordered.map((r) => (
                                  <div className="nf-meal-subitem" key={r.logId}>
                                    <div>
                                      <span>{r.foodName}</span>
                                      <small>
                                        {r.quantity} · {r.calories} kcal
                                      </small>
                                    </div>
                                    {actions(section, r)}
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="nf-slot-empty">
                        Nothing logged for {slot.toLowerCase()} yet.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
            <Nutrition daily={daily} />
          </div>
        </>
      )}

      {records.isError ? (
        <Retry />
      ) : records.isPending ? (
        <Loading />
      ) : !rows.length && section !== "meal-logs" ? (
        <article className="nf-card">
          <EmptyState
            title="No matching records"
            description="Try a different filter or create a new record."
            action={
              <button className="primary" onClick={() => show(section)}>
                <Plus />
                Add {labels[section]}
              </button>
            }
          />
        </article>
      ) : null}
      {records.data && records.data.total > records.data.size && (
        <div className="row">
          {[-1, 1].map((n) => (
            <button
              key={n}
              disabled={
                index + n < 0 ||
                (index + n) * records.data!.size >= records.data!.total
              }
              onClick={() =>
                filter({
                  ...Object.fromEntries(params),
                  page: String(index + n),
                })
              }
            >
              {n < 0 ? "Previous" : "Next"}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function Nutrition({ daily: d }: { daily: Row }) {
  return (
    <article className="nf-card nf-nutrition-card">
      <header>
        <h2>Daily nutrition</h2>
        <Badge tone={d.excess ? "amber" : "green"}>
          {d.excess ? "Over" : "On track"}
        </Badge>
      </header>
      <div className="nutrition">
        <div
          className="ring"
          style={{
            background:
              "conic-gradient(var(--green) " +
              Math.min(100, d.progress || 0) +
              "%,var(--line) 0)",
          }}
        >
          <div>
            <strong>{d.progress == null ? "—" : d.progress + "%"}</strong>
            <small>of target</small>
          </div>
        </div>
        <div>
          <strong>{d.calories?.toLocaleString() ?? "—"}</strong> kcal
          <small>of {d.target?.toLocaleString() ?? "—"} kcal</small>
          <p className={d.excess ? "warn" : "accent"}>
            {d.excess
              ? d.excess + " over"
              : d.remaining != null
                ? d.remaining + " remaining"
                : "No target"}
          </p>
        </div>
      </div>
      {["protein", "carbohydrates", "fats"].map((k, i) => (
        <div className="macro" key={k}>
          <header>
            <b>{["Protein", "Carbs", "Fat"][i]}</b>
            <small>
              {d[k + "G"] ?? 0} / {d[k + "Target"] ?? "—"} g
            </small>
          </header>
          <div>
            <span
              style={{
                width:
                  Math.min(
                    100,
                    (100 * (d[k + "G"] || 0)) / (d[k + "Target"] || Infinity),
                  ) + "%",
                background: ["#16a34a", "#3b82f6", "#f59e0b"][i],
              }}
            />
          </div>
        </div>
      ))}
      {!!d.incomplete && <small>Some macros are missing</small>}
      {d.hasLogs === false && <small>No food logged</small>}
    </article>
  );
}

function Reports({
  client,
  daily,
  revision,
}: {
  client: Row;
  daily: Row;
  revision: number;
}) {
  const { date, id } = store(),
    [range, select] = useState(7);
  const from = range === 0 ? date.slice(0, 8) + "01" : shift(date, 1 - range);
  const { data: r, isError } = useRead("clients/" + id + "/reports", {
    from,
    to: date,
  });
  if (isError) return <Retry />;
  if (!r) return <Loading />;
  return (
    <>
      <header className="nf-report-bar">
        <div className="tabs">
          {[1, 7, 0, 30].map((n, i) => (
            <button
              className={range === n ? "chosen" : ""}
              key={n}
              onClick={() => select(n)}
            >
              {["Day", "Week", "Month to date", "30 days"][i]}
            </button>
          ))}
        </div>
        <div className="row">
          <button onClick={() => download(r.days, "nutrition-" + date)}>
            <Download />
            CSV
          </button>
          <button className="primary" onClick={() => window.print()}>
            <Printer />
            Print / PDF
          </button>
        </div>
      </header>
      <div className="stats nf-report-stats">
        <StatCard
          label="Current average"
          value={`${r.current.average} kcal`}
          sub={`${r.current.recordedDays} recorded days`}
          icon={<Flame />}
          tone="green"
        />
        <StatCard
          label="Previous average"
          value={`${r.previous.average} kcal`}
          sub={`${r.previous.recordedDays} days`}
          icon={<ChartNoAxesCombined />}
          tone="blue"
        />
        <StatCard
          label="Target reached"
          value={`${r.current.targetReached} days`}
          sub={`${from} – ${date}`}
          icon={<Target />}
          tone="amber"
        />
        <StatCard
          label="Meals tracked"
          value={r.distribution.length}
          sub="meal categories"
          icon={<Utensils />}
          tone="violet"
        />
      </div>
      <article className="nf-card">
        <header>
          <div>
            <h2>
              {from} – {date}
            </h2>
            <small>
              {r.current.average} kcal average across {r.current.recordedDays}{" "}
              recorded days · Previous {r.previous.average} kcal across{" "}
              {r.previous.recordedDays} days · Target reached on{" "}
              {r.current.targetReached} days
            </small>
          </div>
        </header>
        <Charts days={r.days} />
        <div className="row nf-macro-row">
          {r.distribution.map((v: Row) => (
            <Badge key={v.mealType} tone="green">
              {v.mealType} · {v.calories} kcal
            </Badge>
          ))}
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Day",
                  "kcal",
                  "Target",
                  "Protein (g)",
                  "Carbs (g)",
                  "Fat (g)",
                  "Water (ml)",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.days.map((d: Row) => (
                <tr key={d.date}>
                  <td>{d.date}</td>
                  <td>{d.hasLogs ? d.calories : "No logs"}</td>
                  <td>{d.target ?? "—"}</td>
                  <td>{d.proteinG}</td>
                  <td>{d.carbohydratesG}</td>
                  <td>{d.fatsG}</td>
                  <td>{d.waterMl}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
      <Assistant key={revision} client={client} daily={daily} insights />
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={cache}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </QueryClientProvider>,
);
