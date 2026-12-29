# R15 (no dependency audit): implementation plan

Started 24 Dec 2026. Source: audit item R15 in `marketplace-audit-14dec.html` ("No dependency audit of ethers, wagmi and AppKit"). First check and the Next.js / sharp fix: phase 1 of `audit-fixes-plan.md` (21 Dec, `nextjs-upgrade`, merged into uat as PR #252). Plain explanation of everything below: `r15-dependency-audit-explained.html`.

Checked on 24 Dec against today's lockfile (uat plus `session-cookies-fix`, same packages, 2,255 packages):

| | Critical | High | Moderate | Low | Total |
|---|---|---|---|---|---|
| All packages | 13 | 85 | 54 | 20 | 172 |
| Shipped only (`--omit=dev`) | 10 | 83 | 52 | 20 | 165 |

Facts checked for this plan (24 Dec):
1. Five direct packages are loaded by no file in `src`, `pages`, `middleware.js` or any root config (`next.config.ts`, `next-sitemap.config.js`, `ecosystem.config.js`, `eslint.config.mjs`, `postcss.config.mjs`, `tailwind.config.ts`, `vitest.config.ts`): `web3` 1.10.4, `@walletconnect/web3-provider` 1.8.0, `@web3modal/wagmi` 4.x, `next-pwa` 5.6.0 (`next.config.ts` never wraps the config with it), `verbose` 0.2.3. `public/` has only `site.webmanifest` and its two icons, no service worker or workbox files, so nothing from `next-pwa` is being served. They alone bring in the critical `tar`, `proxy-addr`, `request` and `xmlhttprequest`, and part of `engine.io-client`, `elliptic` and `form-data`.
2. No code signs with a raw private key (`new Wallet(`, `privateKey`, `fromMnemonic`: no matches), so the critical `elliptic` advisory is low real risk for us.
3. Installed: `vitest` 3.2.4, `vite` 7.3.7, `eslint` 9.39.1, `env-cmd` 10.1.0, `axios` 1.18.0, `ethers` 5.7.2 (pinned exactly), `wagmi` 2.19.5, `viem` 2.57.16, AppKit and both adapters 1.8.14, `0xtrails` and `@0xtrails/adapter-wagmi` 0.20.0 (pinned). A top level `@wagmi/core` **3.0.0** is installed next to wagmi 2.19.5: phase 4 checks where it comes from first.
4. Latest on npm (24 Dec): `vitest` 3.2.7 (3.x), `axios` 1.23.0, `ethers` 5.8.0 (5.x), AppKit 1.8.24 (1.x; 2.0.0 is a new major), `wagmi` 2.19.5 (2.x, already latest), `viem` 2.58.15, `0xtrails` 0.22.0, `@0xtrails/adapter-wagmi` 0.21.0, `env-cmd` 11.0.0 (major), `cookies-next` 6.2.0 (major).
5. Trails 0.20.0 peer needs: `0xtrails` wants `viem ^2.56.7`, `@tanstack/react-query ^5.101.0`; the adapter wants `viem ^2.45.0`, `wagmi ^2.19.0 || ^3.2.0`, `@tanstack/react-query ^5.90.20`.
6. No `bitbucket-pipelines.yml`, `.nvmrc`, `Dockerfile` or `engines` field in the repo: an automatic audit step in a pipeline needs DevOps.

---

## 0. Ground rules

1. **Branch:** `fix/r15-dependencies` from the latest `origin/uat` (Q1), in the user's **main working copy**, not a scratchpad worktree: installing or removing packages rewrites `node_modules`, which a worktree shares through a link.
2. **Never a blanket `npm audit fix`.** One change at a time, so any problem points at one package. That's what broke on 21 Dec.
3. **Who runs installs (Q2):** Claude runs `npm uninstall` / `npm install <pkg>@<version>` in the main copy only after the user has stopped the dev server, and says when it can be started again.
4. **No `next build`, `next start` or `next dev` by Claude.** Claude runs `npx tsc --noEmit`, `npx vitest run`, `npx eslint` on changed files and `npm audit`. Every phase ends with the user's build and click through.
5. **One commit per phase** (both `package.json` and `package-lock.json` together), only when the user says. No Claude co-author line. Never commit CLAUDE.md or dev-docs.
6. **Testing log per phase** in `dev-docs/code-review/r15-progress.html`, as detailed as the other progress pages (Built, Decisions, Checks, In plain words, testing table with automated vs manual, who, environment, result, gaps), with the audit numbers before and after every phase.
7. **Scope:** stay on Next 15.5.x, wagmi 2.x and AppKit 1.x. Next 16 (React 19), wagmi 3 and AppKit 2 are separate projects. `cookies-next` 6 (low only) waits.
8. `session-cookies-fix` also changes `package.json` (the `jwt-decode` removal). Whichever branch merges second takes both changes; resolve the lockfile with `npm install`, never by hand.

---

## 1. What goes where

| Group | What | Who | Phase |
|---|---|---|---|
| Baseline | Branch, audit numbers saved, progress page | Claude | 0 |
| Unused packages | Remove `web3`, `@walletconnect/web3-provider`, `@web3modal/wagmi`, `next-pwa`, `verbose` | Claude installs, user builds | 1 |
| Test tools | `vitest` (and `vite`, `tinypool` inside it) | Claude | 2 |
| Safe single bumps | Our own `axios`, `ethers` 5.8.0, build tools if a compatible fix exists | Claude installs, user builds | 3 |
| Wallet stack | AppKit + adapters, `viem`, the stray `@wagmi/core` 3.0.0, Trails 0.22 / adapter 0.21 | Claude investigates and installs, user tests locally and on stage | 4a, 4b, 4c |
| Routine | Monthly audit, an `audit:prod` script, a pipeline step note | Claude (script, log), DevOps (pipeline) | 5 |
| Waits on vendors | `@0xtrails/adapter-wagmi` (no fix), Trails' own `axios` / `viem` copies | Trails | Re-checked in 5 |
| Out of scope | Next 16, wagmi 3, AppKit 2, `cookies-next` 6, `env-cmd` 11 | Separate projects | Notes only |
| Wrap up | Audit page R15 row, explainer, memory, dev-docs sync | Claude | 6 |

---

## 2. Phases

### Phase 0: branch, baseline, progress page

1. Create `fix/r15-dependencies` from `origin/uat` in the main copy (it must be clean; the user commits or switches first).
2. Save the baseline: `npm audit --json` and `npm audit --omit=dev --json` summaries (counts by level, fix paths, flagged direct packages) into the progress page. Not the raw JSON, it's huge.
3. Re-run the "unused" search for the five packages, including `public/` and every root config, and record the result.
4. Start `dev-docs/code-review/r15-progress.html` (phases 0 to 6, numbers table at the top that every phase updates).

**Done when:** branch exists, baseline recorded, Q1 to Q7 answered.

### Phase 1: remove the five unused packages

1. User stops the dev server.
2. `npm uninstall web3 @walletconnect/web3-provider @web3modal/wagmi next-pwa verbose`.
3. Check nothing broke: `npx tsc --noEmit`, `npx vitest run`, `npx eslint` on `next.config.ts`; search the code once more for the five names.
4. `npm audit` again and record the new numbers. Expected: `tar`, `proxy-addr`, `request`, `xmlhttprequest` gone; `engine.io-client`, `elliptic`, `form-data` reduced; about 35 more findings gone. Record the exact numbers, not the estimate.
5. List the user's checks.

Checks for the user: `npm run build` (also runs `next-sitemap`), then on the dev server: homepage, a listing details page, connect MetaMask and Phantom (AppKit window opens, connects, disconnects), buy drawer opens with USDT and Trails, list one name, My Domains, Watchlist, History, Profile wallets tab, light and dark. On a phone: "Add to home screen" still uses `site.webmanifest` (unchanged; `next-pwa` never ran).

### Phase 2: test tools

1. `npm audit` detail for `vitest`, `vite`, `@vitest/mocker`, `tinypool`: which version clears each finding.
2. If a 3.x `vitest` (3.2.7 is the newest 3.x) clears them: `npm install -D vitest@3.2.7`. If only `vitest` 4 clears them, stop and ask (Q8): it's a major bump of a dev tool, low risk but needs the user's yes.
3. `npx vitest run` (all tests), `npx tsc --noEmit`. Record the audit numbers.

Checks for the user: none on the site (dev only). Optional: `npm test` on their machine.

### Phase 3: safe single bumps, one commit each inside the phase

Each bump on its own, with `tsc`, tests and a re-audit in between:
1. `axios` to `^1.23.0` (our own copy; fixes the high `axios` finding and its `form-data`). Callers: `api-client.ts` (on `session-cookies-fix`) or `api.service.ts`, `domain-self-item`.
2. `ethers` to `5.8.0` (still pinned exactly, same major). Callers: listing, buying, order code, providers. Re-audit to see how much of the `elliptic` chain remains.
3. Build tools: only if `npm audit` shows a compatible fix for `cross-spawn` through `eslint` 9.x. `env-cmd` 11 is a major: not here (Q7).

Checks for the user: build, then listing (sign the Seaport order), delist, buy with USDT on a cheap name on stage, Trails buy, take control on one name, History loads. These touch `ethers` directly.

### Phase 4: the wallet stack, in three steps

**4a. Investigate, no installs.**
1. Where the top level `@wagmi/core` 3.0.0 comes from (`npm ls @wagmi/core --all`), and whether wagmi 2.19.5 uses its own nested 2.x copy. Two copies of the core is what broke on 21 Dec.
2. Find one set that fits together: AppKit and both adapters 1.8.24 (1.x), `viem` 2.58.x, `wagmi` 2.19.5, and whether Trails 0.22.0 / adapter 0.21.0 fit (peer ranges, release notes, breaking changes in their checkout API). Read each package's peer dependencies with `npm view <pkg>@<version> peerDependencies`.
3. Write the proposed set, what each fixes in the audit, and the risks into the progress page. **Stop for the user's approval** (Q5 for Trails).

**4b. Apply the approved set in one go** (they must move together), then:
1. `npm ls @wagmi/core --all`: exactly one copy of the core that wagmi 2 uses; no new duplicates of `viem` or `wagmi`.
2. `npx tsc --noEmit` (especially `pages/_app.tsx`, `src/config/wagmi`, `src/config/appKit`), tests, re-audit.
3. List the user's local checks.

**4c. Full wallet testing**, locally first, then on stage after deploy, in the progress page as a checklist: connect and disconnect with MetaMask, Phantom (Solana), WalletConnect on a phone, Coinbase Wallet; switch network across all five chains; list, bulk list, edit price, delist, cancel on chain; buy with USDT and with Trails (and a Trails purchase resumed after reload); take control (ENS v1 and SPACE ID); link an EVM and a Solana wallet on Profile; History verify step; light and dark; CSP Report Only console stays clean.

Rollback: one commit, so `git revert` brings the old set back; `npm ci` afterwards.

### Phase 5: make it a habit

1. Add `"audit:prod": "npm audit --omit=dev --audit-level=high"` to `package.json` scripts (report only; it doesn't block anything).
2. A "Monthly dependency check" section at the top of `r15-progress.html`: date, counts, new findings, what was done. First entry is phase 0's baseline.
3. Ready to paste note for DevOps (`r15-notes-for-others.md`): a report only `npm audit --omit=dev` step in the build pipeline (there's no pipeline file in the repo, so it lives on their side), and confirm production runs Node 20.9+ (sharp 0.35, still open from phase 1 of the audit fixes).
4. A "waiting on vendors" table: `@0xtrails/adapter-wagmi` (no fix), Trails' own `axios` / `viem` copies, the AppKit Solana adapter. Re-checked every month.

### Phase 6: wrap up

1. Audit page: R15 row updated (what's fixed, numbers before and after, what remains and why).
2. `r15-dependency-audit-explained.html`: a "What we did" section with the final numbers.
3. Memory updated; dev-docs synced to the Desktop backup when the user asks.

---

## 3. Questions for the user

| # | Question | Recommendation | Answer |
|---|---|---|---|
| Q1 | Branch `fix/r15-dependencies` from uat, in your main copy? | Yes | Yes (28 Dec): branch created from origin/uat 82d189f, upstream unset |
| Q2 | Who runs the installs: Claude in your main copy after you stop the dev server, or you? | Claude, after you stop the dev server | Claude, after the user stops the dev server (28 Dec) |
| Q3 | Remove `next-pwa`? It's installed but never turned on, so the site isn't an installable app today and won't be after. | Yes, remove; an installable app would be its own feature later | Yes, remove (28 Dec) |
| Q4 | Stay on AppKit 1.x (1.8.24) and leave AppKit 2.0 for later? | Yes | Stay on 1.x (28 Dec) |
| Q5 | Include Trails 0.22.0 / adapter 0.21.0 in phase 4, if 4a shows they fit? | Decide after 4a; include only if their checkout API is unchanged | No (29 Dec): user chose option D (align the wagmi core only); Trails stays 0.20.0 |
| Q6 | The habit: monthly manual check plus an `audit:prod` script, and a note asking DevOps for a pipeline step? | Yes, both | Neither for now (28 Dec): no audit:prod script, no DevOps note; phase 5 shrinks to the vendor re-check |
| Q7 | `env-cmd` 11 (major, build tool only, `cross-spawn` finding): update now or leave? | Leave until after phase 3's re-audit | Leave on 10 (28 Dec): cross-spawn 7.1.2 fits env-cmd 10 and eslint 9 ranges, fixed with npm update |
| Q8 | Only if needed: `vitest` 4 (major, dev only) when no 3.x clears the test tool findings? | Ask when it comes up | Yes, vitest 4.1.12 (28 Dec): no 3.x clears tinypool or @vitest/mocker |

---

## 4. Phase prompts

Paste one per session.

**Phase 0:** "Read dev-docs/code-review/r15-plan.md and r15-dependency-audit-explained.html. My main copy is clean. Create fix/r15-dependencies from origin/uat in the main copy, record the npm audit baseline (all and --omit=dev: counts, fix paths, flagged direct packages), re-run the unused search for the five packages (src, pages, middleware, public, root configs), and start dev-docs/code-review/r15-progress.html with a numbers table at the top. Don't install anything."

**Phase 1:** "Read the plan §2 phase 1. I've stopped the dev server. On fix/r15-dependencies run npm uninstall web3 @walletconnect/web3-provider @web3modal/wagmi next-pwa verbose, then tsc, vitest, eslint on next.config.ts, search for the five names again, and re-run npm audit. Record before and after numbers in r15-progress.html and list my build and click through checks. Don't commit."

**Phase 2:** "Read the plan §2 phase 2. On fix/r15-dependencies, find which vitest version clears the vitest, vite, @vitest/mocker and tinypool findings. If a 3.x does, install it as a dev dependency and run tsc and all tests; if only vitest 4 does, stop and ask me. Re-run npm audit and log it. Don't commit."

**Phase 3:** "Read the plan §2 phase 3. I've stopped the dev server. On fix/r15-dependencies bump axios to ^1.23.0, then separately ethers to exactly 5.8.0, with tsc, tests and npm audit after each; touch build tools only if a compatible cross-spawn fix exists. Log each bump separately and list my wallet checks (listing, delist, USDT and Trails buy, take control, History). Don't commit."

**Phase 4a:** "Read the plan §2 phase 4a. Don't install anything. Find where the top level @wagmi/core 3.0.0 comes from and which core wagmi 2.19.5 uses, then propose one matching set: AppKit and both adapters 1.8.24, viem 2.58.x, wagmi 2.19.5, and whether Trails 0.22.0 and adapter 0.21.0 fit (peer dependencies, release notes, checkout API changes). Write the set, what it fixes in the audit and the risks into r15-progress.html and stop for my approval."

**Phase 4b:** "Read the plan §2 phase 4b and the approved set in r15-progress.html. I've stopped the dev server. Install the approved set in one go, then check npm ls @wagmi/core --all (one core for wagmi 2, no duplicates of viem or wagmi), tsc (especially _app.tsx and the wagmi and AppKit config), tests and npm audit. Log it and write the phase 4c wallet checklist. Don't commit."

**Phase 4c:** "Read the plan §2 phase 4c. Turn the wallet checklist into a table in r15-progress.html, collect my local and stage results, and fix what fails."

**Phase 5:** "Read the plan §2 phase 5. Add the audit:prod script, the Monthly dependency check section with the baseline as the first entry, the waiting on vendors table, and r15-notes-for-others.md (DevOps pipeline step and production Node 20.9+). Log it. Don't commit."

**Phase 6:** "Read the plan §2 phase 6. Update the R15 row in marketplace-audit-14dec.html, add a What we did section to r15-dependency-audit-explained.html, and update memory."
