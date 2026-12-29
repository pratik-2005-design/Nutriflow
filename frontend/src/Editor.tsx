import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { X, Plus, Sparkles, Trash2 } from "lucide-react";
import {
  api,
  changed,
  ids,
  labels,
  mealTypeFromTime,
  nowTime,
  problem,
  shift,
  slots,
  store,
  type Row,
} from "./core";
const macros = ["proteinG", "carbohydratesG", "fatsG"];
const groups: Record<string, string[]> = {
  clients: [
    "fullName",
    "email",
    "phone",
    "dateOfBirth",
    "gender",
    "heightCm",
    "weightKg",
    "targetWeightKg",
    "fitnessGoal",
    "activityLevel",
    "dietaryPreference",
    "foodAllergies",
    "foodDislikes",
    "dailyBudget",
    "preferredCuisine",
    "dailyWaterTargetMl",
  ],
  "diet-plans": [
    "planName",
    "dailyCalories",
    "startDate",
    "endDate",
    ...macros,
    "estimatedDailyCost",
    "breakfast",
    "lunch",
    "snacks",
    "dinner",
    "notes",
  ],
  "meal-logs": ["mealDate", "mealType", "mealTime"],
  "weight-logs": ["weightKg", "recordedDate"],
  "water-logs": ["quantityMl", "recordedAt"],
};
const foods = [
  "foodName",
  "quantity",
  "calories",
  ...macros,
  "fiberG",
  "sugarG",
  "notes",
];
const required =
  "fullName email dateOfBirth heightCm weightKg fitnessGoal planName dailyCalories startDate endDate foodName quantity calories mealDate mealType recordedDate quantityMl recordedAt".split(
    " ",
  );
export function title(k: string) {
  return k
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (x) => x.toUpperCase())
    .replace(/ G$/, " (g)")
    .replace(/ Kg$/, " (kg)")
    .replace(/ Ml$/, " (ml)")
    .replace(/ Cm$/, " (cm)")
    .replace(/Daily (Budget|Cost)/, "Daily $1 (₹)");
}
function fieldType(k: string) {
  if (k === "recordedAt") return "datetime-local";
  if (k.endsWith("Date") || k === "dateOfBirth") return "date";
  if (k === "mealTime") return "time";
  if (k === "email") return "email";
  return /G$|Kg$|Ml$|Cm$|Calories$|calories|Budget$|Cost$/.test(k)
    ? "number"
    : "text";
}
const portion = z
  .string()
  .trim()
  .min(1)
  .refine((s) => !/^(-|0+(?:\.0+)?(?:\s|$))/.test(s));
