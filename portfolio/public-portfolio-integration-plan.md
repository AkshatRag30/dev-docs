# Public Portfolio API: Integration Plan

Written 16 Dec 2026. Turns the public seller page `/u/<username>` from sample data into real data, using the backend's three public routes, and gives sellers the switch that turns their page on.

Sources:
1. The backend's guide, `C:\Users\ACER\Downloads\FRONTEND_INTEGRATION_GUIDE 3.docx` (explained in plain words in `public-portfolio-api-explained.html`). Section numbers like "guide §0.5" point into it.
2. The original page plan, `portfolio-implementation-plan.md` (§8.2 asked for exactly these routes; Q2 said "sample data until they exist").
3. The code on `origin/portfolio` (e169319, uat merged in 15 Dec) and the backend clone on `origin/uat` (read only).

---

## 1. Where things stand (checked 16 Dec)

| What | State |
|---|---|
| Backend routes | Merged into backend `origin/uat` from `feat/ED-public-portfolio` (14 Dec). **Live on stage**: `GET https://apistage.endlessdomains.io/api/v1/users/public/<unknown>` answers `404 {"message":"Seller not found"}` (a missing route would say "Cannot GET"), and exposes `Retry-After`. |
| Own page `/portfolio` | Real data already (profile, summary, my-domains LISTED/UNLISTED/SOLD). **No change** except the verified seller rule (Q7) and the Share warning (Q9). |
| Public page `/u/[username]` | Every block is sample data through `useMockQuery` (`src/data/portfolio/owner.ts`, `domains.ts`). This is what the plan replaces. |
| Hooks | `usePortfolioOwner`, `usePortfolioStats`, `usePortfolioDomains` each have an own branch (real) and a public branch (sample). Only the public branch changes. |
| Privacy switch | `PrivacyPreferencesCard` exists but is **commented out** in `PreferencesTabPanel` since 29 Oct ("a privacy switch that does nothing is misleading"). Today a seller has no way to turn their page on. |
| Profile query | `getUserProfile` in `src/core/redux/userProfile.ts` has **no `providesTags`**, so `setProfile`'s `invalidatesTags: ['profile']` does not refetch it. A saved switch would keep showing the old value. |
| Not found | `PortfolioPageView` has **no not found state**. `PortfolioHeroBanner` shows its skeleton while `owner` is undefined, so a 404 would load forever. |
| Volume tile | `PortfolioStatTiles` always draws the Tether icon. The public total is USD, not USDT. |
| Last active | `formatLastActive` in `helpers/portfolio/labels.ts` already counts in days ("Active today", "Active 3 days ago"), which suits the backend's `YYYY-MM-DD`. No change. |
| Hero title | `ownerDisplayName` prefers the short wallet, then `@username`. The public API never sends a wallet, so public pages show `@username`. Matches plan Q5's fallback. No change. |

## 2. Gaps between the guide and our code

The guide's file map (§0.3) is accurate. These are the extra things it does not mention, each handled in a phase below:

1. **Not found state** (phase 2). One 404 from any route means "this page isn't available". Never say why (guide §2: unknown, hidden, blocked and not opted in must look the same).
2. **Turning the Privacy card back on** (phase 4). It was hidden on purpose; it is real now, so only the Public portfolio switch comes back.
3. **Profile refetch after saving** (phase 4). Add `providesTags: ['profile']` to `getUserProfile`, or call `refetch()` after the save.
4. **Share on your own page while the public page is off** (phase 4). Today it copies a link that 404s for everyone.
5. **Volume tile icon** (phase 2). Draw the Tether icon only when the token is USDT.
6. **Authorization header** (phase 1). `myApi` (`src/core/redux/api.ts`) adds `Bearer <token>` to every call. The guide says to send the public routes without it. Skip the header for these endpoints by name in `prepareHeaders`.
7. **Rate limit** (phase 1 and 3). 60 requests a minute per IP and route. Filters already apply on Enter and on pill changes only; keep it that way, and show a calm "too many requests, try again in N seconds" state on 429.

## 3. Decisions

**Rule (user, 16 Dec 2026): we follow the backend.** Wherever our page and the backend disagree, the page changes to match what the backend sends and how the guide says to use it. No change requests to the backend.

