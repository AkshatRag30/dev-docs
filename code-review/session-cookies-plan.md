# Secure session cookies (audit C3, real fix): implementation plan

Started 23 Dec 2026. Source: the backend dev's `SESSION_COOKIE_MARKETPLACE_CHANGES.docx` (written against uat `dc074cd`). Plain explanation for the user: `dev-docs/code-review/session-cookies-explained.html`. Audit context: C3 in `marketplace-audit-14dec.html`; the interim fix (Secure + SameSite Lax) shipped in phase 6 of `audit-fixes-plan.md` (39dad59).

Checked on 23 Dec: `origin/uat` is still `dc074cd`, so the doc's line numbers hold. Token code is in 31 files on uat (27 hits in `api.service.ts` alone). `PUBLIC_ENDPOINTS` is already in uat's `src/core/redux/api.ts`. Tests run with vitest (`npm test`). Four test files touch the order client or listing retry: `backendCheckoutSource.test.ts`, `browserCheckoutSource.test.ts`, `listingOrderRetry.test.ts`, `multichainPhase9.test.ts`. `builderProfileDomain` doesn't exist in this repo (the doc expects that, so the check is a no-op here).

**Backend status:** first backend release merged on uat; it accepts both the old Bearer login and the new cookie login. Stage CORS checked 23 Dec: exact origin, credentials true and `X-Requested-With` allowed, for both `stagemarketplace` and `stage` (main site). Production CORS not checked. **Backend answered 23 Dec: a failed refresh deletes the marker**, so no failed refresh guard is needed on our side.

---

## 0. Ground rules

