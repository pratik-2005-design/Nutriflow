# Gravitas Memory — NutriFlow

## UI / Architecture Decisions
- **Interactive sidebar profile footer**: Converted `.profile` in `frontend/src/main.tsx` from a static `<div>` to a `<NavLink to="/profile">` with avatar status dot, hover/active states, and chevron indicator so clicking the user profile card navigates directly to `/profile`.
- **Reusable UI components** (`frontend/src/components/UI.tsx`): Added `Avatar`, `Badge`, `StatCard`, `EmptyState`, `MacroPill`, `MealSlotIcon`, `HydrationMeter`, and `initials`.
- **Bespoke local SVG imagery** (`frontend/public/images/`): Created `hero-nutrition.svg`, `profile-cover.svg`, `meals-empty.svg`, and `ai-spark.svg` so visuals stay crisp at any DPI and load reliably without external image dependencies.
- **Design system** (`frontend/src/index.css`, `frontend/index.html`): Paired `Plus Jakarta Sans` display headings with `Inter Variable` body typography, semantic color tokens, layered shadows, glassmorphic sticky toolbar, dark-mode surfaces, hero banner, profile cover + metrics grid, 2x2 diet plan meal grid, hydration meter, and studio login card.
- **Test compatibility preserved**: Kept all existing selectors/text expected by `dashboard.test.tsx` and `flows.test.tsx` (e.g., `BMI {value}`, `View profile`, nav `title` attributes, `h1` headings, `Daily totals`, `Toggle theme`, `Sign out`).
