# Upgrade plan: wagmi 3 + AppKit 2, and Next 16

Written 29 Dec 2026, after the team lead's reply to the R15 status update. Follows R15 (`r15-plan.md`, `r15-progress.html`). Nothing is installed or changed yet; every number below comes from lockfile simulations in a scratch folder, not from the real project.

## 1. What was asked

The team lead asked for three of the four R15 leftovers:

1. **wagmi 3 and AppKit 2 together**, on one branch, because they depend on each other.
2. **Next 16 on its own branch**, so a break points at one upgrade.
3. Checks before starting: does the Trails adapter need to move up for wagmi 3; does the AppKit 2 adapter support wagmi 3; do we still end up with one wagmi core; what happens to our webpack config and the middleware file under Next 16.

Not asked (stay as they are): ethers 6, contacting Trails.

## 2. What was checked (29 Dec)

Sources: the official wagmi v2 to v3 guide (wagmi.sh, React and core), Reown's wagmi 3 migration page and AppKit changelog (2.0.0, 16 Nov 2026), the official Next.js 16 upgrade guide (updated 15 Dec 2026), the npm registry, our code, and two lockfile simulations.

### 2.1 Answers to the four checks

| Check | Answer | Evidence |
|---|---|---|
| Does Trails need to move up for wagmi 3? | **No.** `@0xtrails/adapter-wagmi` 0.20.0 (ours) already accepts `wagmi ^2.19.0 \|\| ^3.2.0`, the same range as 0.21.0. Trails stays on 0.20. | `npm view` peer ranges |
| ...but | The Trails adapter **holds wagmi 2 in the tree** as its peer. npm can only swap wagmi if the adapter is removed and added back in the same install (still 0.20.0). | Simulation, see 2.3 |
| Does the AppKit 2 adapter support wagmi 3? | **Yes, it requires it**: `wagmi >=3.0.0`, `@wagmi/core >=3.0.0`, `@wagmi/connectors >=8.0.0`, `viem >=2.55.13` (we have 2.57.16). AppKit 2's only major change is "Add wagmi v3 support"; Reown says `WagmiAdapter` and `createAppKit` setup stays the same. | `npm view`, Reown changelog and migration page |
| One wagmi core? | **Yes.** Simulation gives exactly one `@wagmi/core` 3.6.10, one `@wagmi/connectors` 8.2.5, one `wagmi` 3.7.12, shared by wagmi and AppKit's adapter. Our phase 4 pins (core 2.22.1, connectors 6.2.0) move to 3.6.10 and 8.2.5. | Simulation |
| Next 16 webpack config | **We have no custom webpack function** in `next.config.ts`, so there is nothing to port. But Next 16 builds with **Turbopack by default**; all our builds so far were webpack. `next build --webpack` keeps webpack. A build fails under Turbopack only when a webpack config is present (ours has none; next-sitemap runs as `postbuild`, not as a plugin). | Next 16 guide, `next.config.ts` |
| Next 16 middleware | `middleware.js` becomes `proxy.js` with `export function proxy(request)`. Proxy always runs on Node, never edge. Ours only reads a cookie and redirects `/profile` to `/login`, so Node is fine. The old name still works but is deprecated. **The unmerged `session-cookies-fix` branch also changes `middleware.js` (52f32ad)**, so the two collide. | Next 16 guide, git |

### 2.2 Other breaking changes that touch us

**wagmi 3** (13 call sites in 10 files; `src/_archive` is excluded from tsc and the build and is left alone):

| Change | Our places |
|---|---|
| `useAccount` renamed to `useConnection` (same fields: `address`, `chainId`, `chain`, `isConnected`, `status`). The guide doesn't say the old name stays; treat it as removed. | `pages/index.tsx`, `src/design-system/layouts/header/index.tsx`, `useBuyFlowActions.ts`, `useHistoryActivities.ts`, `useClaimControl.ts`, `useClaimControlBatch.ts`, `useListingFlowActions.ts`, `useNftApprovals.ts`, `useLinkWallet.ts`, `src/component/wallet-connect`, `src/component/wallet-signup` |
| Mutation hooks return one object: `switchChainAsync` becomes `switchChain.mutateAsync`, `signMessageAsync` becomes `signMessage.mutateAsync`, `signMessage` becomes `.mutate`, `disconnect` becomes `.mutate` | `useSwitchChain` in `useBuyFlowActions`, `useClaimControl` (3 calls), `useListingFlowActions`, `useNftApprovals`; `useSignMessage` in `useLinkWallet`, `wallet-connect`, `wallet-signup`; `useDisconnect` in `wallet-connect`, `wallet-signup` |
| Wallet libraries are optional peers the app installs itself | AppKit 2's adapter loads `@wagmi/connectors/safe`, `/coinbaseWallet` and `/baseAccount` on demand (its WalletConnect connector is its own). The simulation installs Safe and Coinbase but **not `@base-org/account`**, so we add `@base-org/account@^2.5.1`. Same kind of break as the R15 phase 2 build failure. |
| TypeScript 5.9.3 or newer | We have 5.9.3 |

