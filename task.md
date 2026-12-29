# NutriFlow implementation checklist

Checked items have implementation or test evidence. Open items include partially verified work.

## 1. Foundation · 1–2 hours

2026-12-28. Used portable Java 21, Maven 3.9.11 and MySQL 8.4.10. Validated schema on startup and queried 10 clients, 10 plans, 203 foods, 50 measurements and 30 water entries through the MySQL CLI. Workbench GUI unavailable.

- [x] Inspect the repository, installed Java, Node and MySQL. Preserve existing work.
- [x] Scaffold Spring and Vite, configure environment examples and ignore secrets.
- [x] Add five tables, constraints, indexes and non-destructive schema setup.
- [ ] Seed fictional histories and verify record counts in Workbench.
- [x] Configure CORS, DTO errors, QueryClient, Axios, routing and theme.
- [x] Display real client records through the API.

## 2. First demo · 4–6 hours

The rehearsal script sent requests through Vite and Spring. Independent SQL reads matched the API at 1340, 1590, 1640 and 1340 kcal. The update kept its ID. Repeated after a Spring restart.

- [x] Implement searchable client CRUD, profile, validation and BMI.
- [x] Implement plan CRUD, approval, date locking and history.
- [x] Implement meal CRUD and transactional multi-food save with retry protection.
- [x] Add daily SQL totals, dashboard counts and quick entry.
- [x] Implement shared forms, mutation invalidation and confirmation dialogs.
- [x] Rehearse the 250 → 300 → delete sequence in demo.sql.

## 3. Tracking · 3–5 hours

The live DOM test exercised page navigation and the theme toggle. Checked report JSON, missing days and targets. Responsive rendering, actual PDF output, keyboard focus and timed reminder delivery need a browser check.

- [x] Add historical weights, goal progress and hydration CRUD.
- [x] Add logging streak, expiry, excess indicators and in-app reminders.
- [x] Implement daily, weekly and monthly summaries and previous-period comparison.
- [x] Add accessible charts, meal distribution and missing-day handling.
- [x] Add printable diet plans, PDF reports and CSV export.
- [ ] Check mobile layouts, dark theme, loading and error states.

## 4. Gemini drafts · 4–6 hours

JUnit covered malformed output, serving math and rate limiting. Vitest covered cancellation, single-slot review, approval and manual retry. AI draft routes returned 503 with no key. Live provider and photo quality remain unverified.

- [x] Configure provider adapter, schema validation, timeout and request limits.
- [x] Add editable budget and cuisine-aware plans, regeneration and single-meal swaps.
- [x] Add text parsing and shared food review form.
- [ ] Add image validation, photo estimates and label serving calculations.
- [x] Check approval, cancellation, duplicate submits and manual fallback.

## 5. Chat and tools · 3–5 hours

The live DOM test obtained local totals. The component test confirmed request cancellation on client switch. Provider-dependent languages, insight, grocery and recipe quality remain unverified. The provider has no write tools. There is no access control on the local API.

- [x] Add client-scoped context and deterministic answers for numeric totals.
- [ ] Implement English, Hindi and Kannada chat with bounded history.
- [x] Verify stale responses are discarded on client change.
- [ ] Add daily and weekly insights with invalidation after updates.
- [ ] Add recipes, grocery checklist, estimated costs and download.
- [ ] Verify AI cannot write directly or expose another client’s details.

## 6. Verification · 3–6 hours

Maven package with DB_URL pointing at fitness_diet_test passed 10 tests. npm run lint, npx vitest run with VITE_CHECK_DEMO=true (6 tests) and npm run build passed. SQL examples executed against MySQL. No separate clean checkout, live Gemini call, Workbench or interactive browser was available.

- [x] Run backend unit, controller and separate MySQL integration tests.
- [x] Test conflicting plans, invalid data, partial failures and backdated edits.
- [ ] Test AI offline, rate limits, malformed replies and live fictional examples.
- [x] Run npm run lint, npx vitest run and npm run build.
- [ ] Check keyboard use, mobile navigation, contrast and printable layouts.
- [x] Prepare queries.sql with joins, aggregates, HAVING, subqueries, plan status, target comparisons and transaction examples.
- [x] Deliver ER diagram, data dictionary, API requests and Windows setup guide.
- [ ] Rehearse clean setup, Workbench updates, restart persistence and offline operation.