| # | Question | Answer |
|---|---|---|
| Q1 | **All tab and sold names.** | **Decided (backend rule):** All sends `status=ALL` and shows sold names too, with their Sold badge. The All count is `counts.all`. No held only status is requested. |
| Q2 | **Type pill.** | **Decided (backend rule):** the backend's five: Premium, Short, Numeric, Dictionary, Brandable. Standard goes. Own mode has no category data, so it keeps filtering on Premium only until its endpoint sends categories. |
| Q3 | **Sort pill.** | **Decided (backend rule):** Newest (default, the backend's default), Price low to high, Price high to low, Name A to Z. Most viewed goes. `sort` is still always sent. |
| Q4 | **Extension pill.** | **Decided (backend rule, guide §0.5 item 5):** no extensions list is requested. The pill takes the extensions from the first unfiltered page (one `limit=50` request per seller, cached), so it doesn't change as you page. |
| Q5 | **Endless Score tile.** | **Decided (backend rule, guide §0.5 item 7):** show the backend's `tier` ("Gold") and "Top N% of sellers"; no made up five point number. `null` hides the score ("No score yet"). A five point look only if design later gives a rule from `totalScore`. |
| Q6 | **Renewal on public rows.** | **Decided (backend rule):** the public row sends no expiry, so public mode hides the renewal text. |
| Q7 | **Verified seller.** | **Decided (backend rule):** a verified email plus at least one completed sale, on both pages. |
| Q8 | **Privacy card.** | **Decided (backend rule, guide §0.3 items 4 to 6):** the Public portfolio switch comes back, reading and saving `isPublicProfileEnabled` (off by default). "Show my sales history" stays hidden: no backend field, and sold names are always public. Description says listed, unlisted and sold names. Wording page for approval. |
| Q9 | **Own page Share while the public page is off.** | **Decided 16 Dec (recommendation approved):** copy the link, with a toast that the page is off and a "Turn it on" link to Profile, Preferences. |
| Q10 | **Not found and 429 states.** | **Behaviour decided (guide §2, §8):** any 404 is "not found", never saying why; a 429 waits Retry-After. **Look decided 16 Dec (recommendation approved):** a short centred message with Back to marketplace; the existing error banner with the wait time. Wording in `wording/public-portfolio-wording.html`. |
| Q11 | **Public row price.** | **Decided 16 Dec (recommendation approved):** coin amount and symbol, like own rows and the marketplace; `priceUsd` only when the amount is missing. |
| Q13 | **"AI appraisal" label.** Found in phase 0: the list header and cards say AI appraisal; guide §5 item 7 says never call it AI. | **Decided (backend rule):** "Est. value" on both pages, list and cards (matches My Domains). |
| Q14 | **Volume breakdown.** | **Decided 16 Dec (user):** hovering or focusing Total volume on a public page lists `totalVolume.byCurrency`, one line per chain and coin ("12.5 WETH on Ethereum"), amount = `amount / 10^decimals`, chain name from `chainBadgeFor(chainId)`. Never added together (guide §4 item 5). Uses the existing `primitives/tooltip` inside `SummaryTile`'s `sublabel`; no primitive change. Hidden when `byCurrency` is empty. |
| Q15 | **Score on the own page.** | **Decided 16 Dec (user):** when the signed in seller has a username and `isPublicProfileEnabled` is true, own mode reads `endlessScore` from `getPublicStats(username)` and shows the tier as on the public page. Page off: the tile says "Turn on Public portfolio to see your score". Page on but no score: "No score yet". A 404 or error keeps the off wording; every other own tile still comes from the signed in routes. |
| Q12 | **Branch.** | **Decided (guide §0):** `portfolio`, uat pulled in first. |

## 4. Field mapping (adjusted from guide §0.4)

**Profile to `PortfolioOwner`.** `username`, `fullName`, `primaryName`, `avatarUrl`, `bio`, `memberSince`, `lastActiveAt`, `isVerifiedSeller` copy across. `walletShort: null` (never sent). `isMock: false`. `location` and `website` are sent but the Figma hero draws neither, so they are not added (follow Figma; ask before adding).

**Stats to `PortfolioStats`.** `totalDomains`, `tldCount`, `activeListings`, `domainsSold`, `soldThisMonth` copy across. `totalVolume: { amount: Number(usdTotal), token: 'USD', usd: Number(usdTotal) }`. `endlessScore`: the type gains `tier` and `totalScore` and `value` becomes `number | null` (Q5). `isMock: false`.

**Names row to `PortfolioDomain`.**

| Field | From |
|---|---|
| `id` | `` `${status}:${tokenId || domainName}` `` (same key as own mode) |
| `facts.fullName`, `label`, `extension`, `characterCount` | `domainName`, `.${tld}`, label = name without extension |
| `facts.chain` | `chainBadgeFor(chainId)` as My Domains does; `chainId` null falls back to `deriveChain(domainProvider)` |
| `facts.renewal` | Q6 |
| `facts.modelEstimateUsd`, `appraisalUsd` | `Number(estimatedValueUsd)` or null. Labelled "Estimated value", never "AI appraisal" (guide §5 item 7) |
| `facts.domainProvider` | `domainProvider` |
| `status` | `LISTED` for-sale, `UNLISTED` not-for-sale, `SOLD` sold |
| `price` | Q11; null when `order` is null (always null check, guide §5 item 2) |
| `changePct` | `priceChangePct` |
| `views` | `views` (always null today) |
| `isPremium` | `isPremium` |
| `occurredAt` | `order.filledAt` for SOLD, `order.createdAt` for LISTED, `''` otherwise |
| `orderHash` | `order.orderHash` on LISTED rows only |
| `tokenId` | `tokenId` (real, so hearts go through `useWatchlist`) |
| `watchlistId`, `isMock` | `null`, `false` |

**Page to `PortfolioDomainsPage`.** `items` from `result.data`; `total = paginationInfo.count`; `page = paginationInfo.currentPage`; `pageCount = Math.max(1, paginationInfo.lastPage)` (0 on an empty list); `tabCounts.listing = counts.listed`, `tabCounts.sold = counts.sold`, `tabCounts.all` per Q1; offers, collection, activity stay null; `tldOptions` per Q4.

**Our filters to the query.** `tab` all/listing/sold to `status` ALL/LISTED/SOLD; on All the Status pill for-sale/not-for-sale to LISTED/UNLISTED; `search` to `q`; `tld` (not `all`) to `tld`; `type` to `type`; `sort` price-asc/price-desc/newest/name-asc to `price_asc`/`price_desc`/`newest`/`name_asc`; `page`; `limit=12` (`PORTFOLIO_PAGE_SIZE`). Never send a default the backend would read differently: always send `sort`.

## 5. Files (planned)

New:
1. `src/types/portfolio/public-api.ts`: raw response shapes (guide §3 to §5) and the query type.
2. `src/core/redux/publicPortfolio.ts`: three RTK Query endpoints injected into `myApi` (`getPublicProfile`, `getPublicStats`, `getPublicDomains`), `encodeURIComponent(username)`, `keepUnusedDataFor` about 60 s to match the cache header.
3. `src/helpers/portfolio/mapPublicPortfolio.ts`: pure mappers for the three responses, plus `toPublicDomainsQuery(filters)` and `publicPortfolioError(err)` (`'not-found' | 'rate-limited' | 'error'`, with Retry-After seconds). Tests next to it.

Changed:
1. `src/core/enum/api-endpoint.enum.ts`: `PUBLIC_PROFILE_API = '/users/public'`.
2. `src/core/redux/api.ts`: skip the Authorization header for the three public endpoint names.
3. `src/hooks/portfolio/usePortfolioOwner.ts`, `usePortfolioStats.ts`, `usePortfolioDomains.ts`: public branch to the real endpoints; own branch untouched. `QueryResult` gains an optional `errorKind` so the page can tell not found from a retry.
4. `src/types/portfolio/index.ts`: score shape, sort and type options per mode, comments.
5. `src/helpers/portfolio/labels.ts`: labels for the new sort and type options.
6. `src/design-system/composites/portfolio/shared/PortfolioPageView`: not found and rate limited states; pass the mode's pill options to the toolbar.
7. `src/design-system/composites/portfolio/listings/PortfolioToolbar`: take the sort and type options as props.
8. `src/design-system/composites/portfolio/summary/PortfolioStatTiles`: score tile per Q5 and Q15; Tether icon only for USDT; volume breakdown tooltip (Q14).
9. `src/types/Profile.ts`: `isPublicProfileEnabled?: boolean` on `User`.
10. `src/core/redux/userProfile.ts`: `providesTags: ['profile']` on `getUserProfile`.
11. `src/hooks/profile/useProfilePreferences.ts` (or a new `usePublicPortfolioSetting.ts` in `src/hooks/profile/`): read the flag from the profile query, save with `setProfile({ isPublicProfileEnabled })` sent on its own (never through `toUpdateUserBody`).
12. `src/design-system/composites/profile/preferences/PreferencesTabPanel` and `PrivacyPreferencesCard`: one real switch, new description (Q8).
13. `src/data/profile/fixtures.ts`: sample default `false`.
14. `src/helpers/portfolio/mapOwnPortfolio.ts`: verified seller rule (Q7).
15. `src/hooks/portfolio/usePortfolioShare.ts`: the off page notice (Q9).

Deleted at the end (phase 5): `src/data/portfolio/owner.ts`, `src/data/portfolio/domains.ts`, the sample paths in `usePortfolioWatch.ts` and the "sample data" toast in `PortfolioPageView`'s `viewDetails`, once nothing reads them.

Layering (CLAUDE.md §8): the endpoints live in `core/redux`, mappers in `helpers` (pure, import only types), hooks call the endpoints, composites only draw. Portfolio's two known items (PF1 `PortfolioPageView` calling hooks, PF2 `mapOwnPortfolio` importing `deriveChain` from a hook file) stay as they are; add nothing new. `mapPublicPortfolio.ts` must not import from `hooks/`: if `chainBadgeFor` or `deriveChain` lives in a hook file, take the chain as a mapper argument from the hook instead.

## 6. Verification (every phase)

1. `npx tsc --noEmit -p .` clean; `eslint` on changed files with no new warnings; `npm test` passes.
2. The CLAUDE.md §8 grep check prints nothing new.
3. CLAUDE.md §4 rules: no native `<img>` or `<a>`, no `!important`, no fragments in `.map()`, inline style only for runtime values.
4. Screens through the user's dev server on port 3002 (never `next build`, `next start` or `next dev`) at 390, 834, 1024 and 1440, light and dark.
5. Network tab: public calls carry no Authorization header; filter changes send one request; no request loop.
6. New wording goes on a visual wording page in `dev-docs/portfolio/wording/` for approval before it's built.
7. `portfolio-progress.html` gets a detailed entry per phase (Built, Decisions, Checks, In plain words, Testing log: automated vs manual, who, environment, result, gaps).
8. Don't commit unless asked.

## 7. Phases

| Phase | Scope | Waits on |
|---|---|---|
| 0 | **Done 16 Dec.** Branch up to date (8b87c9c), all answers in, wording page drawn | nothing |
| 1 | **Done 16 Dec (uncommitted).** Types, endpoints, header skip, mappers and their tests (no UI change) | nothing |
| 2 | **Built 16 Dec (uncommitted; checked in the browser in phase 6).** Public hero and stat tiles live, volume breakdown (Q14), not found and rate limited states | nothing |
| 3 | **Built 16 Dec (uncommitted; checked in the browser in phase 6).** Public names list live: server paging, filters, tab counts, pills, hearts, View details, Est. value label | nothing |
| 4 | **Built 16 Dec (uncommitted; checked in the browser in phase 6).** The seller's switch: Privacy card, profile refetch (no cache tag, see progress log), Share notice, own page score (Q15) | nothing |
| 5 | **Built 16 Dec (uncommitted).** Own mode verified seller rule, delete sample data and isMock, comments | nothing |
| 6 | **Done 16 Dec.** Full QA on stage with the user's own public page; 3 display fixes (cents under $1,000, USDT0 shown as USDT, a sold name without an order); ready to commit when the user says | nothing |

### Phase 0: Prep (no code)

```
Read dev-docs/portfolio/public-portfolio-integration-plan.md and the guide
(FRONTEND_INTEGRATION_GUIDE 3.docx in Downloads). Switch to the portfolio
branch and pull uat into it. Fetch the backend clone (never edit it) and
confirm the three public routes and isPublicProfileEnabled are still on
origin/uat. Probe stage with an unknown username (expect "Seller not
found").
We follow the backend (§3), so no backend change requests. Write a short
note for design only if wanted (Q5 five point look, Q10 states). Draw every new piece of wording (Q8, Q9,
Q10, the score tile) on a visual page in dev-docs/portfolio/wording/ for my
approval. Record the answers in §3 as they come. No code.
```

### Phase 1: Foundations (no UI change)

```
Start public portfolio phase 1 from dev-docs/portfolio/public-portfolio-integration-plan.md (§4, §5).
Add src/types/portfolio/public-api.ts with the raw shapes from the guide
§3 to §5 (money as strings, memberSince and lastActiveAt as YYYY-MM-DD).
Add PUBLIC_PROFILE_API to api-endpoint.enum.ts. Add
src/core/redux/publicPortfolio.ts: getPublicProfile, getPublicStats,
getPublicDomains injected into myApi, username through encodeURIComponent,
keepUnusedDataFor 60. In api.ts skip the Authorization header for those
three endpoint names only.
Add src/helpers/portfolio/mapPublicPortfolio.ts (pure, types only):
mapPublicOwner, mapPublicStats, mapPublicDomainsPage, toPublicDomainsQuery,
publicPortfolioError (not-found, rate-limited with Retry-After seconds,
error). Vitest cases: empty list (lastPage 0 gives pageCount 1), null
order on a LISTED row, SOLD row date, UNLISTED price null, null chainId,
null endlessScore, every sort and tab mapping, 404 and 429.
Nothing on screen changes yet. Verify per §6, update the progress log
with a testing table. Don't commit.
```

### Phase 2: Hero and stat tiles

```
Start public portfolio phase 2 (plan §2 items 1 and 5, §3 Q5 and Q10).
Switch the public branch of usePortfolioOwner and usePortfolioStats to the
real endpoints; the own branch stays as it is. Add an optional errorKind to
what the hooks return.
PortfolioPageView: when the owner call says not-found, draw only the
approved not found message (Q10) with Back to marketplace, no tiles and no
list, and never say why. When any call says rate-limited, show the error
banner with "Try again in N seconds" and its Retry button.
PortfolioStatTiles: Tether icon only when the token is USDT; the score tile
per the Q5 answer; null score keeps "No score yet". Volume breakdown (Q14):
PortfolioStats gains an optional byCurrency list (mapped in
mapPublicStats, token amounts divided by decimals); the tile shows it in
the existing Tooltip on hover and keyboard focus, one line per chain and
coin, never summed. Check a seller with one coin, several, and none. Remove the Sample data
chip from the public hero and tiles.
Check on stage: an unknown name, a name that exists but is off (both must
look the same), and an opted in seller. Verify per §6 in light and dark.
Don't commit.
```

### Phase 3: Names list

```
Start public portfolio phase 3 (plan §4 "Our filters to the query", §3 Q1
to Q4 and Q6).
usePortfolioDomains public branch: call getPublicDomains with
toPublicDomainsQuery(filters) on every filter or page change (limit 12,
sort always sent) and stop running filterPortfolio for public mode. Own
mode keeps filterPortfolio.
Tab counts from counts (All per Q1). Toolbar takes the sort and type
options as props: public mode uses the backend's types and sorts (no Most
viewed, add Name A to Z). Extension pill per Q4. Renewal per Q6.
Hearts now use real token ids through useWatchlist; View details opens
orderDetailsHref for LISTED rows. Rename "AI Appraisal" / "AI appraisal" to
"Est. value" in the list header and cards on both pages (Q13).
A page number past the end (shared old link) goes to the last page. An
empty seller shows the empty state, not an error. Check search, every pill,
paging, tabs, a shared link with filters, and the request count in the
Network tab. Verify per §6. Don't commit.
```

### Phase 4: The seller's switch

```
Start public portfolio phase 4 (plan §2 items 2 to 4, §3 Q8 and Q9).
Add isPublicProfileEnabled?: boolean to User in src/types/Profile.ts and
providesTags: ['profile'] to getUserProfile. Bring back the Privacy card in
PreferencesTabPanel with only the Public portfolio switch: value from the
profile query (off when missing), save with setProfile sending
{ isPublicProfileEnabled } on its own (not through toUpdateUserBody), roll
back and toast on failure, show the approved description (Q8) including
that a change can take up to a minute to show. Keep Show my sales history
hidden. Set the sample default in data/profile/fixtures.ts to false.
usePortfolioShare on the own page: when the flag is off, the approved
notice (Q9) with a link to Profile, Preferences.
Own page score (Q15): usePortfolioStats own branch also calls
getPublicStats(username), skipped unless the username is set and the flag
is on, and takes only endlessScore from it. Tile wording per the wording
page (off, on with no score, on with a tier). Turning the switch on or
off updates the tile after the refetch (allow the 60 s cache).
Test on stage: turn on, open /u/<me> in a private window (may take 60 s),
turn off, check it 404s again. Verify per §6. Don't commit.
```

### Phase 5: Cleanup

```
Start public portfolio phase 5 (plan §3 Q7, §5 "Deleted at the end").
mapOwnOwner: verified seller is a verified email plus at least one
completed sale (summary.completedSales), matching the backend. Delete
src/data/portfolio/owner.ts and domains.ts, the sample paths in
usePortfolioWatch and the sample toast in viewDetails, once a search shows
nothing else reads them. Update the comments in types/portfolio/index.ts
and the three hooks that still say public mode is sample data.
Run the CLAUDE.md §8 greps and the layer audit script. Verify per §6.
Don't commit.
```

### Phase 6: QA

```
Start public portfolio phase 6: full QA on stage with real sellers.
Go through the guide's §8 checks: a seller with no score renders; a seller
with no listed names gets an empty list, not a 404; the owner's /portfolio
still uses the signed in routes; every 404 looks the same; a 429 waits
Retry-After. Also: signed out and signed in visitors see the same page,
no Authorization header on public calls, light and dark at 390, 834, 1024
and 1440, keyboard through tabs, pills and pager, the own page unchanged.
Write the full testing log in portfolio-progress.html, list anything still
open, and tell me when it's ready to commit.
```

## 8. Out of scope

Views (always null), offers, messaging, price alerts, collections and the activity tab stay as they are (guide §7). Server rendering `/u/<username>` for search engines is a separate project (audit R14). The Profile field's `endless.domains/u/<name>` preview text is not the marketplace's real host; worth a separate look.

## 9. After review (17 Dec 2026, uncommitted)

1. **Make Offer grayed out** (user): disabled with an "Offers are coming soon" tooltip on hover and keyboard focus (wording chosen by the user), instead of a clickable button and a toast. `PortfolioDomainParts`; the toast is gone from `PortfolioPageView`. A future `onMakeOffer` handler brings the live button back.
2. **Tiles follow the list** (Mohit's review, user chose this over relabelling): the stats route counts every name in the wallets and every sale (guru_prasad 160 names, akshatrag 15 sales), the list only marketplace names (21) and sold names (10). Public: Total domains, Active listings and Domains sold are now the counts of the unfiltered first page the Extension pill already loads (`publicOverviewQuery`, `statsFromPublicList` in `helpers/portfolio/mapPublicPortfolio.ts`, no new request); the TLD count is read from that page when it holds every name, else left out ("Names held"). Volume, "this month" and the score stay from stats. Own: the same three are counted from your names (`summarizePortfolio`), the summary only as a fallback. Note: public Total domains includes sold names, like the All tab; own All and Total domains don't (own list behaviour unchanged). 5 new tests.
3. **Total domains reworked the same day** (user, after checking akshatrag on stage: stats 12 in wallets, list 11 held + 10 sold = 21): 21 counted names already sold. Public Total domains is now the held names on the list (`counts.listed + counts.unlisted`, akshatrag 11) and its sub line says the wallet total from the stats route, "12 in wallet" (wording chosen by the user), instead of "Across N TLDs". The 12th name is one never listed here, or on a provider the marketplace doesn't track. "+N this month" now follows the list too (user): sold names on the list whose sale is in the current UTC month (akshatrag +6, was +8 from the sales count), left out past one page of 50 names.
