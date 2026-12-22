# Notification Centre: implementation plan

**Status (21 Dec 2026): phases 1 to 4 committed (0577404, b765e2f, 8551a13); stash restored 21 Dec, checks pass (516 tests, lint clean), user checked /notifications. Branch is 3 commits behind uat (merges cleanly) and not pushed. Next: merge uat in, phase 7 QA (5 and 6 parked), send designer questions. How it all connects: `how-it-works.html`.**

Planned 11 Dec 2026 from Figma section `208:16478` (file `hq6HmB04UFUlFiJp9f9eGv`). Frontend first: the backend has no notifications feed yet (§6), so the page is built on sample data behind a hook, the same way History and Portfolio started. Follows CLAUDE.md §4 (no `<img>`, no `<a>`, no `!important`, no fragments in `.map()`), §7 (dark mode from the first line) and §8 (layering).

## 0. Decisions (user, 14 Dec 2026). These override anything below

1. **Route is `/notifications`** (Q1 closed).
2. **Auctions stays in the list as Coming soon** (corrected by the user 14 Dec: not left out). The auction feature is still being planned, so it gets the same treatment as item 3.
3. **Auctions, Offers, Rewards and Mentions carry a "Coming soon" label** (the existing `coming-soon-badge`) wherever they appear as a category (rail filter rows, mobile Category options). They are not selectable while coming soon, and the sample data has no rows for them. Domain Activity, Watchlist and Updates are the working categories (Q2 closed).
4. **Header bell is on hold**: the user needs to ask first. Phase 5 is parked (Q5 open, do not build).
5. **Tabs are design only for now**: All, Unread, Mentions and System are drawn with their counts, All is always the active one, and clicking a tab does nothing yet. Q8 (what System means) is parked with them.
6. **Frontend only**: the backend isn't ready and its shape isn't decided, so the page runs fully on sample data behind the hooks, with the sample data chip. No backend message for now; phase 6 (real API) is parked. Behaviour such as sort, Unread only, filters and mark as read works locally on the sample data.
7. **Branch**: `feature/notification-centre`. Planned to wait for take control to reach uat; on 14 Dec the user chose to start earlier and pull uat in afterwards. Take control reached uat on 14 Dec (PR #248) and uat was merged into the branch on 15 Dec (cdef77a). Not pushed yet.

Still open: Q3 (the "Domain Transferred" group), Q6 (mobile Category: dropdown or sheet), Q7, Q9, Q10, Q11. Build with the defaults in §9 until answered.

## 1. Frame map

| Frame | Node | Size | Notes |
|---|---|---|---|
| Desktop light | `208:16479` | 1512 × 1399 | sidebar expanded, Notification row active |
| Desktop dark | `208:17227` | 1512 × 1399 | same content, dark tokens |
| Mobile light | `208:17980` | 392 × 1517 | no right rail; Category dropdown instead |
| Mobile dark | `208:18382` | 392 × 1382 | same |

No tablet frame (follow History's tablet approach, §5.6). Only the **All** tab is drawn; Unread, Mentions and System have no frames of their own.

## 2. Screen inventory (what each piece is)

1. **Header card** (`208:16481`): "Notification Centre" + "All your notifications in one place." The same card History and Profile use (`ProfileSettingsHeader`).
2. **Tabs** (`208:16485`, 386 × 36): All 9, Unread 9, Mentions 9, System. Text pills with a count bubble; the active one is the blue gradient pill (white pill with blue count in dark). On mobile the row scrolls sideways (System is cut off).
3. **Filter bar** (`208:16912`): a "Filter" label, a dark **Sort by: Newest** dropdown and an **Unread only** switch. Mobile adds a third control, **Category ▾** (`208:18325`), which replaces the desktop rail filters.
4. **Day groups** (`208:16965`): one bordered panel per group with a title and a black count bubble: **Today 9**, **Yesterday 2**, **Domain Transferred 2**.
5. **Notification row** (`208:16985` children): unread dot (left, only on unread), 32px gradient icon tile, title (bold), one line of body copy, a time line (blue in light, white in dark: "Just now", "1 hour ago", "Yesterday, 6:30 PM", "May 17, 4:21 PM") and a **category chip** on the right. Seven chip colours: Auctions (purple), Offers (green), Domain Activity (blue), Watchlist (yellow), Updates (pink/red), Rewards (teal green), Mentions (purple). On mobile the chip moves to the top right corner of the card and the body wraps.
6. **Right rail, Filters card** (`208:16550`, 305 × 472): "Filters" + "Clear All"; seven rows, each a checkbox, a category icon tile, a label and a count (Auctions 3, every other 1); then a full width **Apply Filters** gradient button.
7. **Right rail, Notification Settings card** (`208:16677`): bell icon, "Manage how and when you receive notifications.", **Manage Preferences →** link.
8. **Right rail, Need help card** (`208:16688`): "?" circle, "Visit our Help Center to learn more about notifications.", **Go to Help Center →**.
9. **Sidebar**: a new **Notification** row under Seller Hub (between Payouts and Promotions in Figma), drawn active with the light streak effect.
10. **Header**: the Figma header has a **bell icon with a small badge** after the theme toggle. Our header has no bell today.

### 2.1 Figma quirks to flag in comments (do not silently "fix")

1. **"Domain Transferred" is drawn as a day group**, but it contains "New bid on your auction", "New auction ending soon" and "You earned a reward". It reads like a third date group with a wrong title. Ask (Q3).
2. **Counts don't match**: Today shows 9 with 3 rows; the mobile Domain Transferred bubble says 9 with 4 rows; every tab says 9. Treat all counts as placeholders computed from data.
3. **"Just now" inside Domain Transferred** (a group below Yesterday) and "May 17" in the same group: sample text, not real ordering.
4. **The icon tile is the same gavel** for most rows on mobile; desktop has distinct icons per category. Follow desktop (one icon per category).
5. **Sidebar label "Notification"** (singular) vs page title "Notification Centre" (British spelling). Keep both exactly as drawn unless the designer says otherwise.
6. **The mobile bottom nav highlights Explore** in 208:17980, which reads as a copy leftover. The page highlights no bottom nav tab (MainLayout's rule: no active tab beats a wrong one).
7. **The desktop rail has no "Category" dropdown**, and mobile has no rail cards (no Settings, no Help). Mobile users reach preferences only through Profile.

## 3. What already exists to reuse (checked on `feature/take-control`, 11 Dec)

| Need | Reuse | Change needed |
|---|---|---|
| Page shell, sidebar, bottom nav | `MainLayout` + `MarketplacePageShell` (as History) | none |
| Header card | `ProfileSettingsHeader` from `composites/profile` | none |
| Tabs | `ProfileTabs` + `PillTab` | **Done in phase 1**: optional `PillTab.count` added (same prop name as the unmerged `portfolio` branch). The active chip follows this Figma (white pill, blue figure); portfolio styled it differently without a design, so keep this version when portfolio merges |
| Sort dropdown | `primitives/inputs/filter-dropdown` (pill variant, as `HistoryToolbar`) | none expected; check the dark "Sort by:" prefix style |
| Unread only | `primitives/toggles/switch` | none expected |
| Rail card frame, Clear All, Apply Filters | `HistoryRailCard`, the `HistoryFiltersCard` pattern, `PrimaryButton fullWidth` | new card, same structure |
| Checkbox rows | `primitives/inputs/checkbox` | none expected |
| Help card | `HistoryHelpCard` is History specific copy | make the body copy a prop (additive), or move it to a shared spot; reuse `HELP_CENTER_HREF` |
| Category chip | `primitives/badges/badge` has 5 variants (neutral/accent/success/warning/danger) | 7 categories with distinct tints: add a `category` chip via `data-category` styling in a notifications composite (as `HistoryTypePill` did), not new Badge variants |
| Day grouping helper | History groups by date | write `groupNotificationsByDay` as a pure helper |
| Mobile filter sheet | `HistoryFilterSheet` pattern | the Category dropdown can be `FilterDropdown` with multi select, or open a sheet (Q6) |
| Sample data loader | `useMockQuery` (module level loader, never an inline arrow: it loops forever) | none |

## 4. Routing and navigation

1. **Route**: `/notifications` (proposal; Q1). Signed in only, same guard as History.
2. **Sidebar**: add `{ id: 'notifications', label: 'Notification', href: '/notifications', icon: <bell>, requiresAuth: true }` to the Seller Hub section in `src/data/marketplace/navigation.ts`, between History and Promotions. Unread count as the row count is not drawn: leave it out (Q4).
3. **Mobile drawer**: picks the row up from the same data.
4. **Header bell**: drawn in Figma, missing in code. Proposal: a bell `Link` to `/notifications` with a dot when there are unread items. Ask before building (Q5), since it touches every page's header.
5. **Manage Preferences →** goes to `/profile?tab=notifications` (the settings tab that already exists).

## 5. New components

### 5.1 Composites: `src/design-system/composites/notifications/` (+ curated `index.ts`)

| Folder | Component | Draws |
|---|---|---|
| `listings/NotificationFilterBar` | Filter label, Sort, Unread only, mobile Category | §2 item 3 |
| `listings/NotificationGroup` | one day panel: title, count bubble, rows | §2 item 4 |
| `listings/NotificationRow` | dot, icon tile, title, body, time, chip; desktop row and mobile card layouts from one component via CSS | §2 item 5 |
| `listings/NotificationList` | maps groups; loading skeleton, empty states | |
| `right-rail/NotificationFiltersCard` | checkbox list with icons and counts, Clear All, Apply Filters | §2 item 6 |
| `right-rail/NotificationSettingsCard` | bell, copy, Manage Preferences link | §2 item 7 |
| `shared/NotificationCategoryChip` | the seven tinted chips | |
| `shared/NotificationCategoryIcon` | the gradient tile with one glyph per category | |

Help card: reuse `HistoryHelpCard` with a copy prop (§3).

### 5.2 Assets

Category glyphs: use react-icons/lucide where a plain match exists (gavel, heart, at sign, megaphone, gift) and export only what doesn't match from the dark and light frames. The gradient tile itself is CSS.

## 6. Backend status (checked 11 Dec against `origin/uat` 698982fd)

1. **There is no notifications feed.** No entity, no list endpoint, no unread or read state.
2. What exists: `GET/PATCH /users/notifications` (the five settings switches + email/telegram channels, already used by Profile's Notifications tab) and the email pipeline in `marketplacev2/notification` with `MarketplaceEmailKind`: WATCHER_SOLD, WATCHER_EXPIRED, WATCHER_ENDED, SELLER_SOLD, SELLER_ENDED, BUYER_RECEIPT, LISTED, WATCHLIST_ADDED, WATCHER_PRICE_DROP, EXPIRY_WARNING, TRAILS_PURCHASE_REFUNDED, BULK_LISTED, CANCEL_NOT_CONFIRMED.
3. **Those email kinds are the natural source.** If the backend writes one notification row every time it sends (or would send) one of these emails, the feed covers Domain Activity, Watchlist and Updates on day one.
4. **Categories with no product behind them yet**: Auctions (sidebar says Coming soon), Offers (no offers in v2), Rewards / ED Points (not in marketplace v2), Mentions (no tagging or threads anywhere). Q2.

### 6.1 What to ask the backend for (phase 0 message)

1. `GET /users/notifications/feed?page&limit&category[]&unreadOnly&sort` → `{ items: [{ id, kind, category, title, body, domainName?, tokenId?, chain?, link?, createdAt, readAt }], meta, countsByCategory, unreadCount }`.
2. `PATCH /users/notifications/feed/read` with `{ ids }` or `{ all: true }`.
3. `GET /users/notifications/unread-count` (cheap, for the header bell and tab counts).
4. Write a row for every `MarketplaceEmailKind`, including the ones the settings switches turn off for email (in app should still show them, or not: Q7).
5. Title and body: decide whether the backend sends final text or the frontend builds it from `kind` + fields (recommended: frontend builds it, so wording stays in `helpers/notifications/labels.ts` and can be approved as a visual page).

## 7. Data model (frontend)

1. `src/types/notifications/index.ts`: `NotificationCategory` (`auctions | offers | domain-activity | watchlist | updates | rewards | mentions`), `NotificationTab` (`all | unread | mentions | system`), `NotificationItem`, `NotificationGroup`, `NotificationFilters`, `NotificationSort`.
2. `src/data/notifications/sample.ts`: the Figma rows, plus enough extra rows to exercise every category, read and unread, and three day buckets.
3. `src/helpers/notifications/`: `labels.ts` (category labels, tab labels, empty copy), `groupByDay.ts` (Today / Yesterday / date headings, local time), `relativeTime.ts` ("Just now", "1 hour ago", "Yesterday, 6:30 PM", "May 17, 4:21 PM"), `filterNotifications.ts` (tab + categories + unread + sort). All pure.
4. `src/hooks/notifications/`: `useNotifications` (sample via `useMockQuery` now, RTK Query later), `useNotificationFilters` (draft vs applied, like `useHistoryFilters`), `useMarkNotificationsRead` (local only until the API exists).
5. Later: `src/core/redux/notifications.ts` + endpoint enums.
6. Wiring: `pages/notifications/index.tsx` calls the hooks; composites only draw (§8 rule 6, 7).

## 8. Page states and behaviour

1. **Tabs**: All = everything; Unread = `readAt` null; Mentions = category mentions; System = category updates (Q8). Counts from data.
2. **Sort**: Newest / Oldest (only Newest is drawn; Q9).
3. **Unread only**: filters the current tab. On the Unread tab it is redundant: keep it visible but checked and disabled, or hide it (Q9).
4. **Rail filters**: draft until Apply Filters; Clear All resets; Apply disabled when nothing changed (History's rule).
5. **Mobile Category**: applies immediately (no Apply button drawn).
6. **Clicking a row**: marks it read and goes to its link (domain page, My Domains, receipt). Not drawn: Q10.
7. **Mark all as read**: not drawn anywhere. Q10.
8. **Long lists**: not drawn. Proposal: "Load more" under the last group, or infinite scroll. Q11.
9. **Empty states** (no notifications, nothing matches filters, Mentions empty): not drawn; reuse History's empty pattern and wording style, shown as a visual page for approval.
10. **Loading**: skeleton rows inside one group panel.
11. **Sample data chip** while on sample data (same `sample-data-chip` as Portfolio/History).

### 8.1 Tablet (768 to 1039px)

No frame. Rail stacks above the list like History. Filters card stays full width; Settings and Help go side by side (CLAUDE.md §5 tablet check).

## 9. Open questions

| # | Question | Default if unanswered |
|---|---|---|
| Q1 | Route: `/notifications` or under Seller Hub (`/seller-hub/notifications`)? | `/notifications` |
| Q2 | Auctions, Offers, Rewards, Mentions have no product yet. Show them in filters and tabs anyway (empty), hide them, or show "Coming soon"? | build all as drawn, on sample data ([[follow-figma-dont-hide]]); decide before going live |
| Q3 | "Domain Transferred" group: a date group with a wrong title, or grouping by category? | date groups (Today, Yesterday, then dates) |
| Q4 | Unread count on the sidebar row? | no (not drawn) |
| Q5 | Build the header bell (every page) in this work or later? | ask before building |
| Q6 | Mobile Category: multi select dropdown or a bottom sheet with checkboxes + Apply? | multi select dropdown |
| Q7 | Should in app rows respect the email switches in Profile? | in app always shows; switches are email only |
| Q8 | What counts as "System"? | Updates category |
| Q9 | Sort options beyond Newest? Unread only on the Unread tab? | Newest / Oldest; switch hidden on Unread |
| Q10 | Row click and Mark all as read: wanted? where? | row click marks read + navigates; ask about Mark all |
| Q11 | Pagination for long lists? | Load more, 20 per page |

## 10. Build order and per phase prompts

Branch: `feature/notification-centre`, cut from uat 89094e3 on 14 Dec, uat merged in on 15 Dec (§0 item 7, §12.2). Phases 0 (backend part), 5 and 6 are parked (§0). Log every phase in `dev-docs/notification-center/notification-centre-progress.html` with the detailed format and Testing log.

### Phase 0: Messages (no code)
Draft the backend message (§6.1) and the designer message (Q2, Q3, Q6, Q9, Q10, Q11, empty states, mark all as read). The user sends them.

> Prompt: "Notification Centre phase 0: write the backend and designer messages from plan §6.1 and §9 into dev-docs/notification-center/phase0-messages.md. Don't send anything."

### Phase 1: Foundations (done 14 Dec 2026, see §12)
Types, sample data, pure helpers (group by day, relative time, filter, labels), `useNotifications` / `useNotificationFilters` on sample data, route `/notifications` with header card + tabs (add `PillTab.count` additively, matching portfolio's version), sidebar row.

> Prompt: "Notification Centre phase 1 per plan §7 and §4: types, sample data, helpers, hooks on sample data, the /notifications page with header and tabs, PillTab.count, sidebar row. Run the §8 layering greps and tsc/eslint. Check light and dark at 1440/834/390 on the dev server (3002)."

### Phase 2: List
`NotificationCategoryIcon`, `NotificationCategoryChip`, `NotificationRow` (desktop + mobile card), `NotificationGroup`, `NotificationList` with loading and empty states.

> Prompt: "Notification Centre phase 2: the list composites from plan §5.1 against Figma 208:16985 (light) and 208:17738 (dark), mobile 208:18086 / 208:18488. Flag the §2.1 quirks in comments. Both themes, three widths."

### Phase 3: Filter bar and behaviour
`NotificationFilterBar` (sort, unread only, mobile Category), tab filtering, sort, unread only, row click marks read locally.

> Prompt: "Notification Centre phase 3: filter bar and behaviour per plan §8 items 1 to 6, on sample data."

### Phase 4: Right rail
`NotificationFiltersCard`, `NotificationSettingsCard`, Help card (copy prop), tablet layout.

> Prompt: "Notification Centre phase 4: right rail from Figma 208:16549 / 208:17297 and the tablet layout in plan §8.1."

### Phase 5: Header bell (only if Q5 says yes)

### Phase 6: Real API (when the backend lands)
RTK Query endpoints, swap the hooks, unread count, mark read, keep sample data behind the chip until stage has it.

### Phase 7: Final QA
Static checks, a11y (tabs, checkboxes, switch by keyboard), every state, both themes, three widths, shell regression on History / My Domains / Profile.

## 11. Verification (every phase)

1. `tsc` and `eslint` clean; never run `next build`/`dev` (use the user's server on 3002).
2. CLAUDE.md §8 greps print nothing for `composites/notifications`.
3. Light mode on other pages unchanged (shared components touched: `ProfileTabs`, `HistoryHelpCard`, navigation data).

## 12. Build status

| Phase | Status | Notes |
|---|---|---|
| 0 Messages | Designer part not started; backend part parked (§0 item 6) | Designer questions ready in `designer-questions.md` |
| 1 Foundations | **Committed 14 Dec** (0577404) | 17 vitest, tsc/eslint/layering clean; user checked dark desktop. Unseen: light `/notifications`, tablet, mobile |
| 2 List | **Committed 15 Dec** (b765e2f) | 5 composites in `composites/notifications/` (list, group, row, icon tile, chip), 10 glyph SVGs in `public/assets/img/notifications/`; state wording approved 14 Dec (`wording/list-states-wording.html`); browser check pending |
| 3 Filter bar and behaviour | **Committed 21 Dec** (8551a13, with phase 4) | Sort, Unread only, Category below desktop, rows open and mark read locally; wording approved 15 Dec; user checked the page 21 Dec |
| 4 Right rail | **Committed 21 Dec** (8551a13) | Filters card (desktop), Notification Settings, Need help; reuses History's rail frame and an extended `HistoryHelpCard`; tablet: Filters hidden, two link cards side by side; user checked 21 Dec |
| 5 Header bell | Parked (§0 item 4) | |
| 6 Real API | Parked (§0 item 6) | |
| 7 Final QA | Not started | |

### 12.1 Phase 1 file map (as built)

| File | Role |
|---|---|
| `src/types/notifications/index.ts` | Categories, Coming soon list, tabs, sort, item, group, filters, sample seed |
| `src/data/notifications/sample.ts` | 11 sample rows (Domain Activity, Watchlist, Updates only), minutes before now, prices in USDT |
| `src/helpers/notifications/labels.ts` | Title, subtitle, tab and category labels, `isComingSoonCategory` |
| `src/helpers/notifications/time.ts` | Row time text and day headings, local time, `now` passed in |
| `src/helpers/notifications/list.ts` | Materialise samples, filter + sort, group by day, counts |
| `src/helpers/notifications/notifications.test.ts` | 17 tests |
| `src/hooks/notifications/useNotifications.ts` | Sample list via `useMockQuery`, `isMock` |
| `src/hooks/notifications/useNotificationFilters.ts` | Sort, Unread only, draft/applied categories, Coming soon guard |
| `pages/notifications/index.tsx` + `notifications.module.scss` | Page: header card, tabs (drawn only), Sample data chip, empty list panel, empty rail slot |
| `ProfileTabs.tsx` / `.module.scss` (shared) | `PillTab.count` chip |
| `src/data/marketplace/navigation.ts` | Sidebar row "Notification" (LuBell) under Seller Hub after History |
| `src/helpers/marketplace/routes.ts` | `NOTIFICATIONS_HREF` |

### 12.2 Branch notes

Cut from `origin/uat` 89094e3 before `feature/take-control` merged (user agreed 14 Dec). Take control landed on uat as PR #248 (12fe41f); uat was merged in on 15 Dec as cdef77a with no conflicts (tsc clean, 513 tests pass). The untracked `pages/design-preview/take-control.*` fails `tsc` on this branch (its components live on take control); never commit it.

### 12.3 Phase 2 file map (committed b765e2f)

| File | Role |
|---|---|
| `composites/notifications/listings/NotificationList` | Loading (3 pulsing rows), error (Retry), empty (Clear filters when filtered), or the day panels |
| `composites/notifications/listings/NotificationGroup` | One day panel: heading, count bubble, rows |
| `composites/notifications/listings/NotificationRow` | One card: unread dot, tile, title, detail, time, chip; mobile puts the chip top right |
| `composites/notifications/shared/NotificationCategoryIcon` | 33px blue gradient tile (27.3px on mobile via `--tile-scale`), white glyph; grain reuses `my-domains/stat-card-noise.png` |
| `composites/notifications/shared/NotificationCategoryChip` | Seven tinted category pills, light and dark; Updates text lightened in dark for contrast |
| `composites/notifications/index.ts` | Curated barrel |
| `public/assets/img/notifications/*.svg` | Glyphs from Figma (gavel in 4 layered parts) |
| `helpers/notifications/labels.ts` | `NOTIFICATION_STATE_COPY` (approved) |
| `pages/notifications` | Wires filters + helpers into the list; one "now" per load |

Each component folder has the usual three files (`.tsx`, `.module.scss`, `index.ts`), which is why the phase touched 31 paths (2 of them the untracked local take control preview, never committed).
