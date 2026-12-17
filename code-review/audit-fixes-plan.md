# Marketplace audit fixes: implementation plan

Started 17 Dec 2026. Source: the 14 Dec audit pack, already checked against our code in `dev-docs/code-review/marketplace-audit-14dec.html` (5 critical, 18 real, 2 set aside, 4 unnecessary, 4 false or passing). This plan covers what the frontend can fix, in what order, and what has to go to someone else. C4 and R1 stay set aside (user, 16 Dec: every name is an NFT its owner may list; no name filters, price caps or listing review).

Every fact below was checked on the code on 17 Dec (portfolio branch, which has uat 582f3c6 merged in; `origin/uat` is still 582f3c6).

**Reordered 17 Dec (user):** C1 is critical and lives on its own branch, so the dependency upgrade moved from phase 7 to phase 1 and runs alongside phases 2 to 4 instead of waiting for them. Every later phase moved down one; phase 8 is still the last.

---

## 0. Ground rules

1. **Branch:** `fix/audit-14dec`, made from the latest `origin/uat`. The Next.js and sharp upgrade (C1) gets its own branch, `nextjs-upgrade`, since it touches the whole app.
2. **No backend edits** (backend repo is read only). Items that need the backend, DevOps, design or legal get a short note each (phase 0), not a workaround that pretends to fix them.
3. **Wording first:** any new text the user sees (titles, the hidden H1, the meta description, any empty state) goes on a wording page in `dev-docs/code-review/wording/` for approval before it's built.
4. **Don't commit until the user says.** No Claude co-author line. Never commit `pages/design-preview/*`, CLAUDE.md or dev-docs.
5. **No `next build`, `next start` or `next dev`.** Browser checks run on the user's dev server (localhost:3002), light and dark, at 390, 834, 1024 and 1440.
6. **Testing log per phase** in `dev-docs/code-review/audit-fixes-progress.html` (Built, Decisions, Checks, In plain words, testing table with automated vs manual, who, environment, result, gaps).
7. Layering rules (CLAUDE.md §8) apply to every new file.

---

## 1. What goes where

| Item | What | Who | Phase |
|---|---|---|---|
| C1 | Next.js 15.5.7 and sharp 0.34.5 are behind (latest 15.5.31 and 0.35.6 on 17 Dec) | Frontend, own branch | 1 |
| R15 | No dependency audit | Frontend | 1 |
| C6 | Deep links to signed in pages bounce to the homepage | Frontend | 2 |
| C5 | Watchlist shows a fake saved price change and a fake alert | Frontend | 3 |
| R3 | Every listing tab says "Order details" | Frontend | 4 |
| R4 | Two title typos | Frontend | 4 |
| R5 | No H1 on the homepage | Frontend | 4 |
| R7 | Meta description promises "permanent" names | Frontend (wording approval) | 4 |
| R2 | Sitemap lists login only pages | Frontend | 4 |
| R19 | No security.txt | Frontend (needs a contact email) | 4 |
| R6 | Social preview is an SVG | Design makes the image, frontend swaps one line | 4 (when the image exists) |
| R10 | Trails and pending domains "Failed to fetch" on History | Frontend checks, backend if a route is missing | 5 |
| C2 | No CSP or HSTS, X-Powered-By sent | Frontend (headers), DevOps (Cloudflare) | 6 and 7 |
| R13 | No Cross-Origin-Opener-Policy | Frontend | 6 |
| C3 (interim) | Login cookies written without Secure or SameSite | Frontend interim, backend for the real fix | 6 |
| C3 (real fix) | Tokens should be HttpOnly cookies set by the API | Backend + frontend | Note only |
| R9 | Session check answers 401 for every signed out visitor | Backend | Note only |
| R11 | Wallet sign in message has no domain or expiry (not SIWE) | Backend + frontend | Note only |
| R12 | Reown project ID not locked to our origins | Reown account owner | Note only |
| R16 | Public fallback RPCs (drpc, publicnode, 1rpc) on all five chains | DevOps (env keys) | Note only |
| R17 | Load balancer TLS policy unchecked | DevOps | Note only |
| R18 | API CORS with credentials unchecked | Backend | Note only |
| R8 | No Terms link, privacy page missing company, date, contact, fee | Legal writes, frontend links | Note only, then a small task |
| R14 | Listings not server rendered for search | Frontend project (1 to 2 sprints) | Separate plan, not here |