export function Editor({
  kind,
  row,
  client,
  close,
}: {
  kind: string;
  row: Row;
  client: Row;
  close: (saved?: boolean) => void;
}) {
  const { date, id } = store(),
    meal = kind === "meal-logs",
    plan = kind === "diet-plans",
    key = row[ids[kind]],
    dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState(row.prompt ? "Text" : "Manual"),
    [prompt, setPrompt] = useState(row.prompt || ""),
    [file, setFile] = useState<File>(),
    [unit, setUnit] = useState("g"),
    [amount, setAmount] = useState("");
  const [error, fail] = useState(""),
    [waiting, busy] = useState(false),
    [swap, setSwap] = useState<Row>(),
    [generated, mark] = useState(false);
  const abort = useRef(new AbortController()),
    retry = useRef({ body: "", id: "" });
  const initialMealTime = meal && !key ? row.mealTime || nowTime() : row.mealTime;
  const {
    register,
    getValues,
    setValue,
    watch,
    handleSubmit,
    formState: { isDirty, isSubmitting },
  } = useForm<Row>({
    defaultValues: {
      mealDate: date,
      mealType: meal && !key ? row.mealType || mealTypeFromTime(initialMealTime) : "Lunch",
      mealTime: initialMealTime,
      startDate: date,
      endDate: shift(date, 27),
      recordedDate: date,
      quantityMl: 250,
      estimatedDailyCost: client.dailyBudget,
      budgetINR: client.dailyBudget,
      cuisine: client.preferredCuisine,
      ...row,
      recordedAt: row.recordedAt
        ? new Date(Date.parse(row.recordedAt + "Z") + 19800000)
            .toISOString()
            .slice(0, 16)
        : date + "T12:00",
      items: meal ? [key ? row : { entryType: "MANUAL" }] : [],
    },
  });
  function mergeMealItems(current: Row[], forPayload = false): Row {
    const sum = (field: string, decimals = 2) => {
      const vals = current
        .map((r) => r[field])
        .filter((v) => v !== "" && v != null && !Number.isNaN(Number(v)))
        .map(Number);
      if (!vals.length)
        return field === "calories" ? 0 : forPayload ? null : "";
      const total = vals.reduce((a, b) => a + b, 0);
      return decimals === 0 ? Math.round(total) : Number(total.toFixed(decimals));
    };
    const names = current
      .map((r) => String(r.foodName || "").trim())
      .filter(Boolean);
    const joined = names.join(", ");
    const combinedName =
      joined.length > 150
        ? joined.slice(0, 147) + "..."
        : joined || "Combined meal";
    const itemSummary = current
      .map((r) => {
        const parts = [
          r.quantity,
          r.calories != null && r.calories !== "" ? `${r.calories} kcal` : "",
          r.notes,
        ]
          .filter(Boolean)
          .join(", ");
        return parts ? `${r.foodName} (${parts})` : String(r.foodName || "");
      })
      .filter(Boolean)
      .join("; ");
    return {
      ...(forPayload && {
        mealTime: current[0]?.mealTime ?? null,
        isVerified: true,
      }),
      entryType: current[0]?.entryType || "MANUAL",
      foodName: combinedName,
      quantity: `1 meal (${current.length} items)`,
      calories: sum("calories", 0),
      proteinG: sum("proteinG", 2),
      carbohydratesG: sum("carbohydratesG", 2),
      fatsG: sum("fatsG", 2),
      fiberG: sum("fiberG", 2),
      sugarG: sum("sugarG", 2),
      notes: itemSummary || (forPayload ? null : ""),
    };
  }
  function combineItems() {
    const current = (getValues("items") as Row[]) || [];
    if (current.length < 2) return;
    setValue("items", [mergeMealItems(current, false)], { shouldDirty: true });
  }
  const items = watch("items") as Row[];
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const ctrl = abort.current;
    return () => {
      ctrl.abort();
      el.close();
    };
  }, []);
  function cancel() {
    if (
      !(isDirty || generated || prompt || file) ||
      confirm("Discard your changes?")
    )
      close();
  }
  function field(k: string, prefix = "") {
    const name = prefix + k,
      type = fieldType(k),
      props = register(name, {
        required: required.includes(k),
        ...(k === "mealTime" && {
          onChange: (e) => {
            if (e.target.value)
              setValue("mealType", mealTypeFromTime(e.target.value), {
                shouldDirty: true,
              });
          },
        }),
      });
    return (
      <label
        key={name}
        className={
          [
            "notes",
            "foodName",
            "breakfast",
            "lunch",
            "snacks",
            "dinner",
          ].includes(k)
            ? "wide"
            : ""
        }
      >
        {title(k)}
        {plan &&
          generated &&
          slots.map((x) => x.toLowerCase()).includes(k) &&
          watch(k) !== row[k] && <em>Changed</em>}
        {required.includes(k) ? " *" : ""}
        {k === "mealType" ? (
          <select {...props}>
            {slots.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        ) : ["notes", "breakfast", "lunch", "snacks", "dinner"].includes(k) ? (
          <textarea {...props} />
        ) : (
          <input
            type={type}
            {...props}
            readOnly={kind === "clients" && !!key && k === "weightKg"}
            required={required.includes(k)}
            min={
              type === "number"
                ? [
                    "dailyCalories",
                    "quantityMl",
                    "dailyWaterTargetMl",
                  ].includes(k)
                  ? 1
                  : ["heightCm", "weightKg", "targetWeightKg"].includes(k)
                    ? 0.01
                    : 0
                : undefined
            }
            step={
              type === "number"
                ? [
                    "dailyCalories",
                    "dailyWaterTargetMl",
                    "calories",
                    "quantityMl",
                  ].includes(k)
                  ? 1
                  : 0.01
                : undefined
            }
          />
        )}
      </label>
    );
  }
  function values(list: string[], data: Row) {
    return Object.fromEntries(
      list.map((k) => [
        k,
        data[k] === "" || data[k] == null
          ? null
          : fieldType(k) === "number"
            ? Number(data[k])
            : data[k],
      ]),
    );
  }
  async function generate(slot?: string) {
    fail("");
    busy(true);
    setSwap(undefined);
    try {
      const task = plan
        ? slot
          ? "replace-meal"
          : "generate-diet"
        : mode === "Text"
          ? "parse-meal"
          : mode === "Photo"
            ? "analyze-food"
            : "scan-label";
      const context = {
        clientId: id,
        date,
        message: plan
          ? JSON.stringify({
              slot,
              budgetINR: getValues("budgetINR"),
              cuisine: getValues("cuisine"),
              ...values(groups[kind], getValues()),
            })
          : prompt,
        amount: amount || null,
        unit,
      };
      const upload = !plan && mode !== "Text";
      if (upload && (!file || file.size > 5242880)) {
        fail("Choose a JPEG or PNG up to 5 MB.");
        return;
      }
      const data = new FormData();
      if (upload) {
        data.append("file", file!);
        data.append(
          "context",
          new Blob([JSON.stringify(context)], { type: "application/json" }),
        );
      }
      const res = (
        await api.post("ai/" + task, upload ? data : context, {
          signal: abort.current.signal,
        })
      ).data;
      if (slot) setSwap({ ...res, slot });
      else if (plan) {
        for (const k of [
          "breakfast",
          "lunch",
          "snacks",
          "dinner",
          "estimatedDailyCost",
          "notes",
        ])
          setValue(k, res[k], { shouldDirty: true });
        mark(true);
      } else {
        setValue(
          "items",
          res.items.map((item: Row) => ({
            ...item,
            entryType: mode === "Photo" ? "IMAGE" : mode.toUpperCase(),
          })),
          { shouldDirty: true },
        );
        mark(true);
      }
      setValue("review", false);
    } catch (e) {
      fail(problem(e));
    } finally {
      busy(false);
    }
  }
  const save = handleSubmit(
    async (data) => {
      fail("");
      const payload: Row = { clientId: id, ...values(groups[kind], data) };
      let url = kind;
      if (plan)
        Object.assign(payload, {
          generationType: generated ? "AI" : row.generationType || "MANUAL",
          isApproved: true,
        });
      if (kind === "water-logs")
        payload.recordedAt = new Date(data.recordedAt + "+05:30")
          .toISOString()
          .slice(0, 19);
      if (meal) {
        if (
          !data.items.length ||
          data.items.some((r: Row) => !portion.safeParse(r.quantity).success)
        ) {
          fail("Confirm a positive portion for each food.");
          return;
        }
        const list = data.items.map((r: Row) => ({
          ...values(foods, r),
          mealTime: payload.mealTime,
          entryType: r.entryType,
          isVerified: true,
        }));
        if (key) Object.assign(payload, list[0]);
        else {
          url += "/batch";
          payload.items =
            list.length > 1 ? [mergeMealItems(list, true)] : list;
          const body = JSON.stringify(payload);
          if (retry.current.body !== body)
            retry.current = { body, id: crypto.randomUUID() };
          payload.requestId = retry.current.id;
        }
      }
      try {
        if (key) await api.put(url + "/" + key, payload);
        else await api.post(url, payload);

        await changed();
        close(true);
      } catch (e) {
        fail(problem(e));
      }
    },
    () => fail("Fill in the required fields."),
  );
  const allergies = String(client.foodAllergies || "")
    .split(/[,;]/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  const draft = JSON.stringify(watch()).toLowerCase();
  const matches = allergies.filter((x) => draft.includes(x));
  return (
    <dialog
      ref={dialog}
      aria-label={"Edit " + labels[kind]}
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      <form onSubmit={save}>
        <header>
          <h2>
            {key ? "Edit" : meal ? "Log" : "Add"} {labels[kind]}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={cancel}
            disabled={isSubmitting}
          >
            <X />
          </button>
        </header>
        {kind !== "clients" && <p>{client.fullName} · India time</p>}
        {meal && !key && (
          <div className="tabs">
            {["Manual", "Text", "Photo", "Label"].map((x) => (
              <button
                type="button"
                key={x}
                className={mode === x ? "chosen" : ""}
                onClick={() => {
                  setMode(x);
                  fail("");
                }}
              >
                {x}
              </button>
            ))}
          </div>
        )}
        {plan && (
          <div className="tint">
            <b>{watch("dailyCalories") || "—"} kcal per day</b>
            <div className="fields">
              <label>
                Budget (₹ per day)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  {...register("budgetINR")}
                />
              </label>
              <label>
                Cuisine
                <input {...register("cuisine")} />
              </label>
            </div>
          </div>
        )}
        <div className="fields">{groups[kind].map((k) => field(k))}</div>
        {(plan || (meal && mode !== "Manual")) && (
          <section className="tint">
            <small>
              Gemini receives{" "}
              {plan
                ? "this menu, targets, costs, allergies and food preferences"
                : mode === "Text"
                  ? "the text below"
                  : "the selected photo and serving information"}
              . Use fictional details only. Review all estimates.
            </small>
            {!plan &&
              (mode === "Text" ? (
                <textarea
                  aria-label="Meal description"
                  placeholder="Two dosas and a cup of tea"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />
              ) : (
                <input
                  aria-label="Food photo"
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => setFile(e.target.files?.[0])}
                />
              ))}
            {!plan && mode === "Label" && (
              <div className="row">
                <input
                  aria-label="Consumed amount"
                  placeholder="Amount consumed"
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
                <select
                  aria-label="Serving unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                >
                  <option>g</option>
                  <option>ml</option>
                </select>
              </div>
            )}
            <button type="button" disabled={waiting} onClick={() => generate()}>
              <Sparkles />
              {waiting
                ? "Working…"
                : generated
                  ? "Regenerate"
                  : "Generate draft"}
            </button>
            {plan && (
              <div className="row">
                Swap{" "}
                {slots.map((x) => (
                  <button
                    type="button"
                    key={x}
                    disabled={waiting}
                    onClick={() => generate(x.toLowerCase())}
                  >
                    {x}
                  </button>
                ))}
              </div>
            )}
            {swap && (
              <p>
                {swap.portion} · ₹{swap.estimatedCost} · {swap.calories} kcal ·
                P {swap.proteinG} / C {swap.carbohydratesG} / F {swap.fatsG} g{" "}
                <button
                  type="button"
                  onClick={() => {
                    setValue(swap.slot, swap.portion, { shouldDirty: true });
                    mark(true);
                    setSwap(undefined);
                    setValue("review", false);
                  }}
                >
                  Apply
                </button>
              </p>
            )}
          </section>
        )}
        {meal &&
          items.map((item, i) => (
            <section key={i}>
              <header>
                <h3>Food {i + 1}</h3>
                {items.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remove food"
                    onClick={() =>
                      setValue(
                        "items",
                        items.filter((_, j) => i !== j),
                      )
                    }
                  >
                    <Trash2 />
                  </button>
                )}
              </header>
              {item.uncertainty && <p className="warn">{item.uncertainty}</p>}
              <div className="fields">
                {foods.map((k) => field(k, "items." + i + "."))}
              </div>
            </section>
          ))}
        {meal && !key && (
          <div className="row">
            <button
              type="button"
              onClick={() =>
                setValue("items", [...items, { entryType: "MANUAL" }])
              }
            >
              <Plus />
              Add food
            </button>
            {items.length > 1 && (
              <button type="button" onClick={combineItems}>
                Combine into 1 meal
              </button>
            )}
          </div>
        )}
        {(plan || meal) && client.foodAllergies && (
          <p className="warn">
            Allergies · {client.foodAllergies}
            {matches.length ? " — possible match " + matches.join(", ") : ""}
          </p>
        )}
        {(plan || generated) && (
          <label className="row">
            <input
              type="checkbox"
              required
              {...register("review", { required: true })}
            />
            I reviewed the portions, targets and allergies.
          </label>
        )}
        {error && (
          <p role="alert" className="warn">
            {error}
          </p>
        )}
        <footer>
          <button type="button" disabled={isSubmitting} onClick={cancel}>
            Cancel
          </button>
          <button className="primary" disabled={waiting || isSubmitting}>
            {isSubmitting
              ? "Saving…"
              : plan
                ? "Approve plan"
                : "Save " + labels[kind]}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
