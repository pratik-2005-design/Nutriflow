import { useEffect, useRef, useState } from "react";
import { Send, Sparkles, Download, MessageSquare, ChefHat, ShoppingBasket } from "lucide-react";
import { api, download, problem, store, type Row } from "./core";
import { Avatar, Badge, MacroPill } from "./components/UI";

export function Assistant({
  client,
  daily,
  review,
  insights = false,
}: {
  client: Row;
  daily: Row;
  review?: (text: string) => void;
  insights?: boolean;
}) {
  const { id, date } = store();
  const [mode, choose] = useState(insights ? "insights" : "chat"),
    [locale, lang] = useState("en"),
    [period, setPeriod] = useState("day");
  const [turns, chat] = useState<Row[]>([]),
    [text, set] = useState(""),
    [result, show] = useState<Row>(),
    [error, fail] = useState(""),
    [waiting, busy] = useState(false),
    [days, count] = useState(7);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function ask(message: string) {
    if (waiting) return;
    const ctrl = new AbortController();
    request.current = ctrl;
    busy(true);
    fail("");
    const menu = client.activePlan;
    try {
      const response = (
        await api.post(
          "ai/" + mode,
          {
            clientId: id,
            date,
            locale,
            period,
            message:
              mode === "grocery-list"
                ? JSON.stringify({
                    days,
                    menu: [
                      menu.breakfast,
                      menu.lunch,
                      menu.snacks,
                      menu.dinner,
                    ],
                  })
                : message,
            turns: turns.slice(-6).map(({ role, text }) => ({ role, text })),
          },
          { signal: ctrl.signal },
        )
      ).data;
      if (
        ctrl.signal.aborted ||
        request.current !== ctrl ||
        store.getState().id !== id
      )
        return;
      if (mode === "chat")
        chat([
          ...turns,
          { role: "user", text: message },
          {
            role: "assistant",
            text: response.reply,
            suggestion: response.suggestion,
          },
        ]);
      else show(response);
      set("");
    } catch (e) {
      if (!ctrl.signal.aborted) fail(problem(e));
    } finally {
      busy(false);
    }
  }
  const modeIcons: Record<string, typeof MessageSquare> = {
    chat: MessageSquare,
    recipe: ChefHat,
    "grocery-list": ShoppingBasket,
  };
  return (
    <article className="assistant">
      <div className="nf-ai-banner">
        <img src="/images/ai-spark.svg" alt="" className="nf-ai-orb" aria-hidden="true" />
        <div className="grow">
          <h2>
            <Sparkles />
            {insights ? "Insights" : client.fullName}
          </h2>
          <small>
            {date} · {daily.calories ?? 0} kcal logged · {daily.remaining ?? "—"}{" "}
            kcal remaining · {daily.waterMl ?? 0} ml
          </small>
        </div>
        <select
          aria-label="Language"
          value={locale}
          onChange={(e) => lang(e.target.value)}
        >
          <option value="en">English</option>
          <option value="hi">हिन्दी</option>
          <option value="kn">ಕನ್ನಡ</option>
        </select>
      </div>
      {!insights && (
        <div className="tabs">
          {["chat", "recipe", "grocery-list"].map((x) => {
            const Icon = modeIcons[x];
            return (
              <button
                disabled={waiting}
                className={mode === x ? "chosen" : ""}
                key={x}
                onClick={() => {
                  choose(x);
                  show(undefined);
                  fail("");
                  set("");
                }}
              >
                <Icon />
                {x.replace("-", " ")}
              </button>
            );
          })}
        </div>
      )}
      {mode === "chat" && (
        <div className="nf-chat-thread">
          {turns.map((t, i) => (
            <div key={i} className={`nf-chat-msg ${t.role}`}>
              {t.role === "user" ? (
                <Avatar name={client.fullName} size="xs" />
              ) : (
                <span className="nf-ai-avatar" aria-hidden="true">
                  <Sparkles />
                </span>
              )}
              <div className="nf-chat-bubble">
                <small>{t.role === "user" ? "You" : "NutriFlow"}</small>
                <p>{t.text}</p>
                {t.suggestion && (
                  <button onClick={() => review?.(t.suggestion)}>
                    Review {t.suggestion}
                  </button>
                )}
              </div>
            </div>
          ))}
          <div className="row nf-quick-prompts">
            {["Daily totals", "Suggest a dinner within my budget"].map((x) => (
              <button key={x} onClick={() => ask(x)} disabled={waiting}>
                <Sparkles />
                {x}
              </button>
            ))}
          </div>
        </div>
      )}
      {mode === "grocery-list" && (
        <label>
          Days for current approved menu
          <input
            type="number"
            min={1}
            max={31}
            value={days}
            onChange={(e) => count(+e.target.value)}
          />
          {!client.activePlan && "Assign an active plan first."}
        </label>
      )}
      <small className="nf-ai-note">
        Daily totals run locally. Gemini requests share your input, food
        preferences, restrictions, budget and relevant menu or totals. Chat
        includes up to six recent messages. Omit personal information.
      </small>
      <form
        className="row nf-ai-form"
        onSubmit={(e) => {
          e.preventDefault();
          ask(text);
        }}
      >
        {insights ? (
          <select
            aria-label="Insight period"
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              show(undefined);
            }}
          >
            <option value="day">Day</option>
            <option value="week">Week</option>
          </select>
        ) : (
          mode !== "grocery-list" && (
            <input
              className="grow"
              aria-label="Message"
              required
              placeholder={
                mode === "chat"
                  ? "Ask about this day…"
                  : "Available ingredients…"
              }
              value={text}
              onChange={(e) => set(e.target.value)}
            />
          )
        )}
        <button
          className="primary"
          disabled={
            waiting ||
            (mode === "grocery-list" &&
              (!client.activePlan || days < 1 || days > 31))
          }
        >
          <Send />
          {waiting ? "Working…" : mode === "chat" ? "Send" : "Generate"}
        </button>
      </form>
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
      {result?.observations && (
        <section className="nf-result-card">
          <Badge tone="green">Summary</Badge>
          <p>{result.observations}</p>
        </section>
      )}
      {result?.recipe && (
        <section className="nf-result-card">
          <h3>{result.recipe}</h3>
          <p>{result.steps}</p>
          <div className="row">
            <MacroPill label="Time" value={`${result.minutes} min`} tone="slate" />
            <MacroPill label="Calories" value={`${result.calories} kcal`} tone="amber" />
            <MacroPill label="Protein" value={`${result.proteinG} g`} tone="green" />
            <MacroPill label="Carbs" value={`${result.carbohydratesG} g`} tone="blue" />
            <MacroPill label="Fat" value={`${result.fatsG} g`} tone="amber" />
          </div>
        </section>
      )}
      {result?.items && (
        <section className="nf-result-card">
          <div className="nf-grocery-list">
            {result.items.map((r: Row, i: number) => (
              <label key={i} className="row nf-grocery-item">
                <input type="checkbox" />
                <span className="grow">
                  <b>{r.ingredient}</b> · <small style={{ display: "inline" }}>{r.group} · {r.quantity}</small>
                </span>
                <Badge tone="slate">₹{r.cost}</Badge>
              </label>
            ))}
          </div>
          <button onClick={() => download(result.items, "groceries")}>
            <Download />
            CSV
          </button>
        </section>
      )}
    </article>
  );
}