---

## 2. Phases

### Phase 0: branch, wording page, notes for others

1. Create `fix/audit-14dec` from `origin/uat`.
2. Wording page `dev-docs/code-review/wording/audit-fixes-wording.html`, drawn as mockups:
   1. R3 listing tab title, proposed: `<name> for sale · <price> | Endless Domains`; while loading `Domain details | Endless Domains`; cancelled, expired or invalid: `<name> | Endless Domains`.
   2. R4 fixed titles: `Endless Domains | Web3 domain management platform & Marketplace: all in one place`, and "Marketplace" on /register (title and description).
   3. R5 homepage H1 text (visually hidden, since the hero headline is baked into the background image), proposed: "Endless Domains Marketplace: buy and sell Web3 domains".
   4. R7 meta description, proposed: "Buy and sell Web3 domains like .eth, .crypto, .x, .nft and .wallet across Ethereum, Polygon, Base, Arbitrum and BNB Chain. Most names are paid once; a few, like .eth, renew yearly."
   5. C5: what the watchlist shows instead of the fake numbers (proposed: nothing, the column and the Alerts panel hide on a real list; the signed out sample keeps them).
3. Notes for others, one short block each, in `dev-docs/code-review/audit-notes-for-others.md`: C3 real fix (backend), R9, R10 (if phase 5 finds a missing route), R11, R12, R16, R17, R18 (backend or DevOps), R6 (design), R8 (legal), R19 contact email.

**Done when:** the user approves the wording and the notes.

### Phase 1: dependencies (C1, R15), own branch, alongside phases 2 to 4

Runs right after phase 0 on its own branch, so it doesn't wait for, or get in the way of, the fixes on `fix/audit-14dec`. On `nextjs-upgrade` from `origin/uat`:
1. `npm audit` and record what's flagged (ethers, wagmi, AppKit and the rest).
2. Bump `next` to the latest 15.5.x and `eslint-config-next` with it. sharp isn't a direct dependency in `package.json`; next 15.5.31 accepts `^0.34.3 || ^0.35.5` (checked 17 Dec), so no `overrides` entry is needed. Bring sharp to 0.35.6 in the lockfile (an `npm install sharp@0.35.6` or `npm update sharp`, whichever keeps `package.json` cleanest). Fix anything the type check, lint and tests flag.
3. The user runs a build and a smoke test (we never run `next build`), including images (`next/image` everywhere) and the PWA plugin.
4. Upgrade other flagged packages only when the fix is a patch or minor bump; anything bigger gets its own note.
5. Stay on 15.5.x. Next 16 needs React 19 (wagmi, AppKit and others affected) and is a separate project, not part of this plan.

### Phase 2: C6, deep links stop bouncing

What's wrong, checked 17 Dec:
1. `ProtectedRoute` (`src/component/ProtectedRoute.tsx`) redirects to `/login` as soon as `authenticated` is false, while `AppContent`'s session check (`GET redirectauth/session` with credentials, the cookie exchange from the main site) may still be running.
2. When that check succeeds, `AppContent` calls `login()` from `AuthContext`, and `login()` always does `router.push("/")`. So a fresh load of any page with a main site session ends on the homepage, even a public page like a listing.
3. `/login` then sees a signed in user and `ProtectedRoute` sends it to `/`.

Fix:
1. `AuthContext` gains a "session check finished" state. `AppContent` sets it when its check answers (success, failure or error).
2. `ProtectedRoute` keeps protected pages blank (as now) and doesn't redirect until the session check has finished, so a user who is signed in through the main site stays on the page they opened.
3. `login()` stops pushing `/` when called by the session check (the session check only marks the user signed in). Real sign ins (email, Google, wallet) keep going somewhere, see 4.
4. Redirect to `/login?next=<path>` for a protected page, and after a real sign in go to `next` when it's a safe internal path (starts with one `/`, not `//`, not `/login`), else `/`.
5. Tests for the safe `next` check (pure helper in `src/helpers/auth/`).

Checks: open `/watchlist`, `/profile?tab=preferences`, `/history`, `/portfolio` directly with a main site session (signed in), signed out (lands on login with `next`, then back after sign in), and with only a marketplace cookie. A public page (`/details/...`, `/u/...`) opened while signed in through the main site stays where it is.