`src/component` is no longer used for new code; these are in-place edits of existing lines only.

**AppKit 2**: no code change expected (same `createAppKit`, `WagmiAdapter`, `SolanaAdapter`, networks import). All three packages move to 2.0.0 together. One behaviour note: the Phantom Solana sign in message format changed, which matters only if something checks AppKit's default sign in text (our link wallet signs our own nonce message, so it shouldn't).

**Next 16:**

| Change | Effect on us |
|---|---|
| `next lint` removed, `next build` no longer lints, `eslint` key in next.config removed | Delete `eslint: { ignoreDuringBuilds: false }`. Add `"lint": "eslint ."` and run it before builds, since the build stops catching lint errors. |
| `eslint-config-next` 16 is flat config; React Hooks rules v5 to v7 | Our `eslint.config.mjs` loads `next/core-web-vitals` through `FlatCompat`; switch to the flat exports. v7 makes rules like `set-state-in-effect` errors, so existing code may fail lint without changes. Count first, then decide (Q5). |
| Node 20.9 or newer | Servers run Node **20.18.0** (user, 29 Dec): passes. Local Node is 22.18. See 2.4. |
| React | Next 16.5.3 accepts `react ^18.2.0 \|\| ^19`, so React 18.3.1 stays. |
| Images: `minimumCacheTTL` 60 s to 4 h, `qualities` default `[75]`, 16 dropped from `imageSizes`, `maximumRedirects` 3 | We pass no `quality` prop and no query strings on local images. The 4 h cache is fine for our static assets. No change planned. |
| Smooth scroll no longer forced off during navigation | We don't set `scroll-behavior: smooth` anywhere. No change. |
| AMP, runtime config, some `devIndicators` options removed | We use none. |
| Dev and build write to separate folders (`.next/dev`); a lock stops two builds at once | Nothing to change. |

### 2.3 Simulations (scratch copies of package.json and package-lock.json only)

| Set | How npm got there | Packages | Audit all | Shipped | Critical |
|---|---|---|---|---|---|
| Today (R15 done) | | 1,227 | 82 | 76 | 0 |
| wagmi 3 + AppKit 2 | npm 10 and npm 11 both refused a direct swap (they compare against the old core in the lockfile). Worked as: `npm uninstall` of the 7 wallet packages, then **npm 11** `install --save-exact` of all 7 at their new versions | 1,320 | **71** | **65** | 0 |
| Next 16 | Plain npm 10: `next@^16.5.3`, then `-D eslint-config-next@^16.5.3` | 1,277 | **79** | **73** | 0 |
| Both | Not simulated together; roughly 68 / 62 expected | | | | |

**Honest expectation.** These upgrades are mostly about staying on supported versions; the audit drop is modest (82 to about 68). AppKit 2 is still flagged "high", because its own subpackages pull in flagged `ws`, `uuid` and `lodash`, and Trails' wallet package still bundles AppKit 1.8.19 and its own WalletConnect. R15's note that wagmi 3 "would clear most remaining wallet findings" was too optimistic; this simulation replaces it.

### 2.4 Node 20.18.0 on the servers (checked 29 Dec)

| Package | Needs | On 20.18.0 |
|---|---|---|
| Next 16.5.3 | 20.9.0 or newer | OK |
| wagmi 3, @wagmi/core 3, connectors 8, AppKit 2, @base-org/account | no Node requirement stated | OK |
| npm 11 (used once in W1, locally) | 20.17 or newer | OK |
| vitest 4.1.12 | 20 or newer | OK |
| vite 7.3.8 (tests only, dev package) | 20.19 or newer | Not on 20.18; fine locally on 22.18 |
| eslint-visitor-keys 5 (comes with eslint-config-next 16, dev) | 20.19 or newer | Not on 20.18; matters only if lint runs on a 20.18 machine |