1. **Branch:** `session-cookies-fix`, made from the latest `origin/uat`, worked in a git worktree in the scratchpad (as with `fix/audit-14dec`), so the uncommitted Portfolio work on `portfolio` is never touched. (Q1)
2. **The doc is the spec.** Follow its code and steps unless this plan names a change (§3). Anything new that the doc doesn't cover gets asked, not invented.
3. **No backend edits**, and no edits to the main website (webui) repo from here. Anything they need goes in a ready to paste note.
4. **Wording first:** new text the user sees (the logout error toast, anything else that turns up) goes on a wording page in `dev-docs/code-review/wording/` for approval before it's built.
5. **Don't commit until the user says.** No Claude co-author line. Never commit CLAUDE.md, dev-docs or `pages/design-preview/*`.
6. **No `next build`, `next start` or `next dev`.** Type check, lint and `npm test` are fine. Browser checks are run by the user.
7. **No browser checks before stage (user, 23 Dec: can't run the backend locally).** localhost:3002 against the stage API can't keep the new cookies (Lax cookies aren't sent between different sites), so phases 1 to 5 are checked with tsc, lint, `npm test` and the token search only. On localhost the user can still check signed out and public pages (home, details, `/u/…`) and that no request carries a Bearer header. Every signed in check happens on stage in phase 6, with both sites deployed, so expect a fix round there. **Local setup, built 24 Dec (local API proxy, copied from the main website):** `LOCAL_API_PROXY_ORIGIN=https://stagemarketplace.endlessdomains.io` and the stage `SESSION_MARKER_COOKIE` in `.env.local`, then `npm run dev` on http://localhost:3002; explained in `local-proxy-explained.html`. Earlier proposal, now a fallback: open the dev server as `https://local.endlessdomains.io:3002` (hosts line, mkcert certificate, `allowedDevOrigins`, stage marker name) so the page is same site with the stage API; needs the backend to allow that origin on stage and the Google client to list it. Explained in `session-cookies-explained.html` §12; worth one test right after phase 3.
8. **Testing log per phase** in `dev-docs/code-review/session-cookies-progress.html` (Built, Decisions, Checks, In plain words, testing table: automated vs manual, who, environment, result, gaps).
9. Layering rules (CLAUDE.md §8): backend calls only in `src/core/services` and `src/core/redux`; `src/lib/wallet-proof.ts` touches localStorage, so it isn't a helper; no new code in `src/component` (editing existing files there is fine).

---

## 1. What goes where

| Part | What | Who | Phase |
|---|---|---|---|
| Marker name per env | Confirm the exact stage name; set `SESSION_MARKER_COOKIE` everywhere | Backend confirms, DevOps sets | 0 |
| Failed refresh and the marker | Does the API delete the marker when a refresh fails? | Backend: yes (answered 23 Dec) | Done, no frontend step |
| New session layer | `session-cookies.ts`, `session.service.ts`, `api-client.ts`, `wallet-proof.ts`, next.config env | Frontend | 1 |
| API pipes | `api.service.ts`, `error.service.ts`, RTK base query, `callBackend`, profile `request` | Frontend | 2 |
| Login, startup, refresh, logout | Login forms, `_app`, middleware, register, AppContent, AuthContext, header, AutoLogoutHandler | Frontend | 3 |
| Wallet proof | Proof hint in localStorage, prove-wallet, History hooks, sign out other sessions | Frontend | 4 |
| Remove the handoff and leftovers | `apicall.ts`, redirect page, header post redirect, hooks, token enum, dead files, `jwt-decode` | Frontend | 5 |
| Main website (webui) | The same change on the main site | Whoever owns webui (Q2) | Alongside, released together |
| Stage QA | The doc's full test list, both sites deployed | User + team | 6 |
| Production | CORS check, env, joint release, watch errors | DevOps + backend + both sites | 7 |
| Final cleanup | Remove `OLD_ACCESS` / `OLD_REFRESH` before the backend's final release | Frontend | 8 (later) |

---

## 2. Phases

### Phase 0: branch, questions, notes, wording

1. Create `session-cookies-fix` from `origin/uat` in a scratchpad worktree.
2. Get the **exact stage marker name** from the backend dev (or log in once with the new header and copy it from DevTools → Application → Cookies). Record it in the progress page.
3. Record in the progress page: the backend answered (23 Dec) that a failed refresh deletes the marker, so no guard is needed.
4. Notes, ready to paste, in `dev-docs/code-review/session-cookies-notes-for-others.md`:
   1. DevOps: add `SESSION_MARKER_COOKIE` per environment (prod `ed_logged_in`, stage the confirmed name); check the `/redirect` page in server logs before it's deleted; release both sites together.
   2. webui owner: the same change on the main site, same release slot.
   3. Backend: production CORS same as stage (one line yes).
5. Wording page `dev-docs/code-review/wording/session-cookies-wording.html`, drawn: the logout error toast ("Could not log out. Please try again."), and a note that the "Your session will expire soon" popup goes away (Q5).
6. Start `session-cookies-progress.html`.

**Done when:** marker name known, wording approved, notes approved, Q1 to Q6 answered.

### Phase 1: the new session layer (nothing wired yet)

Add the doc's §10 files exactly, plus the wallet proof file. Nothing imports them yet, so the site behaves the same after this phase.
1. `src/core/services/session-cookies.ts`, `session.service.ts`, `api-client.ts` (doc §10).
2. `src/lib/wallet-proof.ts` (doc step 5).
3. `next.config.ts` env block: `sessionApiBase: process.env.NEXT_PUBLIC_API_URL`, `sessionMarkerCookie: process.env.SESSION_MARKER_COOKIE`. Add the key to `.env-cmdrc.example`.
4. Vitest tests (new, the doc has none): `hasLoginCookie` (marker, old refresh, neither); `mayRefresh` (login, refresh, logout, session and logout-cookies paths never refresh); `checkSession` with a mocked fetch (200, 401 then refresh then 200, 401 then refresh 401, network error throws and doesn't log out, ten calls at once make one request); `apiFetch` (one retry on 401, no retry on a login path, no retry when the marker is missing); `logoutSession` throws on a failed response; `logoutWhenIdle` leaves the pending flag when the API is down; `wallet-proof` (other user, other address, older than 55 minutes). Fake `navigator.locks` and `BroadcastChannel` in the test setup.

Checks: tsc, lint, `npm test`.

### Phase 2: the API pipes (doc step 2)

1. `src/core/services/api.service.ts`: delete the global axios interceptor (14 to 29) and the shared `headers` variable (12); `getApi`, `postApi`, `putApi`, `deleteApi`, `deleteBulkApi` use `apiFetch`, check `response.ok`, drop their own retry; `getApi`'s Unstoppable Domains branch stays plain `fetch` with no login header; `postApiCall`, `putApiCall`, `getApiUnAuth`, `getCryptoAddress`, `analyzeDomain` use `apiClient`; delete `axiosInstance` (328 to 335), `logoutUserApi` (303 to 322), `postRefreshToken` (350 to 377). Check every caller of `postApi`, since it now throws on an error where it used to return.
2. `src/core/services/error.service.ts`: the 401 case (from line 39) becomes `parseError(error)`.
3. `src/core/redux/api.ts`: the doc's `rawBaseQuery` + `baseQueryWithSession`; public seller endpoints stay without the header (CLAUDE.md: they must stay unauthenticated, every 404 is "not found"). Check that the endpoint is really named `changePassword`.
4. `callBackend` (`src/lib/marketplace-order-client.ts` 45 to 58) and `request` (`src/core/services/profile-settings.service.ts` 20 to 41): drop token lines, use `apiFetch`, pass an optional `renewsSession`.

Checks: tsc (expect errors only where later phases still read tokens), lint, `npm test` (fix the four order client tests if their mocks break). Browser check with a local backend if Q3 allows: browse signed in, every page loads.

### Phase 3: login, startup, refresh, logout (doc steps 3 and 4)

1. Login forms: `auth-component` 134 to 136, `google-signup` 37 to 39, `wallet-signup` 77 to 79. Delete the token saving, wrap only the API call in `withSessionLock`, `await finishLogin()` before `login()`. Wallet login also calls `saveWalletProof(checksummed)`.
2. `pages/_app.tsx`: `getInitialProps` uses `hasLoginCookie(req.cookies)` on the server and `looksLoggedIn()` in the browser; delete the once a minute token timer (65 to 93).
3. `middleware.js` line 27 and `pages/register/index.tsx` line 25: `hasLoginCookie`.
4. `src/component/AppContent.tsx`: the doc's `handleCheckSession`, always ending in `markSessionChecked()` (keeps the C6 fix).
5. `src/context/AuthContext.tsx`: `endSession`, `onSessionChange` (reset RTK state when the account changes, clear the wallet proof on logout), `logout()` waits for the API and shows the approved toast on failure, keeps `sessionStorage.clear()`. First state from the server's `initialAuthenticated` (§3 item 2).
6. Header `handleLogout` becomes `logout()` (the 22 Dec account menu and centered confirm modal stay as they are).
7. `src/lib/AutoLogoutHandler.tsx`: delete token expiry code, the "session will expire soon" popup and the wallet listener (21, 44 to 124); add the doc's quiet refresh effect; idle logout uses `logoutWhenIdle()` and runs only when someone is logged in.
8. No failed refresh guard: the backend deletes the marker when a refresh fails (answered 23 Dec).

Checks: tsc, lint, tests. Browser (local backend or stage): leave a session idle past the refresh token's 1 hour (or delete the refresh cookie), then reload: the marker is gone, the page shows logged out and makes no repeated refresh calls; email, Google and wallet login; wrong password shows the error with no refresh call; reload, new tab, second tab; logout in one tab logs out the other; API blocked → logout shows the error; user A then user B shows nothing of A; deep link to /profile signed out then log in returns to /profile (C6).

### Phase 4: wallet proof (doc step 5)

1. `src/lib/marketplace-order-client.ts`: delete the event (15 to 20), token claims and time helper (86 to 104), `hasFreshWalletVerification` / `isWalletVerificationFresh` (117 to 134); import and re export `isWalletVerificationFresh` from `wallet-proof.ts` so other files keep working.
2. `proveWallet` (142 to 161): `renewsSession: true`, stop reading `result`, call `saveWalletProof(address)`.
3. `callBackend`: `clearWalletProof()` on `WALLET_NOT_VERIFIED`.
4. History: remove the early proof checks in `useHistoryActivities.ts` (130 to 133) and `useHistorySummary.ts` (29); the summary hook treats `WALLET_NOT_VERIFIED` as "not ready", not an error.
5. `profile-settings.service.ts` `signOutOtherSessions` (78 to 82): one call with `renewsSession: true`, no token saving.

Checks: tsc, lint, `npm test` (the order client tests). Browser: email login then list (one signature, none for the next listing within 55 minutes); wallet login then list (no proof signature); delete `ed_wallet_proof` then list (asked once); History loads; sign out other sessions keeps this browser logged in.

### Phase 5: remove the handoff and every leftover (doc steps 6 and 7, §6, §7)

1. Delete `src/core/redux/apicall.ts`; remove `authApi` from `store.ts` (6, 11, 18) and `AuthContext.tsx` (13, 105).
2. Header: delete `handlePostRedirect` (35 to 55), `usePostRedirectMutation` (12, 26), `jwtDecode` (13); the main site link stays a plain link.
3. `src/hooks/my-domains/useMainSiteRedirect.ts`: keep only `window.open` (43, 49 to 63); stage URL becomes `https://stage.endlessdomains.io` (line 8).
4. **Keep** `pages/redirect/index.tsx` and `src/types/ReturnSessionDto .ts` (user, 23 Dec: don't delete for now). Q7 (23 Dec): strip only its token lines (the `Cookie_Key` reads and `jwtDecode`) so it compiles; the page itself stays.
5. Hooks: `useWatchlist.ts` 71 and 99, `useWatchlistCount.ts` 43, `useTrailsPendingCheckouts.ts` 40 use `looksLoggedIn()`; `useTrailsTracker.ts` uses `getSession()?.userId` and resets `listedTokenRef` to null when nobody is logged in.
6. Delete `ACCESS_TOKEN` and `REFRESH_TOKEN` from `src/core/enum/cookie.enum.ts`: tsc must now be clean, which proves nothing reads a token. Also remove `LOGOUT_COOKIES` and the redirect endpoints from `api-endpoint.enum.ts` if nothing uses them.
7. **Keep** the unused files (user, 23 Dec): `src/component/domain-item/page.tsx`, `src/component/modals/BuyNowModal.tsx`, `src/component/modals/UserDropdownModal.tsx`, `src/core/redux/watchlist.ts`, `src/_archive`. `src/_archive` is excluded from tsc, so it can stay untouched. The other four are still type checked, so per Q7 (23 Dec) strip only their token lines (`Cookie_Key.ACCESS_TOKEN` / `REFRESH_TOKEN` reads and deletes, `jwtDecode` in `redux/watchlist.ts`); nothing else in them changes.
8. Remove the C3 interim comment in `src/core/services/cookies.service.ts` (3 to 13); remove `jwt-decode` from `package.json` when nothing imports it.
9. The search: `git grep -nE "ACCESS_TOKEN|REFRESH_TOKEN|access_token|refresh_token|Bearer|jwtDecode|jwt-decode" -- src pages middleware.js package.json` finds only `session-cookies.ts` (`OLD_ACCESS`, `OLD_REFRESH`) and the one old token `Bearer` in `session.service.ts`.

Checks: tsc, lint, `npm test`, the search above, CLAUDE.md §8 layering greps.

### Phase 6: stage QA with both sites

Both sites deployed on stage together (the marketplace from this branch, webui with its matching change), `SESSION_MARKER_COOKIE` set. Run the doc's §8 list in full and log every row: security (no token in `document.cookie`, HttpOnly/Secure/Lax on the API cookies, no Bearer in the Network tab, no header or cookies to other sites), login and logout, session (quiet refresh after 15 minutes, one refresh for many calls, two tabs, idle 30 minutes, two devices, network off, old version then new deploy, blocked user), this site (both ways between sites, Renew and Transfer links, listing and proof, History, cancel, bulk, edit price, buy with a cheap domain, Trails after reload and re login, watchlist, notifications, photo upload, change password, sign out others, public `/u/…` and details signed out, deep links), browsers (Chrome, Safari, Firefox, a phone, one wallet app browser). Also re run the CSP Report Only console: nothing new should show.

### Phase 7: production

1. Backend first release in production; production CORS confirmed (same check as stage, §0 note).
2. `SESSION_MARKER_COOKIE=ed_logged_in` in production env.
3. Deploy both sites together; watch login, refresh and logout errors.
4. Way back: deploy the previous version of both sites; the backend still accepts the old login; users already on the new cookies log in once more.

### Phase 8: final cleanup (later, before the backend's final release)

Remove `OLD_ACCESS`, `OLD_REFRESH` and the old token fallback from `session-cookies.ts` and `session.service.ts`, after the backend says when its final release (which removes the old login and the redirect API) goes out. Update the audit page (C3 fixed, R18 checked), the progress page, CLAUDE.md if a rule changed, and memory.

---

## 3. Where this plan differs from the doc

1. ~~Failed refresh guard~~: not needed. The backend confirmed on 23 Dec that a failed refresh deletes the marker, so `looksLoggedIn()` turns false on its own. Kept here so the number doesn't shift.
2. ~~AuthContext first state~~: not needed (found in phase 3, 23 Dec). AuthContext already starts from the server's `initialAuthenticated` and reads the cookie only in an effect after load, so it just switched that effect to `looksLoggedIn()`, as the doc says.
5. **useTrailsTracker also listens to session changes** (phase 5): for a user already logged in, the startup check doesn't change `authenticated`, so without it the purchase list would wait for the next page change.
6. **jwt-decode stays in package.json** until the user runs `npm uninstall jwt-decode` on the branch: running it from the scratchpad worktree would change the shared node_modules.
3. **Tests for the new layer** (phase 1). The doc tested against a pretend API but ships no test files.
4. **The token enum is deleted last** (phase 5), not first. Deleting it first leaves the branch failing tsc between sessions; deleting it last still proves nothing reads a token.

---

## 4. Questions for the user

| # | Question | Recommendation | Answer |
|---|---|---|---|
| Q1 | Branch from uat, in a scratchpad worktree? | Yes | `session-cookies-fix` (23 Dec) |
| Q2 | Who makes the matching change on the main website (webui)? | The webui owner | The other frontend dev handles webui (23 Dec) |
| Q3 | Can you run the backend locally for browser checks in phases 2 to 5? | Yes if possible | No (23 Dec): phases 1 to 5 rely on tsc, lint, tests and the token search; signed in checks only on stage in phase 6 (§0 rule 7) |
| Q4 | Delete the dead files and the `/redirect` page? | Yes | No, keep them for now (23 Dec); see Q7 |
| Q5 | The "Your session will expire soon" popup: drop it or keep it? | Drop (it needs the token's expiry, which the page can no longer read, and refresh becomes automatic); the separate 30 minute idle popup stays | Drop it (23 Dec). The idle popup and 30 minute idle logout stay |
| Q6 | The logout error text "Could not log out. Please try again." comes from the backend dev's doc (AuthContext code in step 4 and `logoutInsideLock` in §10). Keep it or change it? | Keep, approve on the wording page | Keep the text (23 Dec) |
| Q7 | The kept files (four unused files and the `/redirect` page) read the token enum names. When phase 5 deletes those names, tsc fails in them. Strip just their token lines, or keep the enum names for now? | Strip just the token lines (the four are never loaded, so nothing can break; the redirect page can't hand over a token any more anyway) | Strip only the token lines (23 Dec) |
| Backend | Does a failed refresh delete the marker? | Asked 23 Dec | Yes, the API deletes it (23 Dec) |
| Backend | Exact stage marker name | Ask with the above | |

---

## 5. Phase prompts

Paste one per session.

**Phase 0:** "Read dev-docs/code-review/session-cookies-plan.md and session-cookies-explained.html. Create session-cookies-fix from origin/uat in a scratchpad worktree. Make the wording page dev-docs/code-review/wording/session-cookies-wording.html and session-cookies-notes-for-others.md (plan §2 phase 0), start session-cookies-progress.html, and record the marker name and the backend's failed refresh answer (yes, it deletes the marker, 23 Dec). Don't change code."

**Phase 1:** "Read the plan §2 phase 1 and the doc §10 (C:\Users\ACER\Downloads\SESSION_COOKIE_MARKETPLACE_CHANGES.docx). On session-cookies-fix add session-cookies.ts, session.service.ts, api-client.ts, src/lib/wallet-proof.ts and the two next.config env values, plus the vitest tests in the plan. Nothing imports them yet. tsc, lint, npm test. Log it. Don't commit."

**Phase 2:** "Read the plan §2 phase 2. Switch api.service.ts, error.service.ts, the RTK base query (public seller calls stay without the header), callBackend and the profile request helper to apiFetch / apiClient. Check every postApi caller. tsc, lint, npm test. Log it. Don't commit."

**Phase 3:** "Read the plan §2 phase 3 and §3. Change the three login forms, _app, middleware, register, AppContent (keep markSessionChecked), AuthContext (logout waits for the API, approved toast, first state from initialAuthenticated), header logout and AutoLogoutHandler (quiet refresh, idle logout). No failed refresh guard (the backend deletes the marker). List the browser checks for the user. Log it. Don't commit."

**Phase 4:** "Read the plan §2 phase 4. Move wallet proof to src/lib/wallet-proof.ts, change proveWallet, callBackend, the two History hooks and signOutOtherSessions. npm test. List the browser checks. Log it. Don't commit."

**Phase 5:** "Read the plan §2 phase 5. Remove the main site handoff, switch the watchlist and Trails hooks, delete the token enum names (tsc must be clean), the dead files the user approved and jwt-decode. Run the token search and the CLAUDE.md §8 greps. Log it. Don't commit."

**Phase 6:** "Read the plan §2 phase 6. Turn the doc's §8 test list into a checklist in the progress page, collect the user's results from stage, and fix what fails."

**Phase 7 and 8:** "Read the plan §2 phases 7 and 8. Prepare the production release notes, then after the backend's final release date is known, remove OLD_ACCESS and OLD_REFRESH and update the audit page, progress page, CLAUDE.md and memory."