### Phase 3: C5, no fake numbers on a real watchlist

What's wrong: `useWatchlistInsights` and `useWatchlistAlerts` (`src/hooks/marketplace/watchlist/useWatchlistInsights.ts`) are MOCK, and `useWatchlistData` lays them over the real signed in list, so real users see a made up "Down 11% since you saved it", a made up premium crown and alerts nobody set.

Fix: lay the mock fields only over the signed out sample (`items.isMock`). On a real list: `savedPriceUsd` and `changePct` null, `isPremium` false, `alert` null. Then check what each watchlist composite shows for null (saved price cell, change, Alerts panel, summary tiles) and hide what would be empty or misleading, per the approved wording. Tests on the merge (move it into a pure helper).

Checks: signed in list (real) and signed out sample, light and dark, the four widths.

### Phase 4: titles, H1, description, sitemap, security.txt, social image

1. **R3:** `pages/details/[orderId].tsx` builds its meta from the order once it loads (title per the approved wording). Note: the order loads in the browser, so this fixes tabs and shared links opened in a browser, not what a crawler sees; that's R14.
2. **R4:** `pages/index.tsx` and `pages/register/index.tsx` typos.
3. **R5:** a visually hidden H1 in `MarketplaceHero` (the hero headline is part of the background image, `hero-network-bg.jpg`, so there's no visible text to promote). Use the project's existing visually hidden class if there is one, else add one to the module.
4. **R7:** the approved description in `pages/index.tsx`.
5. **R2:** `next-sitemap.config.js`: exclude `/profile`, `/watchlist`, `/history`, `/portfolio`, `/seller-hub/*`, `/notifications`, `/design-preview/*`, and disallow them in robots. Listing URLs wait for R14.
6. **R19:** `public/.well-known/security.txt` with the contact from phase 0 and an expiry a year out.
7. **R6:** when design delivers a 1200×630 PNG, put it in `public/assets/img/` and point `DEFAULT_OG_IMAGE` (`src/utils/constants.ts`) at it. Until then, nothing changes.

Checks: page source of `/`, a listing and `/register` (title, description, og image), one H1 on `/` (screen reader name), robots.txt and sitemap after the user's next build, security.txt served.

### Phase 5: R10, the two History errors

1. Read only checks of the two routes on uat and prod (`useTrailsPendingCheckouts` in `src/hooks/trails/`, `getPendingDomain` in `src/core/redux/domainListing.ts`): do they exist, answer, and allow our origin?
2. If a route is missing or blocked on prod, that's a backend or DevOps note (phase 0 file), and the frontend makes the failure quiet and harmless (no console error per poll, back off after repeated failures) without hiding a purchase in progress.
3. If both answer fine, find why the browser call fails (auth header, CORS preflight, wrong base URL) and fix it.

### Phase 6: security headers, step one (C2 part, R13, C3 interim)

In `next.config.ts`:
1. `poweredByHeader: false`.
2. `Strict-Transport-Security: max-age=31536000; includeSubDomains` (no `preload` until DevOps agrees, since it's hard to undo).
3. `Cross-Origin-Opener-Policy: same-origin-allow-popups`, so wallet and Google sign in popups keep working.
4. `Content-Security-Policy-Report-Only` with an allowlist built from what the app really loads: our API (`NEXT_PUBLIC_API_URL`), the RPCs in `src/lib/read-providers.ts` and the env RPC URLs, Reown and WalletConnect (relay, verify, pulse, explorer, fonts), Trails, Google sign in, `cryptologos.cc` images, the main site for the session check, and Next's own inline scripts (`'unsafe-inline'` for now, or nonces later). Report Only means nothing is blocked yet; violations only show in the console.

C3 interim in `src/core/services/cookies.service.ts`: write `access_token` and `refresh_token` with `sameSite: 'lax'` and `secure` on https. This doesn't make them HttpOnly (only the API can), but it stops them going over plain http or on cross site requests. Check that the main site cookie exchange still works on stage before keeping it.

Checks: response headers on every page type; every wallet flow on stage with the Report Only console open (connect MetaMask and Phantom, email and Google sign in, buy with USDT, buy with Trails, list, bulk list, delist, take control, watchlist), collecting every CSP report.

### Phase 7: enforce the CSP (C2)

After phase 6 runs clean on stage (no reports from real flows), switch `Content-Security-Policy-Report-Only` to `Content-Security-Policy`, run the same flows again, and keep a one line way back (env flag or a single constant) in case prod shows something stage didn't. The Cloudflare part of C2 is a DevOps note.

### Phase 8: final QA and docs

All fixes together on stage, both themes, four widths, signed in and out. Update the audit page (mark each item fixed with its commit), the progress page, CLAUDE.md if a rule changes (for example the login redirect), and memory.

---

## 3. Questions for the user

All answered 17 Dec: the user renamed the upgrade branch (Q1) and took the recommendation for everything else.

| # | Question | Recommendation | Answer (17 Dec) |
|---|---|---|---|
| Q1 | Branch: `fix/audit-14dec` from uat, and C1 on its own branch? | Yes, `chore/next-upgrade` | Yes; the upgrade branch is named `nextjs-upgrade` |
| Q2 | After signing in from a link, go back to that page (`?next=`)? | Yes | Yes |
| Q3 | C5: hide the saved price change and Alerts on real lists, keep them on the signed out sample? | Yes, until the backend stores them | Yes |
| Q4 | Who gives the security.txt contact email? | security@ or support@ on endlessdomains.io | security@endlessdomains.io, falling back to support@ if that mailbox doesn't exist; confirm which one receives mail in the phase 0 notes before phase 4 writes the file |
| Q5 | Who makes the 1200×630 share image? | Design; we keep the SVG until it exists | Design; SVG stays until then |
| Q6 | CSP: Report Only on stage first, then enforce after the wallet flows run clean? | Yes | Yes |
| Q7 | Send the "notes for others" yourself, or should I write them as messages ready to paste? | Ready to paste | Ready to paste |

---

## 4. Phase prompts

Paste one per session.

**Phase 0:** "Read dev-docs/code-review/audit-fixes-plan.md and marketplace-audit-14dec.html. Create branch fix/audit-14dec from origin/uat. Make the wording page dev-docs/code-review/wording/audit-fixes-wording.html (plan §2 phase 0 item 2, drawn as mockups) and dev-docs/code-review/audit-notes-for-others.md (item 3). Start audit-fixes-progress.html. Don't change code."

**Phase 1:** "Read the plan §2 phase 1. On nextjs-upgrade from origin/uat: npm audit, bump next and eslint-config-next to the latest 15.5.x and sharp to 0.35.6 (no overrides needed), fix what tsc, lint and tests flag, and list what the user must build and smoke test. Log it. Don't commit."

**Phase 2:** "Read the plan §2 phase 2. Fix C6 on fix/audit-14dec: session check finished state in AuthContext, ProtectedRoute waits for it, login() no longer pushes / from the session check, /login?next= with a safe next helper in src/helpers/auth and tests. Check on localhost:3002 signed in through the main site, signed out and with only a marketplace cookie. Log it in the progress page. Don't commit."

**Phase 3:** "Read the plan §2 phase 3. Fix C5: mock watchlist fields only on the signed out sample, null on real lists, pure helper with tests, hide what the approved wording says. Check both themes, four widths, signed in and out. Log it. Don't commit."

**Phase 4:** "Read the plan §2 phase 4. Do R3, R4, R5, R7 (approved wording), R2 sitemap and robots, R19 security.txt; R6 only if the image exists. Check page sources and the H1. Log it. Don't commit."

**Phase 5:** "Read the plan §2 phase 5. Check the Trails pending and pending domains routes on uat and prod (read only GETs), then fix or quiet the History errors as the plan says, and add a backend note if a route is missing. Log it. Don't commit."

**Phase 6:** "Read the plan §2 phase 6. Add poweredByHeader false, HSTS, COOP same-origin-allow-popups and a Report Only CSP built from what the app really loads; add sameSite lax and secure to the token cookies. List every wallet flow for the user to run on stage with the console open. Log it. Don't commit."

**Phase 7:** "Read the plan §2 phase 7. Using the CSP reports from phase 6, tighten the policy and switch it to enforce with a one line way back. Log it. Don't commit."

**Phase 8:** "Read the plan §2 phase 8. Final QA of all audit fixes on stage, then update the audit page, progress page, CLAUDE.md and memory."
