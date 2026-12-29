# NutriFlow — Personal Nutrition & Fitness Diet Plan Manager

**NutriFlow** is a full-stack personal nutrition, diet planning, meal logging, hydration/weight tracking, and AI-assisted dietary coaching platform built with **Spring Boot 3.5.7 (Java 21)**, **React 19 + TypeScript (Vite 7)**, **MySQL 8**, and **Google Gemini**.

It provides an end-to-end daily nutrition workflow: sign in to a personal workspace, review or generate an approved diet plan, log meals manually or via AI (natural text, food photos, or nutrition labels with automatic real-time meal-slot detection), track weight and water intake, inspect multi-period analytics, export CSV/PDF reports, and verify every mutation live in MySQL Workbench.

---

## Table of Contents

1. [Key Features](#1-key-features)
2. [Technology Stack](#2-technology-stack)
3. [System Architecture & State Ownership](#3-system-architecture--state-ownership)
4. [Database Schema & Integrity Design](#4-database-schema--integrity-design)
5. [REST API Reference](#5-rest-api-reference)
6. [Gemini AI Integration & Safety Controls](#6-gemini-ai-integration--safety-controls)
7. [Frontend UI/UX & Component Architecture](#7-frontend-uiux--component-architecture)
8. [Local Setup & Master Run Commands](#8-local-setup--master-run-commands)
9. [Demo Accounts & Rehearsal Sequence](#9-demo-accounts--rehearsal-sequence)
10. [Testing & Verification](#10-testing--verification)
11. [Project Structure & Related Docs](#11-project-structure--related-docs)

---

## 1. Key Features

### Workspace & Authentication
- **Session-Based Workspace Login** (`POST /api/login`, `POST /api/logout`): Authenticates users by case-insensitive full name and zero-padded client ID (`%02d`) using HTTP sessions and an `X-Profile` header guard.
- **Per-Account Scoping**: Every `/api/clients/{id}/...` and entity CRUD endpoint enforces `Account.check(...)`, preventing cross-client reads or writes (`403 Access denied`).
- **Interactive Sidebar Profile**: Clicking the user profile card in the sidebar footer navigates directly to `/profile`, highlighting the active state and closing mobile drawers automatically.

### Client Profile & Health Metrics
- **Comprehensive Profile View (`/profile`)**: Displays a cover banner, deterministic gradient avatar, contact details (`email`, `phone`), fitness goal, active plan badge, body metrics (**BMI**, height, current weight, target weight, daily water target, daily INR budget), dietary preferences, preferred cuisine, activity level, allergies, dislikes, date of birth, and gender.
- **Automatic BMI Calculation**: Computed server-side as $\text{BMI} = \frac{\text{weightKg}}{(\text{heightCm}/100)^2}$ rounded to 1 decimal place.
- **Protected Weight Integrity**: Profile edits block direct weight overrides when measurements exist, routing weight updates through `weight_logs` so historical trends remain accurate.

### Diet Plan Management (`/diet-plans`)
- **Full CRUD & Status Derivation**: Plans are categorized dynamically into `active`, `upcoming`, and `expired` relative to the `Asia/Kolkata` calendar date.
- **Concurrency-Safe Overlap Prevention**: Acquires a `PESSIMISTIC_WRITE` lock on the client row before saving and rejects overlapping approved date ranges (`409 Conflict`).
- **Target Immutability for Logged Periods**: Once meals are logged against a plan's date range or `plan_id`, its dates and calorie/macro targets are locked (`409`) to preserve historical accuracy.
- **AI Plan Generation & Single-Slot Meal Swaps**: Generate full 4-slot daily menus (`Breakfast`, `Lunch`, `Snacks`, `Dinner`) or swap an individual meal slot respecting budget (`₹`), cuisine, allergies, and dislikes—always requiring explicit review confirmation before saving.

### Meal Logging, AI Capture & Real-Time Timing Detection (`/meal-logs`)
- **Real-Time IST Timing & Auto Meal-Type Evaluation**:
  - When logging a new meal, `mealTime` automatically defaults to the current real time in `Asia/Kolkata` (`nowTime()`), and `mealType` is evaluated automatically from the time (`mealTypeFromTime()`):
    - `04:00 – 10:59` → **Breakfast**
    - `11:00 – 15:29` → **Lunch**
    - `15:30 – 18:59` → **Snacks**
    - `19:00 – 03:59` → **Dinner**
  - Changing the **Meal Time** field dynamically updates **Meal Type** while still allowing manual dropdown overrides.
- **Four Logging Modes (Manual + 3 AI-Powered Capture Modes)**:
  1. **Manual (`MANUAL`)**: Direct multi-item form entry (`Add food` dynamically appends rows saved together).
  2. **Text (`TEXT` — AI-Powered)**: Natural-language parsing (e.g., *"two dosas and one cup of tea"*) into structured editable food items with `uncertainty` prompts when quantities are ambiguous.
  3. **Photo (`IMAGE` — AI-Powered)**: JPEG/PNG food photo upload (up to 5 MB) analyzed by Gemini vision into multi-food estimates with macros, fiber, and sugar.
  4. **Nutrition Label (`LABEL` — AI-Powered)**: Packaging label photo + consumed amount (`g` or `ml`); Gemini extracts per-basis values and Java scales calories/macros accurately by $\text{consumedAmount} \div \text{labelBasis}$.
- **Shared Review & Allergy Safety Gate**: All AI-generated meal rows load into the same `Editor.tsx` food rows, show `uncertainty` alerts when present, highlight potential matches against `client.foodAllergies`, require the `"I reviewed the portions, targets and allergies"` confirmation checkbox, and never submit until clicked.
- **Idempotent Transactional Batch Save (`POST /api/meal-logs/batch`)**: Saves multiple food items in one database transaction using a client-generated UUID `requestId` and `itemNo`. Retrying the identical payload returns the original IDs without duplicating rows; reusing a `requestId` with modified data returns `409 Conflict`.
- **Automatic Plan Linking**: Server resolves `plan_id` from the client's approved plan covering `mealDate`.

### Progress, Hydration & Reminders (`/progress`)
- **Weight History**: Line chart with target reference line, starting/current/target KPI tiles, percentage progress toward goal, and measurement history CRUD. Backdated entries never overwrite a newer current weight, and deleting the sole remaining weight entry is blocked (`409`).
- **Hydration Tracking**: Animated `HydrationMeter` progress bar against `dailyWaterTargetMl`, UTC storage (`water_logs.recorded_at`) converted to `Asia/Kolkata` (`+330 min`) for daily summaries.
- **Consecutive Logging Streak**: Counts consecutive distinct logged dates up to the selected date.
- **In-Tab Meal Reminders**: Optional reminder toggle notifying in-tab at `08:00`, `13:00`, `16:00`, and `20:00` IST (deduplicated per client, date, and slot).

### Analytics, Reports & Exports (`/reports`)
- **Presets**: `Day`, `Week`, `Month to date`, and `30 days` (up to 366 days).
- **Recursive SQL Calendar Series**: Generates every calendar date in range via `WITH RECURSIVE`, keeping zero-log days visible (`hasLogs: false`) alongside calorie targets, remaining/excess kcal, macro progress, and water intake.
- **Period-over-Period Comparison & Meal Distribution**: Compares recorded-day averages and target-reached counts against the immediately preceding window of equal length, plus calorie breakdown by meal type.
- **CSV & Print / PDF**: Formula-injection-safe CSV export (prefixing leading `=`, `+`, `-`, `@` with `'`, UTF-8 BOM) and print-optimized CSS stylesheets for browser Print / Save as PDF.

### AI Nutrition Assistant (`/assistant`)
- **Multilingual Support**: English (`en`), Hindi (`hi`), and Kannada (`kn`).
- **Local Deterministic Totals**: Queries like `"Daily totals"` / `"What did I log today"` / `"आज का कुल"` / `"ಇಂದಿನ ಒಟ್ಟು"` are answered locally in Java without consuming AI quota.
- **Contextual Chat, Recipes & Grocery Lists**: Sends scoped, de-identified client facts (daily summary, optional weekly summary, active menu, allergies, dislikes, preferences, budget, cuisine, and up to 6 recent turns), supports recipe generation from available ingredients, and builds categorized INR-estimated grocery checklists with CSV download.
- **Cancellation & Race Safety**: Switching clients or dates aborts in-flight requests via `AbortController` and discards stale responses.

---

### AI-Powered Logging & Feature Map (Every AI Touchpoint)

Every generative AI feature across NutriFlow uses **Google Gemini (`RestClient` + strict `responseSchema`)**, runs only on explicit user action, flags allergy conflicts, and **never writes to MySQL automatically**—users always review and approve drafts inside the standard validated forms (`Editor.tsx`).

| Module / Page | AI Feature | UI Location & Mode | Endpoint | Output & Review Behavior |
| --- | --- | --- | --- | --- |
| **Quick Log / Meal Logs** (`/meal-logs`, Dashboard) | **AI Text Meal Parser** | `Log meal` drawer → **`Text`** tab | `POST /api/ai/parse-meal` | Parses natural language (e.g., *"Two dosas and a cup of tea"*) into editable food rows (`entryType = "TEXT"`, `calories`, macros, `fiberG`, `sugarG`, `uncertainty` note if portion unclear). |
| **Quick Log / Meal Logs** (`/meal-logs`, Dashboard) | **AI Food Photo Analyzer** | `Log meal` drawer → **`Photo`** tab | `POST /api/ai/analyze-food` | Accepts JPEG/PNG up to 5 MB, strips EXIF metadata via PNG re-encode, identifies foods, estimates portions & nutrients (`entryType = "IMAGE"`), and flags uncertain items before batch save. |
| **Quick Log / Meal Logs** (`/meal-logs`, Dashboard) | **AI Nutrition Label Scanner** | `Log meal` drawer → **`Label`** tab | `POST /api/ai/scan-label` | Extracts per-serving basis (`basis` + `g`/`ml` unit) from a label photo, then **deterministically scales** calories and macros on the Java backend using $\text{consumedAmount} \div \text{basis}$ (`entryType = "LABEL"`). |
| **Diet Plans / Profile** (`/diet-plans`, `/profile`) | **AI Diet Plan Generator** | `Add plan` / `Edit plan` drawer → **`Generate draft`** | `POST /api/ai/generate-diet` | Uses `dailyCalories`, INR `budgetINR`, `cuisine`, `dietaryPreference`, `foodAllergies`, and `foodDislikes` to draft `breakfast`, `lunch`, `snacks`, `dinner`, `estimatedDailyCost`, and `notes` (`generationType = "AI"`). Requires review checkbox before approval. |
| **Diet Plans** (`/diet-plans`, `/profile`) | **AI Single-Slot Meal Swap** | Plan drawer → **`Swap Breakfast \| Lunch \| Snacks \| Dinner`** | `POST /api/ai/replace-meal` | Proposes a single replacement portion with estimated cost and macros; clicking **Apply** updates only that meal slot and leaves all other slots untouched. |
| **AI Assistant** (`/assistant`) | **Multilingual Nutrition Chat & Meal Suggestion** | **`Chat`** tab (English `en`, हिन्दी `hi`, ಕನ್ನಡ `kn`) | `POST /api/ai/chat` | Answers `"Daily totals"` locally in Java (`0` AI tokens); other queries send scoped daily/weekly facts, active menu, preferences, budget, and up to 6 recent turns. Suggested meals open directly in the **Log meal** review drawer (`Review ...`). |
| **AI Assistant** (`/assistant`) | **AI Recipe Generator** | **`Recipe`** tab | `POST /api/ai/recipe` | Generates a recipe title, step-by-step instructions, prep time (`minutes`), calories, and macros from available ingredients while respecting allergies, dislikes, and dietary preference. |
| **AI Assistant** (`/assistant`) | **AI Grocery List & Cost Estimator** | **`Grocery List`** tab | `POST /api/ai/grocery-list` | Converts the client's active 4-meal menu into a `1–31` day categorized ingredient checklist (`group`, `ingredient`, `quantity`, INR `cost`) with interactive checkboxes and **CSV** export. |
| **Reports** (`/reports`) | **AI Daily & Weekly Insights** | **`Insights`** panel below the report table (`Day` / `Week` selector) | `POST /api/ai/insights` | Summarizes computed daily or 7-day SQL totals, separating missing-log days from missed calorie targets; invalidates automatically via `revision` whenever underlying data changes. |

---

## 2. Technology Stack

| Layer | Technology | Version / Notes |
| --- | --- | --- |
| **Backend Runtime** | Java (Corretto / JDK) | `21` |
| **Backend Framework** | Spring Boot (`web`, `validation`, `data-jpa`, `test`) | `3.5.7` |
| **ORM / Persistence** | Hibernate ORM + Spring Data JPA + `JdbcTemplate` | Hibernate `6.6.33` (`ddl-auto=validate`, `open-in-view=false`) |
| **Database** | MySQL + MySQL Connector/J | MySQL `8.4` (`mysql-connector-j 9.4.0`, `InnoDB`, `utf8mb4`) |
| **AI Provider** | Google Gemini REST API (`RestClient`) | Configured via `GEMINI_API_KEY` & `GEMINI_MODEL` (`gemini-3.5-flash-lite`) |
| **Frontend Core** | React + TypeScript + Vite | React `19.3.1`, TypeScript `5.9.3`, Vite `7.3.8` |
| **Styling & Icons** | Tailwind CSS v4 + custom design tokens + Lucide Icons | `@tailwindcss/vite 4.3.5`, `lucide-react 1.96.0`, `@fontsource-variable/inter` |
| **Data & State** | TanStack Query + Axios + Zustand | `@tanstack/react-query 5.109.0`, `axios 1.23.0`, `zustand 5.1.1` |
| **Forms & Validation** | React Hook Form + Zod | `react-hook-form 7.94.0`, `zod 4.6.7`, `@hookform/resolvers 7.0.37` |
| **Charts** | Recharts | `recharts 3.11.3` |
| **Testing & Lint** | JUnit 5, Mockito, MockMvc, Vitest, Testing Library, ESLint | `vitest 4.1.12`, `@testing-library/react 16.3.3`, `eslint 9.39.5` |

---

## 3. System Architecture & State Ownership

### High-Level Architecture

```mermaid
flowchart LR
  User["Browser (127.0.0.1:5173)"] --> Vite["React 19 + Vite 7 (/api proxy)"]
  Vite --> Auth["Account Interceptor (Session + X-Profile)"]
  Auth --> Rest["Spring Boot 3.5.7 REST (127.0.0.1:8080)"]
  Rest --> JPA["Records Controller (JPA + Pessimistic Locks)"]
  Rest --> SQL["Reports Controller (JdbcTemplate + CTEs)"]
  Rest --> AI["Ai Controller + Gemini RestClient"]
  JPA --> MySQL[("MySQL 8 fitness_diet_db")]
  SQL --> MySQL
  AI -->|Read-only scoped facts| Rest
  AI -->|HTTPS + Schema-Constrained JSON| Gemini["Google Gemini API"]
```

### State Ownership Boundaries

| Layer / Tool | Responsibility |
| --- | --- |
| **MySQL + Spring Boot** | Source of truth for committed records, relational constraints, pessimistic locks, BMI, streaks, CTE summaries, and label scaling |
| **TanStack Query (`cache`)** | Remote server state, 30s summary / 120s list stale times, single transient retry, `AbortSignal` cancellation, and mutation invalidation |
| **React Router v7** | Route navigation (`/`, `/profile`, `/diet-plans`, `/meal-logs`, `/progress`, `/assistant`, `/reports`, `/login`) and URL query filters |
| **Zustand (`store`)** | Active `id` (hydrated from `sessionStorage.profile`), selected reporting `date` (IST), and `revision` counter |
| **React Hook Form + Zod** | Form drafts, AI prefill review state, dirty tracking, positive portion validation, and discard confirmation |
| **Component / `localStorage`** | Modal drawer state, theme (`dark`/`light`), collapsed sidebar (`mini`), in-memory chat history, and open-tab reminder flags |

---

## 4. Database Schema & Integrity Design

### Entity-Relationship Diagram

```mermaid
erDiagram
  CLIENTS ||--o{ DIET_PLANS : receives
  CLIENTS ||--o{ MEAL_LOGS : logs
  DIET_PLANS o|--o{ MEAL_LOGS : covers
  CLIENTS ||--o{ WEIGHT_LOGS : measures
  CLIENTS ||--o{ WATER_LOGS : records
```

### Tables Summary

1. **`clients`** — Profile, demographics, anthropometric goals, dietary restrictions, allergies, dislikes, INR daily budget, cuisine preference, and water target (`UNIQUE(email)`, positive `CHECK`s on `height_cm`, `weight_kg`, `target_weight_kg`, `daily_water_target_ml`, nonnegative `daily_budget`).
2. **`diet_plans`** — Date-bounded daily menu (`breakfast`, `lunch`, `snacks`, `dinner`), calorie/macro targets, `generation_type` (`MANUAL` / `AI`), `is_approved`, `estimated_daily_cost`, `ai_recommendations` (`UNIQUE(client_id, plan_id)`, `INDEX(client_id, start_date, end_date)`, `CHECK(start_date <= end_date)`).
3. **`meal_logs`** — One row per food item with optional composite FK `(client_id, plan_id)` to `diet_plans(client_id, plan_id)`, `meal_type`, `quantity`, `calories`, macros (`protein_g`, `carbohydrates_g`, `fats_g`, `fiber_g`, `sugar_g`), `meal_date`, `meal_time`, `entry_type` (`MANUAL`, `TEXT`, `IMAGE`, `LABEL`), `is_verified`, and idempotency key `UNIQUE(request_id, item_no)`.
4. **`weight_logs`** — Daily body-weight measurements (`UNIQUE(client_id, recorded_date)`, `CHECK(weight_kg > 0)`).
5. **`water_logs`** — Hydration entries stored in UTC (`INDEX(client_id, recorded_at)`, `CHECK(quantity_ml > 0)`).

### Schema Migration for Existing Databases

If connecting Spring Boot (`spring.jpa.hibernate.ddl-auto=validate`) to an older/partial `fitness_diet_db` schema, run [database/migration.sql](file:///c:/Users/prati/Music/project/Nutriflow/database/migration.sql) in MySQL Workbench as `root`. It inspects `INFORMATION_SCHEMA` before each `ALTER TABLE`, backfills safe defaults for existing rows, never drops tables or deletes data, and aligns every column type, index, foreign key, and check constraint with [Entities.java](file:///c:/Users/prati/Music/project/Nutriflow/backend/src/main/java/com/fitness/dietmanager/Entities.java) and [schema.sql](file:///c:/Users/prati/Music/project/Nutriflow/database/schema.sql).

### Timezone Convention
- Calendar dates (`meal_date`, `start_date`, `end_date`, `recorded_date`) and Hikari connection initialization (`SET time_zone='+05:30'`) use **`Asia/Kolkata` (IST)**.
- Water timestamps (`water_logs.recorded_at`) are stored in **UTC** and shifted by `+330` minutes when aggregated into daily IST reports.

---

## 5. REST API Reference

All routes are served under `/api` on `127.0.0.1:8080`. Error responses are standardized via `@RestControllerAdvice` (`Errors` in `App.java`) as:
```json
{
  "code": "BAD_REQUEST",
  "message": "...",
  "fieldErrors": {},
  "requestId": "uuid"
}
```

### Authentication & Client Profile
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/login` | Sign in with `{ name, password }` (`%02d` client ID) |
| `POST` | `/api/logout` | Invalidate current HTTP session |
| `GET` | `/api/clients/{id}` | Fetch profile with computed `bmi` and `activePlan` |
| `PUT` | `/api/clients/{id}` | Update client profile (blocks direct weight modification) |

### Diet Plans, Meal Logs, Weight & Water CRUD
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET`, `POST` | `/api/diet-plans`, `/api/clients/{clientId}/diet-plans` | List (paged, filter `status=active\|upcoming\|expired`) & create approved plan |
| `GET`, `PUT`, `DELETE` | `/api/diet-plans/{id}` | Read, update (locked if covering meals), or delete (`409` if meals exist) |
| `GET` | `/api/clients/{id}/active-plan?date=` | Resolve active approved plan for date (defaults to today IST) |
| `GET`, `POST` | `/api/meal-logs`, `/api/clients/{clientId}/meal-logs` | List (filter `date`, `mealType`, `from`, `to`) & create single meal entry |
| `POST` | `/api/meal-logs/batch` | Transactional idempotent batch save (`requestId`, `items[]`) returning `ids` & `daily` |
| `GET`, `PUT`, `DELETE` | `/api/meal-logs/{id}` | Read, edit, or delete meal entry |
| `GET`, `POST`, `PUT`, `DELETE` | `/api/weight-logs`, `/api/weight-logs/{id}` | Track weight history & sync `clients.weight_kg` from latest date |
| `GET`, `POST`, `PUT`, `DELETE` | `/api/water-logs`, `/api/water-logs/{id}` | Track hydration logs (UTC storage) |

### Dashboard & Reporting
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/dashboard/summary` | Latest 6 meal log entries (`recent`) |
| `GET` | `/api/clients/{id}/daily-summary?date=` | Calories, macros, target, remaining, excess, progress %, water, incomplete flag, streak |
| `GET` | `/api/clients/{id}/weekly-summary?endDate=` | 7-day daily summary array ending on `endDate` |
| `GET` | `/api/clients/{id}/meal-distribution?from=&to=` | Calorie and entry count grouped by `mealType` |
| `GET` | `/api/clients/{id}/reports?from=&to=` | Daily series, current vs previous period stats, and meal distribution |

### Gemini AI Endpoints (`/api/ai/*`)
| Endpoint | Content-Type | Purpose |
| --- | --- | --- |
| `POST /api/ai/generate-diet` | `application/json` | Generate 4-slot daily menu + estimated daily INR cost + notes |
| `POST /api/ai/replace-meal` | `application/json` | Suggest replacement portion, cost, and macros for a single slot |
| `POST /api/ai/parse-meal` | `application/json` | Parse free-text food description into editable food rows |
| `POST /api/ai/analyze-food` | `multipart/form-data` | Analyze uploaded JPEG/PNG meal photo into food rows |
| `POST /api/ai/scan-label` | `multipart/form-data` | Extract label nutrition per basis (`g`/`ml`) and scale on server |
| `POST /api/ai/insights` | `application/json` | Generate `day` or `week` dietary observations |
| `POST /api/ai/grocery-list` | `application/json` | Group active menu ingredients for `N` days with INR cost estimates |
| `POST /api/ai/recipe` | `application/json` | Generate recipe, steps, prep time, and macro estimate |
| `POST /api/ai/chat` | `application/json` | Local totals shortcut or multilingual Gemini chat (`en`/`hi`/`kn`) |

---

## 6. Gemini AI Integration & Safety Controls

- **Environment-Only Credentials**: `GEMINI_API_KEY` and `GEMINI_MODEL` are read exclusively via `System.getenv(...)` inside `Gemini` (`Ai.java`) and never stored in `application.properties` or tracked files. Missing credentials disable only AI endpoints (`503`), keeping manual entry and local `Daily totals` fully operational.
- **Schema-Constrained Output & Validation**: Every AI call sends a structured `responseSchema` (`responseMimeType: application/json`) and validates every returned field against bounded lengths, numeric ranges (`0..99999`), integer/decimal scales, and non-empty arrays before returning to the UI.
- **Image Sanitization (`Ai.clean`)**: Enforces 5 MB upload limit, inspects image headers via `ImageIO`, restricts formats to JPEG/PNG within `16,000,000` pixels, re-encodes to clean PNG in memory (stripping EXIF/metadata), and discards bytes after the call.
- **Session Rate Limiting (`Ai.limit`)**: Caps AI requests at **10 requests per minute per HTTP session** (`429 Too Many Requests`).
- **Prompt Hardening & No DB Tools**: Gemini has zero SQL or write access; user prompts, chat history (max 6 recent turns), and images are marked as untrusted data; contact details (`email`, `phone`) are omitted from AI context.

---

## 7. Frontend UI/UX & Component Architecture

- **Typography & Design System** ([index.css](file:///c:/Users/prati/Music/project/Nutriflow/frontend/src/index.css), [index.html](file:///c:/Users/prati/Music/project/Nutriflow/frontend/index.html)): Pairs `Plus Jakarta Sans` display headings with `Inter Variable` body typography, semantic light/dark CSS variables, tabular numerals, layered card elevations, and a glassmorphic sticky toolbar.
- **Reusable UI Components** ([UI.tsx](file:///c:/Users/prati/Music/project/Nutriflow/frontend/src/components/UI.tsx)): `Avatar` (deterministic gradient tones + status dot), `Badge`, `StatCard`, `EmptyState`, `MacroPill`, `MealSlotIcon`, and `HydrationMeter`.
- **Bespoke Local SVG Assets** (`frontend/public/images/`):
  - `hero-nutrition.svg` — Dashboard hero & Login studio artwork
  - `profile-cover.svg` — Profile header cover banner
  - `meals-empty.svg` — Empty state illustration
  - `ai-spark.svg` — AI Assistant header orb
- **Lazy-Loaded Heavy Modules**: `Charts.tsx` (Recharts) and `Editor.tsx` (modal drawer forms) are code-split via `React.lazy`.

---

## 8. Local Setup & Master Run Commands

### Option A: External MySQL (`localhost:3306`) + Gemini (`.env.local`)

1. **Database setup (one-time on fresh MySQL 8.4)**:
   - Run [database/schema.sql](file:///c:/Users/prati/Music/project/Nutriflow/database/schema.sql) as `root` (or run [database/migration.sql](file:///c:/Users/prati/Music/project/Nutriflow/database/migration.sql) if upgrading an existing `fitness_diet_db`).
   - Run [database/seed.sql](file:///c:/Users/prati/Music/project/Nutriflow/database/seed.sql) **once** on an empty database.
   - Optionally create a dedicated local user:
     ```sql
     CREATE USER IF NOT EXISTS 'nutriflow'@'localhost' IDENTIFIED BY 'replace-with-a-local-password';
     GRANT SELECT, INSERT, UPDATE, DELETE ON fitness_diet_db.* TO 'nutriflow'@'localhost';
     ```
2. **Gemini configuration (ignored by Git via `.env*`)**:
   Create `.env.local` in the project root:
   ```env
   GEMINI_API_KEY=your-api-key
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
3. **Single Master Restart Command (PowerShell)**:
   Stops any stale listeners on `8080`/`5173`, launches the Vite dev server in a new window, loads `.env.local`, and starts Spring Boot via [Start-ExternalMySQL.ps1](file:///c:/Users/prati/Music/project/Nutriflow/Start-ExternalMySQL.ps1):
   ```powershell
   cd C:\Users\prati\Music\project\Nutriflow; foreach ($p in 8080,5173) { Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.OwningProcess -gt 0 } | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force } }; Start-Process powershell -ArgumentList '-NoExit','-Command','cd C:\Users\prati\Music\project\Nutriflow\frontend; npm.cmd run dev'; .\Start-ExternalMySQL.ps1 -DbUsername root
   ```

### Option B: Bundled Portable Stack (`.tools` on Port `33307`)

This repository's ignored `.tools/` folder includes portable Corretto JDK 21, Maven `3.9.11`, MySQL `8.4.10`, and pre-seeded data on port `33307`. Run:
```powershell
.\Start-Demo.ps1
```
- MySQL: `127.0.0.1:33307` (`nutriflow` password in `.tools/pass`, admin password in `.tools/admin`)
- Spring Boot: `127.0.0.1:8080`
- Vite Frontend: `http://127.0.0.1:5173/`

### Manual Backend / Frontend Commands

```powershell
# Backend (from backend/)
$env:DB_URL='jdbc:mysql://127.0.0.1:3306/fitness_diet_db'
$env:DB_USERNAME='nutriflow'
$env:DB_PASSWORD=Read-Host 'Database password'
.\mvnw.cmd spring-boot:run

# Frontend (from frontend/)
npm.cmd ci
npm.cmd run dev
```

---

## 9. Demo Accounts & Rehearsal Sequence

All accounts are fictional local demo records. Editing a profile's `fullName` updates its login username.

| Full name | Password |
| --- | --- |
| Ananya Rao | `01` |
| Rohan Mehta | `02` |
| Meera Nair | `03` |
| Kabir Sharma | `04` |
| Aditi Joshi | `05` |
| Arjun Patel | `06` |
| Isha Shah | `07` |
| Vikram Singh | `08` |
| Diya Kapoor | `09` |
| Neel Das | `10` |

### End-to-End CRUD & Workbench Rehearsal
1. Sign in as **Ananya Rao** (`01`) on the seeded day (or **Neel Das** / `10` to create a new plan from scratch).
2. Open **Quick Log**, add a `250 kcal` food item, edit it to `300 kcal` under **Meal Logs**, and then delete that item.
3. Run [database/demo.sql](file:///c:/Users/prati/Music/project/Nutriflow/database/demo.sql) in an autocommit MySQL Workbench session after each action — totals track `1340 → 1590 → 1640 → 1340 kcal` on unchanged seed data.
4. Or run [docs/rehearse.ps1](file:///c:/Users/prati/Music/project/Nutriflow/docs/rehearse.ps1) to perform the same flow through Vite and clean up its temporary entry.

---

## 10. Testing & Verification

### Backend Tests (`backend/`)
- **Unit & Mock Tests** ([AiTest.java](file:///c:/Users/prati/Music/project/Nutriflow/backend/src/test/java/com/fitness/dietmanager/AiTest.java)): Verifies IST-to-UTC conversion, 10 req/min rate limiting (`429`), label serving-basis math (`g`/`ml` mismatch rejection & rounding), and malformed AI JSON rejection (`503`).
- **MySQL Integration Tests** ([DatabaseTest.java](file:///c:/Users/prati/Music/project/Nutriflow/backend/src/test/java/com/fitness/dietmanager/DatabaseTest.java)): Runs when `DB_URL` ends in `/fitness_diet_test`. Covers profile/sole-weight delete protection (`409`), server-side `plan_id` resolution, plan target lock & deletion conflict (`409`), concurrent overlapping plan race safety (`CyclicBarrier` → `{201, 409}`), backdated weight preservation, auth (`401`/`403`), and idempotent batch retry + rollback.

```powershell
Set-Location backend
$env:DB_URL='jdbc:mysql://127.0.0.1:3306/fitness_diet_test'
$env:DB_USERNAME='nutriflow'
$env:DB_PASSWORD=Read-Host 'Database password'
.\mvnw.cmd test
```

### Frontend Verification (`frontend/`)
- **Lint**: `npm.cmd run lint`
- **Unit & Flow Tests**: `npm.cmd test` ([flows.test.tsx](file:///c:/Users/prati/Music/project/Nutriflow/frontend/src/flows.test.tsx) — calendar boundaries, CSV formula escaping, batch retry `requestId` preservation, AI preview cancel with zero DB writes, client-switch `AbortSignal`, single-slot swap approval)
- **Live Demo DOM Test**: Set `$env:VITE_CHECK_DEMO='true'` before `npx.cmd vitest run` to execute [dashboard.test.tsx](file:///c:/Users/prati/Music/project/Nutriflow/frontend/src/dashboard.test.tsx) against the freshly seeded running stack.
- **Typecheck & Production Build**: `npm.cmd run build` (`tsc --noEmit && vite build`)

---

## 11. Project Structure & Related Docs

```text
Nutriflow/
├── backend/
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/fitness/dietmanager/
│       │   │   ├── App.java         # Spring Boot entry, CORS, IST clock, Errors advice
│       │   │   ├── Account.java     # Session login/logout & X-Profile interceptor
│       │   │   ├── Entities.java    # Client, DietPlan, MealLog, WeightLog, WaterLog
│       │   │   ├── Records.java     # CRUD, pessimistic locking, batch idempotency
│       │   │   ├── Reports.java     # Recursive CTE daily/weekly/report aggregations
│       │   │   └── Ai.java          # Gemini RestClient, schemas, image clean, rate limit
│       │   └── resources/
│       │       └── application.properties
│       └── test/java/com/fitness/dietmanager/
│           ├── AiTest.java
│           └── DatabaseTest.java
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   ├── public/
│   │   ├── salad.svg
│   │   └── images/                  # hero-nutrition.svg, profile-cover.svg, meals-empty.svg, ai-spark.svg
│   └── src/
│       ├── main.tsx                 # Router, layout shell, interactive profile, views
│       ├── core.ts                  # Axios client, QueryClient, Zustand store, IST & CSV helpers
│       ├── components/UI.tsx        # Avatar, Badge, StatCard, EmptyState, MacroPill, MealSlotIcon, HydrationMeter
│       ├── Editor.tsx               # Shared modal drawer CRUD & AI draft/photo/label review
│       ├── Assistant.tsx            # AI chat, recipes, grocery checklist & insights
│       ├── Charts.tsx               # Lazy-loaded Recharts calorie & weight visualizations
│       ├── Login.tsx                # Studio login UI & session clear
│       ├── index.css                # Design tokens, dark mode & responsive/print styles
│       ├── flows.test.tsx
│       └── dashboard.test.tsx
├── database/
│   ├── schema.sql                   # Authoritative 5-table MySQL 8 DDL
│   ├── migration.sql                # Non-destructive, idempotent ALTER script for existing DBs
│   ├── seed.sql                     # 10 fictional clients + relative-date sample records
│   ├── queries.sql                  # Analytical SQL examples (joins, HAVING, subqueries)
│   └── demo.sql                     # Workbench rehearsal verification queries
├── docs/
│   ├── dictionary.md                # Column-level data dictionary
│   ├── api.http                     # Executable HTTP request collection
│   └── rehearse.ps1                 # Automated demo sequence script
├── Start-ExternalMySQL.ps1          # Launches Spring Boot against localhost:3306 + .env.local
├── Start-Demo.ps1                   # Launches portable .tools stack (MySQL 33307, Spring, Vite)
├── .env.example                     # Environment variable reference
└── task.md                          # Delivery & verification checklist
```

### Reference Links
- [Data Dictionary](docs/dictionary.md)
- [SQL Query Examples](database/queries.sql)
- [Migration Script](database/migration.sql)
- [HTTP Request Collection](docs/api.http)
- [Implementation & Verification Checklist](task.md)