Already in the lockfile, **on uat today as well** (so not caused by R15 and evidently harmless in production; npm only warns about these): Solana wallet standard packages (need 22, via AppKit's Solana adapter and Trails' Mesh SDK), `commander` 15 (needs 22.12, via AppKit's Solana adapter), `chokidar` 5 and `readdirp` 5 (need 20.19, via WalletConnect storage), vite. The wagmi 3 simulation only moves `commander` 15.0.0 to 15.1.0 (same requirement); the Next 16 simulation adds only `eslint-visitor-keys` (dev). Neither upgrade adds a new server side Node problem.

**Rule from this:** builds on the servers are fine on 20.18.0; tests and lint run on a developer machine with Node 22. If a CI step ever runs `vitest` or `eslint` on 20.18.0, it needs Node 20.19 or newer first.

## 3. Questions (all answered 29 Dec)

| # | Question | Recommendation |
|---|---|---|
| Q1 | ~~Branch base~~ | **Answered 29 Dec: both branches start from `fix/r15-dependencies`** (pushed, at 1fc1e08). |
| Q2 | ~~Order~~ | **Answered 29 Dec: wagmi 3 + AppKit 2 first**, then Next 16. |
| Q3 | ~~Next 16 vs `session-cookies-fix` (both change `middleware.js`)~~ | **Answered 29 Dec: the session cookies PR is already open.** Next 16 comes second, so by N1 check whether it has merged. If merged: bring its `middleware.js` into `fix/next16` (merge uat or rebase) and rename to `proxy.js`. If not merged yet: keep the deprecated `middleware.js` name in N1 (it still works on Next 16) and rename in a small follow up after both land, so the two PRs never edit the same file at once. |
| Q4 | ~~Turbopack or webpack~~ | **Answered 29 Dec: webpack first** (`next build --webpack`); Turbopack as its own phase N3. |
| Q5 | ~~New React Hooks v7 lint findings~~ | **Answered 29 Dec: set only the new rules to "warn"** with a comment, like S11; cleanup later. |
| Q6 | ~~Node on stage and prod~~ | **Answered 29 Dec: 20.18.0.** Meets Next 16's 20.9.0. See 2.4. |
| Q7 | ~~npm 11 for the wagmi step~~ | **Answered 29 Dec: yes**, `npx -y npm@11` for W1 step 2 only. |

## 4. Rules (same as R15)

1. Claude installs only after the user stops the dev server; the user builds and checks on port 3002. Claude never runs `next build`, `next start` or `next dev`.
2. One commit per phase, with `package.json`, `package-lock.json` and the code it needs together. Only when the user says. No co-author line.
3. No blanket `npm audit fix`. Simulate in the scratch folder before touching the real lockfile.
4. Progress page per branch with numbers before and after, Built / Decisions / Checks / In plain words / testing table per phase.

## 5. Track W: wagmi 3 + AppKit 2 (branch `fix/wagmi3-appkit2`)

### W0. Branch and baseline
Branch from `fix/r15-dependencies` (Q1). Record `npm audit` (all and shipped) and `npm ls wagmi @wagmi/core @wagmi/connectors @reown/appkit`. Create `wagmi3-appkit2-progress.html`.

> **Prompt W0:** Create branch `fix/wagmi3-appkit2` from `fix/r15-dependencies`, leave upstream unset. Record the audit (all and `--omit=dev`) and the wallet package copies. Create `dev-docs/code-review/wagmi3-appkit2-progress.html` in the R15 progress page style with the numbers table, phase status and phase log. No installs.

### W1. Install and code changes (one commit)
Dev server stopped. Then:
1. `npm uninstall wagmi @wagmi/core @wagmi/connectors @reown/appkit @reown/appkit-adapter-wagmi @reown/appkit-adapter-solana @0xtrails/adapter-wagmi`
2. `npx -y npm@11 install --save-exact wagmi@3.7.12 @wagmi/core@3.6.10 @wagmi/connectors@8.2.5 @reown/appkit@2.0.0 @reown/appkit-adapter-wagmi@2.0.0 @reown/appkit-adapter-solana@2.0.0 @0xtrails/adapter-wagmi@0.20.0 @base-org/account@^2.5.1`
3. Check that every on-demand import of `@wagmi/connectors` and AppKit's adapter resolves (Safe, Coinbase, Base Account, and WalletConnect if anything loads the connectors index). Add only what's missing, and record it.
4. Code: `useAccount` to `useConnection` everywhere in 2.2; mutation hooks to `.mutate` / `.mutateAsync` (including `useCallback` dependency arrays); no change to `src/config/wagmi.ts`, `src/config/appKit.ts` or `pages/_app.tsx` unless tsc says so.
5. Checks: `npm ls` (one core, one connectors, one wagmi; nothing missing), `npx tsc --noEmit`, `npx vitest run` (594), `npx eslint src pages middleware.js next.config.ts` (baseline 0 errors, 169 warnings), audit (expect about 71 / 65).

> **Prompt W1:** Dev server is stopped. On `fix/wagmi3-appkit2`, run W1 steps 1 and 2 exactly as in the plan, then step 3 (list any connector import that doesn't resolve and install only those). Make the code changes in plan §2.2 (useConnection; mutateAsync / mutate; update dependency arrays), nothing else. Run npm ls, tsc, vitest, eslint and audit; write the phase log. Don't commit; I'll build first.

### W2. Local wallet checks (user)
MetaMask connect and disconnect; WalletConnect by QR; Coinbase Wallet if available; Phantom on Profile (link wallet, Solana); login with wallet (sign message); switch across Ethereum, Arbitrum, Polygon, BNB, Base; list and delist one name; approvals; History; header address. Then commit W1.

### W2b. Wallet reconnect only in the browser: `ssr: true` (own commit, after W2)
Added 29 Dec, after the user saw `Error: Telemetry is not supported in non-browser environments` (unhandledRejection) in the dev server terminal once W1 was in.

**Why it shows now.** `src/config/wagmi.ts` doesn't set `ssr`, so wagmi's `Hydrate` runs reconnect during render, on the server too (`wagmi/dist/esm/hydrate.js`, "Hydrate for non-SSR"); that was already so on wagmi 2. What changed in wagmi core 3 is reconnect itself: a wallet check that throws now counts as "not connected" and the loop carries on (`isAuthorized().catch(() => false)`), and the "already reconnecting" guard is per config and always reset (`finally`), where 2.22.1 used one global flag that stayed on after a failure. So on the server, reconnect now reaches the Base wallet connector; asking it creates the Base Account SDK, which starts Coinbase telemetry (`loadTelemetryScript`), and that rejects without a browser and nobody catches it. The Base connector, the SDK's telemetry code (2.4.0 and 2.6.0) and AppKit's way of adding Base are unchanged, so this is the only difference in the path. Certain from the code; very likely the cause, not proven by running both versions side by side. Harmless: Next catches it, pages render, the browser is unaffected; only log noise.

**Change.** `new WagmiAdapter({ networks: EVM_NETWORKS, projectId: projectId(), ssr: true })`, as in Reown's own Next.js setup. Reconnect then runs only in the browser after the first render, so no wallet code runs on the server. No cookie storage or `initialState` (Pages Router; Reown says cookies are optional and wagmi falls back to localStorage).

**Trade off to test.** On first load the wallet can read as disconnected for a moment before reconnecting. Check every screen that reads the wallet straight away: header address, Profile link wallet (`useLinkWallet`), listing flow and approvals (`useListingFlowActions`, `useNftApprovals`), buy flow (`useBuyFlowActions`), take control (`useClaimControl`), History (`useHistoryActivities`), login and signup with wallet. Each should wait for the connection rather than act on the first "disconnected".

**Checks.** tsc, vitest, source lint; the user's build; dev server terminal shows no telemetry rejection on page loads; the W2 wallet checks again with a page refresh while connected.

> **Prompt W2b:** On `fix/wagmi3-appkit2`, after W2 passed and W1 is committed: add `ssr: true` to the `WagmiAdapter` in `src/config/wagmi.ts`, with a short comment on why (plan W2b). Change nothing else. Run tsc, vitest and source lint, log the phase. Don't commit; I'll build and recheck the wallet flows with a page refresh while connected.

**Rollback.** One line, one commit.

### W3. PR into uat, then stage checks
Corrected 29 Dec (user): stage deploys from uat, so there is no stage test before the merge. Order: push (done 29 Dec) → PR `fix/wagmi3-appkit2` into uat (it already contains all of R15, so no separate R15 PR) → review and merge → uat deploys to stage → test on stage: USDT buy, Trails buy (Base, Arbitrum, BNB, Ethereum), take control (ENS v1 and SPACE ID) after a page refresh, Profile link wallet, login, wallet connect after a refresh (W2b). If something breaks: small follow up PR, or revert the merge. Unless DevOps can deploy a single branch to stage without merging (ask them).

**Rollback:** one commit; `git revert`, then `npm ci`.

## 6. Track N: Next 16 (branch `fix/next16`)

### N0. Branch and baseline
Branch from `fix/r15-dependencies` (Q1), never on top of `fix/wagmi3-appkit2`, so a break points at one upgrade. Progress page `next16-progress.html`.

> **Prompt N0:** Create branch `fix/next16` from `fix/r15-dependencies`. Check whether the session cookies PR has merged into uat and apply Q3. (Done 29 Dec: branch created without checkout because the dev server was running; session cookies not merged. N1 starts with `git checkout fix/next16` and `npm ci`.) Record the audit and `next`, `eslint-config-next`, `eslint` versions. Create `dev-docs/code-review/next16-progress.html` in the R15 style. No installs.

### N1. Install, config, middleware, lint (one commit)
Dev server stopped. Then:
0. `git checkout fix/next16`, then `npm ci` (the working copy holds the wagmi 3 install); re-run tsc, vitest and source lint as the measured baseline.
1. `npm install next@16.5.3` and `npm install -D eslint-config-next@16.5.3`.
2. `next.config.ts`: delete the `eslint` key. `package.json`: `"build": "next build --webpack"` (Q4), add a `lint` script that covers only source (`eslint src pages proxy.js next.config.ts`, or add `.next`, `dev-docs`, `public`, `next-env.d.ts` to the ignores in `eslint.config.mjs`). A plain `eslint .` fails today on build output: 250 errors, none in source (found in W0, 29 Dec).
3. `middleware.js` to `proxy.js`, function `middleware` to `proxy`, same body, only if the session cookies PR has merged (Q3); otherwise leave the file as it is.
4. `eslint.config.mjs`: replace the `FlatCompat` `next/core-web-vitals` / `next/typescript` lines with `eslint-config-next` 16's flat exports; keep our `ignores` and two rule overrides.
5. Run `npx eslint .`, count new React Hooks v7 errors, apply Q5.
6. Checks: tsc, vitest, eslint, audit (expect about 79 / 73).

> **Prompt N1:** Dev server is stopped. On `fix/next16`, do N1 steps 1 to 6 exactly as in the plan. Use the official codemod only to compare (`npx @next/codemod@canary upgrade latest` in a scratch copy, never in the project). Report lint counts before applying Q5. Don't commit; I'll build first.

N1 done 29 Dec: also `"dev": "next dev --webpack -p 3002"` (Next 16 uses Turbopack for dev too); lint config ignores build output so `"lint": "eslint ."` works; 84 React Hooks v7 findings in five rules set to warn (Q5).

### N2. User checks
`npm run build` (webpack), then the dev server: every main page (home, marketplace, my domains, watchlist, history, portfolio, public portfolio, profile, promotions, notifications, login, 404); logged out `/profile` redirects to `/login`; response headers still include CSP report only, HSTS, COOP, X-Frame-Options; images load; `next-sitemap` postbuild writes the sitemap; dark mode toggle. Then commit N1.

### N3. Turbopack trial (optional, own commit)
Drop `--webpack`, build and run the same checks. Keep only if everything passes; otherwise stay on webpack and note why.

### N4. Refresh on uat, PR, then stage checks
Corrected 29 Dec: one PR at a time, so a stage break points at one upgrade. Only after W3 has merged and passed on stage: bring `fix/next16` up to date with uat (merge or rebase; resolve `package.json` / `package-lock.json` by keeping uat's wagmi 3 lines and adding Next 16's, then `npm install` to regenerate the lockfile), run tsc, tests, lint and the user's build again, then push and open the PR into uat. After it merges and deploys: the N2 checks on stage (every main page, styles light and dark, logged out `/profile` redirect, response headers) plus a USDT buy and a login. Servers are on Node 20.18.0, which Next 16 accepts. Before opening the PR, do the open local checks from N3 (dev server styles, `/profile` redirect, wallet connect).

**Rollback:** `git revert` of the N1 (and N3) commit, then `npm ci`.

## 7. Risks

| Risk | Guard |
|---|---|
| `ssr: true` changes first render timing (wallet briefly disconnected) | W2b is its own commit after W2; recheck wallet screens with a refresh while connected |
| A wallet library is missing at build time (R15 phase 2 repeat) | W1 step 3 resolves every on-demand import before the build |
| Old wagmi hook names left somewhere | tsc fails on them (`src/_archive` is excluded and unused) |
| Two wagmi cores again | `npm ls` in W1; exact pins on core and connectors |
| npm resolution trouble | Exact two-step command from the simulation; npm 11 for that one step only |
| Next 16 build passes but lint was never run | New `lint` script; run it before each build |
| `middleware.js` conflict with session cookies | Q3 order |
| Stage server Node too old | Answered: 20.18.0 meets 20.9.0. Lint and tests need 20.19+ (2.4), so run them locally or on Node 22 |
| AppKit 2 is only 6 weeks old | Full wallet checks on dev and stage; rollback is one commit |
