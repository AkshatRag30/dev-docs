# Multi Chain Marketplace: Implementation Plan (frontend)

Planned 26 Nov 2026. Owner: Akshat (alone; the senior developer has no commits, decided 24 and 26 Nov). Branch: `multichain-frontend`, fast forwarded to uat `d3bfeed` (bulk listing merged, PR #241) and pushed on 26 Nov.

Source: Mohit sir's "Bulk Listing and Multi Chain Marketplace: Backend and WebUI Requirements" (10 Nov 2026), called **the requirements** below; text in `mohit-requirements-10nov.txt`. This plan covers its **phase 2 (foundation) and phase 3 (providers and ENS), frontend tickets C1 to C9, ENS and test rigs**. The review of the requirements against our code and the backend is `multichain-review.html` (gaps 1 to 13, questions Q1 to Q13); read it first. The webui handoff from the backend team is `Webui-Multichain-API-Guide.html` (received 26 Nov).

Every phase is logged in `multichain-progress.html` (created in phase 0), with a file changes page `multichain-file-changes.html` and a flow page `multichain-flow-explained.html`, both updated every phase.

---

## 1. In plain words

Today the marketplace knows one kind of name: UD on Polygon, priced in USDT0. Every flow (list, bulk list, buy, Trails, delist, history, watchlist) reads one hardcoded setup object, `DEFAULTS`, and assumes chain 137, one NFT contract, one currency with 6 decimals.

After this work a name can come from 7 collections on 5 chains (Freename stays off at launch, gap 10), each listed, signed, approved and sold **on its own chain, in that chain's stablecoin**, with prices shown as USD. The setup comes from the backend's `GET /marketplacev2/config`, so switching a chain on is a backend setting, not a frontend release.

The work comes in two halves, like the requirements:

| Half | What users see | Closed by |
|---|---|---|
| Foundation (phases 1 to 7) | Nothing changes. Every flow is rewired to look up its chain, contract, currency and decimals instead of assuming Polygon | Gate A: Polygon regression, same results as the phase 0 baseline |
| Providers (phases 8 to 13) | UD Base, SPACE ID .arb and .bnb, and ENS (unwrapped, wrapped, v2) can be listed and bought | Gate B: every flow on every collection on uat, real low value names, one real direct buy per chain (Trails per chain set aside 30 Nov) |

## 2. What stays out

1. **Backend** (M1 to M6, M5b): Guru, on `feature/multichain_sprints`. **Complete at MC-23 on 26 Nov, none on uat or stage yet.** His rollout runbook (`docs/multichain_sprints/06_providers_and_launch/ROLLOUT.md`, read only) deploys in two steps: phase 2 (Polygon behaves exactly as before, with his own regression including a Trails buy), then phase 3 (one collection switched on per restart, each with a real round trip). We build against the shapes in §5 and never edit the backend.
2. **Webui** (W1 to W5): needs a webui developer (nobody assigned). We only make our side accept what the webui sends: `?list=<name>&chainId=<id>` (phase 9) and `?bulk=1` (already done). Our C9 links to the webui's W5 claim page.
3. **Freename**: switched off in the backend config at launch. Phase 12 keeps our side ready but nothing Freename specific is tested until Guru turns it on.
4. **Smart contract wallets** (decision 10), auctions, offers, bulk buy: out of scope.
5. **Cleaning other layering violations** beyond the two listing files in phase 1: still tracked in `dev-docs/layering/`.

## 3. Rules for every phase

1. **Works against old and new backend.** Until Guru's branch reaches uat, every change must still work against today's uat backend: read `priceAmount` and fall back to `priceUsdt`; a missing `chainId` means 137; a 404 on the config endpoint means the local mock (Polygon only). This is what lets Gate A run on today's uat.
2. **No chain assumed.** Nothing outside the config loader may name chain 137, a contract address, a stablecoin address or 6 decimals. Each phase ends with a grep for `DEFAULTS`, `getPolygonReadProvider`, `\b137\b`, `1e6` and `USDT_DECIMALS` and the count only goes down.
3. **Layering (CLAUDE.md §8):** backend calls in `src/core/redux` or `src/core/services`; hooks fetch and hold state; helpers are pure (no network, no React); composites only draw. Run the §8 greps before calling a phase done.
4. **Money:** raw amounts are strings or `bigint`, never `Number`. Only the final display value becomes a number. BNB's 18 decimals must round trip exactly.
5. **Dark mode (§7):** role tokens only; check light and dark at phone, tablet and desktop for anything visible.
6. **Wording:** every new or changed line of copy is shown as a drawn mockup page in `dev-docs/multichain/wording/` and approved before it lands.
7. **Figma:** reuse what is drawn (All Chain filter, wrong network state, approval and fee rows; review Q5). Anything not drawn (claim control, ENS refusals, several approvals, Ethereum gas) goes to the designer as a question; we ship the approved wording meanwhile.
8. **Checks:** `npx tsc --noEmit`, `npx vitest run`, `npx eslint` on changed files, then the user's dev server on 3002. Claude never runs `next build`, `next start` or `next dev`.
9. **Git:** commit only when the user says, one commit per phase, no Claude co-author line; CLAUDE.md and dev-docs stay out of git.
10. **Build to the webui API guide** (decided 30 Nov, Guru: the guide holds every data structure for now): types, mocks and parsers follow the guide's shapes exactly, so when Guru's APIs reach uat we switch over without rewriting. The switch is automatic where the new field or endpoint is simply missing on today's uat (config 404 falls back, `priceAmount` falls back to `priceUsdt`, a missing `chainId` means Polygon); `NEXT_PUBLIC_MARKETPLACE_CONFIG_MOCK=full` previews every chain locally. If a shape on uat later differs from the guide, it is fixed in the type and parser only.
10. **Log:** after each phase update `multichain-progress.html` (Built, Decisions, Checks, In plain words, testing table with automated vs manual, who, environment, result, gaps), the file changes page and the flow page. Manual results are claimed only when the user confirms them.

## 4. Phases

Rough size for one developer: phases 1 to 7 about a week and a half; phases 8 to 12 about two weeks, much of it waiting on the backend reaching uat and on test names. Gate B needs Guru's branch on uat with each chain switched on.

| Phase | Ticket | Backend needed | Can start |
|---|---|---|---|
| 0 | Setup, baseline, messages | none | now |
| 1 | Q6 layering move | none | now |
| 2 | C1 config | MC-05 shape (mock until uat) | now |
| 3 | C2 reads per chain, one AppKit | none | now |
| 4 | C3 order builder | none (order-builder 0.3.0 as reference) | now |
| 5 | C5 money and decimals | MC-06, MC-18 field names (fallbacks) | now |
| 6 | C6 rows know their chain | MC-07, MC-18, MC-20 shapes (fallbacks) | now |
| 7 | Gate A: Polygon regression | today's uat | after 6 |
| 8 | Rigs: forks and test names | none; names need Mohit sir's budget | **done 1 Dec (b07f33d)** |
| 9 | C4 list on the name's chain, C8 check | MC-13 to MC-17 on uat | **done 1 Dec (bce370b); other chains tested in Gate B** |
| 10 | C4 buy on each chain (Trails per chain set aside, Q10, 30 Nov) | nothing | **done 1 Dec (212e3b6); other chains tested in Gate B** |
| 11 | ENS | MC-12, MC-14, MC-17, MC-19 on uat | **done 1 Dec (e6a0070); ENS tested in Gate B** |
| 12 | C7 providers and filters, C9 claim control, Q13 | config on uat | **C7 built 2 Dec; C9 after deployment (webui, Mohit sir 2 Dec: marketplace only); Q13 waits** |
| 13 | Gate B: every collection on uat, PR | everything on uat, chains switched on | last |

### Phase 0: setup, baseline and messages (no code)

1. **Baseline on today's uat**, before any change: single list, bulk list (2 names), buy directly, buy through Trails, delist on chain, edit price, history, watchlist, Portfolio public view, Profile summary. Write what each showed (prices, fee, counts) into the progress log's baseline table. Gate A compares against it.
2. **Messages** (drafted by Claude, sent by the user): to Guru (the UD expiry gap (Q12), whether `NEXT_PUBLIC_POLYGON_RPC_URL` is set on uat and prod (Q7)); to Mohit sir (confirm the user owns all of multi chain, price display (Q8), Q13 Default network, the designer questions from Q5). Not asked (decided 27 Nov): Guru's uat timing (Q3; we recheck his branch each phase) and the test names budget (Q4; asked after the build phases).
3. **Machine setup**: add Ethereum, Base, Arbitrum and BNB to MetaMask; install Foundry (`anvil`); collect RPC URLs per chain once Q7 is answered.
4. Create `multichain-progress.html`, `multichain-file-changes.html`, `multichain-flow-explained.html` and the `wording/` folder.

**Done when:** the messages are sent. **Changed 27 Nov:** the baseline (item 1) moved to Gate A. The "before" stays available as commit `d3bfeed` (and on uat's frontend until we merge), so Gate A runs each check on `d3bfeed` and on our branch side by side.

### Phase 1 (Q6): move the two listing files to their proper layers

A pure move, no behaviour change, so every later diff shows only multi chain work.

1. `signAndPostListingOrder` from `design-system/composites/my-domains/listing-flow/listingOrder.ts` to `src/core/services/my-domains/listingOrder.service.ts`.
2. `classifyListingError` and `LOGIN_EXPIRED_TEXT` to `src/helpers/my-domains/listingErrors.ts` (pure).
3. `useListingFlowActions.ts` to `src/hooks/my-domains/useListingFlowActions.ts`.
4. Update the four importers: `ListingFlowModal`, `BulkListingFlowModal`, `useBulkListingActions`, and the hook itself. Move any test with its file.
5. Remove plan rows M8 to M10's listing parts from CLAUDE.md §8's outstanding list, and update `dev-docs/layering/layering-cleanup-plan.md`.

**Done when:** tsc, tests, lint and the §8 greps pass; the user checks single list and bulk list on 2 names on 3002 and both behave exactly as before.

### Phase 2 (C1): the setup comes from the backend

1. **Types** in `src/types/marketplace/config.ts`, copied from the backend's `marketplace-config.response.ts` (§5.1): `MarketplaceConfig`, `MarketplaceChain`, `MarketplaceCollection`, `MarketplaceListingRules`, and the provider name union (`UD`, `UDBASE`, `SPACEID_ARB`, `SPACEID_BNB`, `ENS_V1`, `ENS_WRAPPED`, `ENS_V2`, plus Freename as a string we accept but don't expect).
2. **Mock** in `src/data/marketplace/marketplaceConfig.ts`: the Polygon only config that today's `DEFAULTS` describes (the backend's own fallback), plus the full launch config from the webui guide's sample for local testing. Which one the mock serves is a dev only setting, `NEXT_PUBLIC_MARKETPLACE_CONFIG_MOCK=polygon|full`, default `polygon`, never set on uat or stage.
3. **Endpoint** in `src/core/redux` (RTK Query, public, cached): `GET /marketplacev2/config`. A 404 falls back to the mock, the same probe pattern as the History summary.
4. **Hook** `src/hooks/marketplace/useMarketplaceConfig.ts`, and **pure helpers** in `src/helpers/marketplace/config.ts`: `chainFor(config, chainId)`, `collectionFor(config, chainId, contract)` (lowercase compare), `currencyFor`, `isListable(config, chainId, contract)`, `explorerTxUrl`.
5. **Replace every `DEFAULTS` reader** (21 files, review gap 1) with a lookup. Values stay identical while the config is Polygon only. Non React callers (services, Trails) take the chain or collection as a parameter instead of importing `DEFAULTS`.
6. Fee: `computeFeeBreakdown` and `PLATFORM_FEE_RATE` in `tokenFormat.ts` read `feeBps` from the chain; the fee label already uses `feePercentLabel(feeBps)`.
7. ~~Listing rules (14, 7, [7, 30, 90], 50) in `bulkListing.ts` come from `config.listing`, with today's numbers as the fallback.~~ **Moved to phase 9 (27 Nov):** it touches many helpers and tests for no visible change, and phase 9 rewrites the expiry rules per provider anyway.
8. `DEFAULTS` itself shrinks to the backend URL and the RPC list (removed in phase 3). **Not done in phase 2 (27 Nov):** the lib's own read provider and `callBackend` use it, and the Trails spike page and Guru's bulk listing test page import its fields; decide in phase 3 with the user (shrink it, and update or remove those two pages).
9. **Frontend support list** (added 27 Nov from Guru's `ROLLOUT.md`): the uat and prod AWS secrets currently enable every chain, and Guru corrects them to Polygon only during his rollout. So the config alone can't be trusted to list only what our frontend handles. A small constant `SUPPORTED_COLLECTIONS` (provider names) is intersected with the config: Polygon UD only in this phase, widened in phases 9 (UD Base, SPACE ID), 11 (ENS) and 12 (Freename, when on).
10. **Send `chainId` on every create** (single and bulk), taken from the collection, from this phase on (added 27 Nov): MC-23 makes it required, and Guru's runbook only switches that on once the frontend sends it everywhere. Optional on the backend today, so this is safe now.

**Done when:** no file outside the config loader imports `DEFAULTS` for chain, contract, currency or fee; tests cover the helpers and the 404 fallback; the user checks single list, bulk list and buy on 3002 with numbers matching the baseline.

### Phase 3 (C2): reads from any chain, one wallet setup

**Built and tested 30 Nov, committed 4ba31fa (not pushed):** `src/lib/read-providers.ts`, `src/config/appKit.ts`; checks pass, tested by the user. Details in `multichain-progress.html#phase3`.

1. `getReadProvider(chainId)` in `src/lib/marketplace-order-client.ts` (or a new `src/lib/read-providers.ts`), one cached provider per chain, same ordered retry and timeout logic as `getPolygonReadProvider`. RPC lists per chain: `NEXT_PUBLIC_<CHAIN>_RPC_URL` first (Q7), public backups after.
2. Replace every `getPolygonReadProvider` call with `getReadProvider(chainId)`, the chain passed from the row or config.
2b. Carried over from phase 2 item 8: shrink `DEFAULTS` to the backend URL and RPC lists, and ask the user about the Trails spike page and Guru's bulk listing test page, which import its other fields. **Done 30 Nov:** the user had both pages removed, and `DEFAULTS` is deleted entirely (RPC lists live in `src/lib/read-providers.ts`, `callBackend` uses `baseUrl`).
3. One AppKit setup: `src/config/appKit.ts` exporting a single `createAppKit` call with mainnet, Polygon, Base, Arbitrum, BNB (and Solana where `useLinkWallet` needs it). The seven places (`component/wallet-connect`, `component/wallet-signup`, `BuyFlowModal`, `ListingFlowModal`, `BulkListingFlowModal`, `useHistoryActivities`, `useLinkWallet`) import it. Dead test networks (Goerli, Mumbai, Arbitrum Goerli) go. In `src/component` only the import line changes.
4. Multicall3 reads (`readChainExpiries`) take the chain.

**Done when:** grep shows no `getPolygonReadProvider` and one `createAppKit`; wallet connect, sign up, link wallet, single list, bulk list and buy work on 3002 as in the baseline.

### Phase 4 (C3): the order builder takes chain, NFT kind and currency

**Built and tested 30 Nov, committed f5a86d9:** builder takes `currency` and `itemType` like package 0.3.0 (chain stays in `seaportDomain`, decimals before the builder); fixtures from the package itself (ed-shared-package `6b95313`) in `src/lib/__fixtures__/orderBuilder.fixtures.json`, generator in `dev-docs/multichain/fixtures/`; 22 fixture tests pass. Details in `multichain-progress.html#phase4`.

1. `buildOrderComponents` in `src/lib/seaport-order-builder-v5.ts` takes `chainId`, `itemType` (2 ERC721 or 3 ERC1155), `currencyToken` and `currencyDecimals`; `seaportDomain(chainId)`; no hardcoded `ItemType.ERC721`.
2. The bulk tree helpers and `computeOrderHash` use the order's chain domain.
3. Trails order checks (`helpers/trails/orderChecks.ts`) accept item type 3.
4. **Fixtures** from the backend's `@endlessdomains/order-builder` 0.3.0 (one off script outside the app, JSON saved in tests): a Base ERC721 order in USDC, a BNB ERC721 order in 18 decimal USDT, an Ethereum ERC1155 order, a bulk tree of 4 on Base. Our hashes and signatures must match exactly.

**Done when:** the fixture tests pass and Polygon orders hash exactly as before (existing tests unchanged).

### Phase 5 (C5): money uses each currency's decimals

**Built and tested 30 Nov, committed eeede2e:** `helpers/token-format/units.ts` (`readListingAmounts`: new fields with `currencyDecimals` per row, else `priceUsdt` with 6; `priceUsd` for sums, sorts and filters), every money reader switched, `PRICE_MAX_DECIMALS` for typed prices, no wording change (Q8). Found on Guru's branch: `currencyDecimals` is on every listing row, and the deprecated `priceUsdt` alias holds the same raw value as `priceAmount` (18 decimals for BNB). Details in `multichain-progress.html#phase5`.

1. Pure helpers in `src/helpers/token-format/units.ts`: `unitsToDecimalString(raw, decimals)`, `decimalToUnits(text, decimals)` (bigint, exact, rejects too many decimal places), `unitsToUsdNumber` for display only. Tests with 6 and 18 decimals, zero, very large values and rounding.
2. Sweep the 16 files (review gap 1): `useMyDomainsData`, `useLiveListings`, `orderDetails`, `watchlist`, `watchlistItems`, `mapApiActivity`, `summarizeHistory`, `profile-settings.service`, `useBuyFlowActions`, `PriceInput`, `priceFilter`, `bulkListing`, `tokenFormat`, `checkoutGate`, `trails/usdtAmount`, `TrailsWidget`.
3. Read `priceAmount`, `feeAmount`, `sellerAmount`, `priceUsd` and the currency's decimals, falling back to `priceUsdt` with 6 (rule 1).
4. Filters and sorts across currencies use `priceUsd` (gap 6); Profile summary reads the per currency totals once MC-18 is on uat, today's single total meanwhile.
5. Labels show USD (decision 3); the token symbol appears only where the wallet asks for it (approval, signing, receipt). Any wording change goes through a mockup first (Q8).

6. Grep that nothing reads `priceUsdt`, `feeUsdt`, `sellerUsdt`, `spentUsdt`, `earnedUsdt`, `volumeSold.amount` or `stats.totalVolume` except as a fallback. Once the new fields are live on uat and Gate A's second run passes, the user confirms in writing to Guru that the frontend no longer needs those aliases (his runbook item OP15, added 27 Nov).

**Done when:** no `1e6` or `USDT_DECIMALS` outside `units.ts`; a BNB 18 decimal amount round trips in tests; the user checks prices on the marketplace, My Domains, watchlist, history and Profile against the baseline.

### Phase 6 (C6): every row knows its chain and contract

**Built and tested 30 Nov, committed 08ba8d6:** `helpers/marketplace/chains.ts` (`listingKey` = backend format `chainId:contract:tokenId`), rows take chain and contract from the reply (Polygon UD fallback), watchlist keyed by all three, My Domains id = backend `rowId` or `listingKey`. Item 4 (Freename) moved to phase 12; item 5 waits for MC-20. Details in `multichain-progress.html#phase6`.

1. `chainId` and `tokenContract` on `MyDomainsOrderRow`, `MarketplaceOrderRow`, watchlist and history rows (types in `src/types/`).
2. One key helper `listingKey(chainId, contract, tokenId)` in `src/helpers/marketplace/`, used for row ids (`useMyDomainsData.ts:133`), selection in bulk mode, and the watchlist key (`useWatchlist` today keys on the Polygon UD contract).
3. Stop forcing Polygon in `mapApiActivity`, `useLiveListings`, `orderDetails`, `watchlist`, `useWatchlist`, `browserCheckoutSource`; the chain comes from the reply (fallback 137).
4. `Chain` objects from the config, not static lists; `FREENAME` stops being a chain in `data/marketplace/domains.ts` (it becomes a provider in phase 12).
5. My Domains reads `chainId` and the `listing` field from domain detail when MC-20 is on uat; today's mapping meanwhile.

**Done when:** grep shows no forced 137 outside the config loader; bulk selection, watchlist add and remove, and history still behave as in the baseline.

### Phase 7: Gate A, Polygon regression on uat

Repeat every baseline check from phase 0 on 3002 against today's uat backend, then again once Guru's branch reaches uat (new shapes instead of fallbacks). Results go in the testing log next to the baseline. Then the branch can be merged to uat on its own (foundation only, users see no change), if the user wants to ship it early.

**Done when:** every check matches the baseline in both runs (the second run may wait on Guru).

### Phase 8 (rigs): forks and real test names

1. A small script folder outside the app bundle (`scripts/multichain-forks/`) that starts an `anvil` fork per chain (Polygon, Base, Arbitrum, BNB, Ethereum) and, using impersonation, gives a test wallet one name per collection plus stablecoin and gas. Guru's MC-21 fork helpers (`order/testing/multichain-fork.helper.ts`) are the reference.
2. A README in that folder: how to start a fork, add it to MetaMask, and point the dev server at it.
3. The list of real low value names to buy, one per collection, and gas per chain, sent to Mohit sir for budget (Q4). Same message (added 30 Nov): a dedicated RPC key per new chain (Ethereum, Base, Arbitrum, BNB) for launch reliability, if the company has none yet (for example Alchemy); public RPCs are enough until then (Q7).

**Done when:** the user can list a UD Base name on a local Base fork from the dev server.

### Phase 9 (C4 listing; C8 check): list and delist on the name's own chain

1. Single and bulk listing switch the wallet to the name's chain before approval and signing (the existing wrong network banner and check, now per chain).
2. Approvals: `APPROVAL_CONTRACTS` in `constants/nftContracts.ts` built from the config's collections; `useNftApprovals` already reads per (chain, contract).
3. Expiry reads per provider: UD `expiryOf` per name (even though UD is `expires: false`, gap 12); SPACE ID and ENS v1 through their registrar's expiry function; ENSv2 and wrapped ENS through their own (confirm each function on the fork before coding). Grace days and the 14 and 7 day rules from config.
4. Create order sends `chainId`; show `CHAIN_NOT_SUPPORTED`, `COLLECTION_NOT_SUPPORTED`, `CURRENCY_NOT_SUPPORTED` and `NAME_EXPIRES_TOO_SOON` per name (wording first).
5. On chain cancel (single and bulk) on the order's chain; gas copy per chain.
6. Deep link: accept `?list=<name>&chainId=<id>` and replace the "Only Polygon domains" refusal (`pages/seller-hub/my-domains/index.tsx:146`) with a config check (gap 3).
7. C8: check one chain per batch with real second chains; the batch switches the wallet to its chain.
8. Call `listing-status/sync` before opening the bulk drawer (already wired in `useSyncListingStatus`; confirm it fires).
9. Listing rules (14, 7, [7, 30, 90], 50) in `bulkListing.ts` read from `config.listing` (moved here from phase 2 item 7 on 27 Nov), with `DEFAULT_LISTING_RULES` as the fallback.

**Done when:** on forks, a UD Base, a SPACE ID .arb and a SPACE ID .bnb name each list (single and bulk), show the right fee and expiry, and delist on chain; Polygon unchanged.

### Phase 10 (C4 buying): buy on the listing's chain (Trails per chain set aside, 30 Nov)

**30 Nov, Mohit sir:** for now buyers buy any chain's name directly with that chain's stablecoin, so Trails per chain is set aside. Trails stays exactly as it is today: Polygon only. Item 2 below is not built now.

1. Buy flow reads allowance and balance in the chain's currency on that chain, approves if needed, fills on that chain's Seaport.
2. Trails destination becomes the listing's chain and stablecoin (`browserCheckoutSource.ts:84`), released together with the backend lifting its Polygon guard (Q10).
3. Receipts and explorer links per chain.

**Done when:** on forks, a direct buy works on Base, Arbitrum and BNB (18 decimals); Trails is tested for real in Gate B.

### Phase 11 (ENS): wrapped, unwrapped and v2

1. ERC1155 listing and buying for wrapped ENS and ENSv2 (item type 3, `balanceOf` ownership).
2. Messages for a wrapped name with `CANNOT_TRANSFER` burned and for an ENSv2 listing ended by a changed token id (backend MC-17), wording first.
3. Ethereum gas notes for approval, cancel and buy, wording first; designer question if Figma stays silent.

**Done when:** on an Ethereum fork, one name of each ENS kind lists and fills, and the two refusals show.

### Phase 12 (C7, C9, Q13): providers, filters and claim control

1. Provider maps in `helpers/chaincurrency/chaincurrency.ts` keyed by the backend's provider names; SPACE ID and Freename logos.
2. Chain filters (marketplace, My Domains, watchlist) built from the config, using the drawn All Chain filter; `ChainBadge` for every chain.
3. C9: the buy receipt for collections with `needsClaimControl` (SPACE ID .arb, .bnb, unwrapped ENS) tells the buyer to claim control and links to the webui manage page (W5), wording first.
4. Q13: Profile's Default network becomes whatever Mohit sir decides (default: the preselected chain filter).
5. Freename: ready in the maps, not tested until switched on.

**Done when:** filters and badges show only configured chains; the claim message shows for exactly three collections; light and dark checked.

### Phase 13: Gate B, every collection on uat, then the PR

With Guru's branch on uat and each chain switched on: for every collection, list single and bulk, buy directly, buy through Trails (one real buy per chain), delist on chain, and transfer away to see the listing end. Plus the requirements' acceptance list: a BNB listing round trips with 18 decimals; a SPACE ID name inside the expiry buffer can't be listed; the webui List link opens the right name on the right chain; wrapped, unwrapped and v2 ENS list and fill; a burned `CANNOT_TRANSFER` name is refused; an ENSv2 id change ends the listing. Then rebase on uat, run every check, and write the PR description (no Claude attribution).

## 5. Backend shapes (from `feature/multichain_sprints`, not on uat yet)

### 5.1 Config, `GET /marketplacev2/config` (MC-05)

Public, cacheable, usual `Response` envelope. Full sample with real addresses: the webui guide, step 1, and the backend's `config/registry/registry.example.json`.

```ts
interface MarketplaceConfigChain { chainId: number; name: string; seaportAddress: string; conduitKey: string; feeBps: number; feeRecipient: string; explorerUrl: string; currency: { token: string; symbol: string; decimals: number } }
interface MarketplaceConfigCollection { chainId: number; contract: string; provider: string; standard: 'ERC721' | 'ERC1155'; itemType: 2 | 3; tlds: string[]; expires: boolean; graceDays: number; needsClaimControl: boolean }
interface MarketplaceConfigListing { minDaysBeforeExpiry: number; endBufferDays: number; durationsDays: number[]; maxBulkOrders: number }
interface MarketplaceConfigResponse { version: string; chains: MarketplaceConfigChain[]; collections: MarketplaceConfigCollection[]; listing: MarketplaceConfigListing }
```

Until a chain is switched on, the live reply lists only Polygon UD (gap 13). Refetch only when `version` changes.

### 5.2 Orders and amounts (MC-06, MC-18)

`priceAmount`, `feeAmount`, `sellerAmount` (strings in the currency's smallest unit) and `priceUsd` (string, 6 decimal places). The old `priceUsdt`, `feeUsdt`, `sellerUsdt` stay as aliases until MC-23. Order lists and My Domains take `chainId` and `provider` filters and sort by `priceUsd`; the account summary is per currency. Confirm with Guru where `currencyDecimals` sits on each reply (phase 5).

### 5.3 Create order (MC-13 to MC-17)

`CreateOrderDto.chainId` optional today (missing means Polygon). MC-23 makes it required on single create, but Guru's runbook only switches that on after the frontend sends it everywhere or prod logs show no defaulted creates for 7 days; we send it from phase 2. New rejection codes: `CHAIN_NOT_SUPPORTED`, `COLLECTION_NOT_SUPPORTED`, `CURRENCY_NOT_SUPPORTED`, `NAME_EXPIRES_TOO_SOON`, plus the ENS fuse and stale id messages from MC-17.

### 5.4 Domain detail (MC-19, MC-20)

`GET /domain/detail` and `GET /domain/detail/marketplace` (our `DOMAIN_DETAIL_API_FOR_SELLER`) gain `chainId` (number or null) and `listing` (`{ status: 'listed' | 'cancel_pending' | 'not_listed', priceAmount, priceUsd, currencySymbol, chainId, orderHash }` or null; **null means unknown**). `POST /marketplacev2/orders/listing-status/sync` stays, limited per user.

## 6. Files (planned)

New: `types/marketplace/config.ts`, `data/marketplace/marketplaceConfig.ts`, a config endpoint in `core/redux`, `hooks/marketplace/useMarketplaceConfig.ts`, `helpers/marketplace/config.ts`, `helpers/marketplace/listingKey.ts`, `helpers/token-format/units.ts`, `config/appKit.ts`, `core/services/my-domains/listingOrder.service.ts`, `helpers/my-domains/listingErrors.ts`, `hooks/my-domains/useListingFlowActions.ts` (moved), `scripts/multichain-forks/`.

Changed (main ones): `lib/marketplace-order-client.ts`, `lib/seaport-order-builder-v5.ts`, `constants/nftContracts.ts`, the 21 `DEFAULTS` readers, the 16 decimal files, the seven AppKit places, `pages/seller-hub/my-domains/index.tsx`, `helpers/chaincurrency/chaincurrency.ts`, `data/marketplace/domains.ts`, the buy flow and Trails services.

The file changes page keeps the exact list per phase.

## 7. Open questions (default used until answered)

| # | Question | Default meanwhile | Blocks |
|---|---|---|---|
| Q3 | Guru's sprint plan and the uat date | Not asked (27 Nov): recheck his branch at the start of each phase | Gate A second run, phases 9 to 13 testing |
| Q4 | Test names, gas and per chain RPC budget | Forks only; asked after the build phases (27 Nov) | Gate B |
| Q7 | Dedicated RPC URLs per chain | Public RPCs with retry; not blocking | Launch reliability only |
| Q8 | Price display wording | USD everywhere, token only in wallet steps and receipts | Phase 5 wording |
| Q10 | Trails per chain on the backend | **Answered 30 Nov (Mohit sir):** set aside for now; any chain's name is bought directly with stablecoin; Trails stays Polygon only | Phase 10 Trails part not built |
| Q12 | UD expiry checked per name on the backend | Our drawer keeps checking `expiryOf` | Nothing for us |
| Q13 | Meaning of Profile's Default network | Preselected chain filter | Phase 12 item 4 |
| Q14 | Keep the live test networks (Sepolia, Arbitrum Sepolia, BNB testnet) in the wallet? Phase 3 removed all six testnets; not in Mohit sir's C2 (added 30 Nov, the user asks him on 1 Dec) | Removed | Two line change in `src/config/wagmi.ts` and `src/config/appKit.ts` |
| Q15 | UD names on Base end in `.u` on chain (backend tests use `gurugracias.u`); the guide and `MOCK_CONFIG_FULL` say `.ud`. Which is right? (found 1 Dec in phase 8) | `.ud` in the mock until answered | Phase 9 UD Base listing |
| Q16 | The single listing price field and the "lowest price" message say "USDT" on every chain; a Base listing is in USDC. Show the chain's own coin (Polygon would then read "USDT0")? (found 1 Dec in phase 9, tied to Q8) | **Answered 1 Dec (user):** keep "USDT" for now | Nothing |
| Designer | Claim control, ENS refusals, several approvals, Ethereum gas; also (1 Dec) the remaining "small network fee" lines on Ethereum (approval waiting screen, success notes) | Approved wording mockups in our existing components | Phases 9, 11, 12 polish |

## 8. Paste ready prompts, one per phase

Start a fresh Claude session per phase with the prompt below.

**Phase 0**
> Read `dev-docs/multichain/multichain-plan.md` (§1 to §4) and `multichain-review.html`. Do phase 0. First create `multichain-progress.html`, `multichain-file-changes.html` and `multichain-flow-explained.html` in the same style as the bulk listing v2 pages, plus `dev-docs/multichain/wording/`. Then guide me through the baseline checks on today's uat one at a time and fill the baseline table with what I report. Then draft the messages to Guru and to Mohit sir listed in phase 0 item 2, in plain words, for me to edit and send. No code.

**Phase 1**
> Read the plan §3 and phase 1, and CLAUDE.md §8. On `multichain-frontend`, move `signAndPostListingOrder` to `src/core/services/my-domains/listingOrder.service.ts`, `classifyListingError` and `LOGIN_EXPIRED_TEXT` to `src/helpers/my-domains/listingErrors.ts`, and `useListingFlowActions.ts` to `src/hooks/my-domains/`. Change only locations and imports, no behaviour. Update CLAUDE.md §8's outstanding list and the layering cleanup plan. Run tsc, vitest, eslint and the §8 greps, then guide me through single list and bulk list on 2 names on 3002. Log the phase and update the file changes and flow pages.

**Phase 2**
> Read the plan phase 2 and §5.1, and the webui guide's step 1. Add the config types, the mock (Polygon only by default, full launch config behind `NEXT_PUBLIC_MARKETPLACE_CONFIG_MOCK=full`), the RTK Query endpoint with the 404 fallback, `useMarketplaceConfig` and the pure lookup helpers with tests. Then replace every `DEFAULTS` reader for chain, contract, currency and fee with lookups, fee maths and listing rules from the config. Values must stay identical. Show me the grep counts before and after, run all checks, and guide me through single list, bulk list and buy on 3002 against the phase 0 baseline. Log the phase.

**Phase 3**
> Read the plan phase 3. Add `getReadProvider(chainId)` with the same ordered retry and timeout as `getPolygonReadProvider` and RPC lists per chain, replace every Polygon provider call, and fold the seven `createAppKit` calls into one shared setup in `src/config/appKit.ts` with the five mainnets (and Solana where link wallet needs it), dropping dead test networks. In `src/component` change only imports. Run all checks and guide me through wallet connect, sign up, link wallet, single list, bulk list and buy on 3002. Log the phase.

**Phase 4**
> Read the plan phase 4 and the requirements' C3. Make the order builder, bulk tree, order hash and Trails order checks take chainId, item type, currency token and decimals. Write a one off script (outside the app) that produces fixtures with the backend's `@endlessdomains/order-builder` 0.3.0 for a Base ERC721 USDC order, a BNB 18 decimal order, an Ethereum ERC1155 order and a bulk tree of 4 on Base; save them as JSON and test that ours match exactly. Existing Polygon tests must pass unchanged. Log the phase.

**Phase 5**
> Read the plan phase 5 and §5.2. Add the exact unit helpers in `src/helpers/token-format/units.ts` with tests for 6 and 18 decimals, then sweep the 16 files listed, reading the new amount fields with fallback to `priceUsdt`, and filtering and sorting on `priceUsd`. Show me any wording change as a mockup first. Run all checks and guide me through prices on the marketplace, My Domains, watchlist, history and Profile against the baseline. Log the phase.

**Phase 6**
> Read the plan phase 6 and §5.4. Add `chainId` and `tokenContract` to the row types, one `listingKey` helper for row ids, bulk selection and the watchlist key, and stop forcing Polygon in the files listed (fallback 137). Build chain objects from the config and stop treating Freename as a chain. Run all checks and the forced 137 grep, then guide me through bulk selection, watchlist and history on 3002. Log the phase.

**Phase 7**
> Read the plan phase 7. Guide me through every baseline check from phase 0 on 3002 against uat, one at a time, and record each result next to the baseline in the testing log. List any difference and fix it before calling the gate passed. Tell me if Guru's branch is on uat yet (fetch the backend, read only); if it is, repeat the run. Log the gate.

**Phase 8**
> Read the plan phase 8 and Guru's MC-21 fork helpers in the backend repo (read only). Create `scripts/multichain-forks/` with a script per chain that starts an anvil fork, impersonates holders to give my test wallet one name per collection plus stablecoin and gas, and a README for starting a fork, adding it to MetaMask and pointing the dev server at it. Then draft the test names and gas budget list for Mohit sir. Guide me through listing a UD Base name on a local Base fork. Log the phase.

**Phase 9**
> Read the plan phase 9, §5.3 and review gaps 3, 4, 5 and 12. Make single and bulk listing switch to the name's chain, build approval contracts from the config, read expiry per provider (confirm each contract's expiry function on a fork first), send chainId on create, show the new rejection codes per name, cancel on the order's chain, and accept `?list=&chainId=` in the deep link. Show me all wording first. Run all checks, then guide me through listing and delisting a UD Base, SPACE ID .arb and SPACE ID .bnb name on forks, and a Polygon regression. Log the phase.

**Phase 10**
> Read the plan phase 10. Make the buy flow read allowance and balance in the listing's currency on its chain and fill on that chain's Seaport, with receipts and explorer links per chain. Prepare the Trails destination per chain behind a check that the backend allows it. Run all checks and guide me through direct buys on Base, Arbitrum and BNB forks (18 decimals) and a Polygon buy and Trails buy. Log the phase.

**Phase 11**
> Read the plan phase 11 and the requirements' ENS traps. Add ERC1155 listing and buying for wrapped ENS and ENSv2 with balanceOf ownership, the CANNOT_TRANSFER and changed id messages, and Ethereum gas notes. Show me all wording first. Guide me through one name of each ENS kind on an Ethereum fork, including both refusals. Log the phase.

**Phase 12**
> Read the plan phase 12 and the webui guide's step 5. Key the provider maps on the backend's provider names, build chain filters and badges from the config using the drawn All Chain filter, add the claim control message and link on receipts for collections with needsClaimControl, and apply Mohit sir's answer to Q13 for Profile's Default network. Show me all wording first. Light and dark, phone, tablet and desktop. Log the phase.

**Phase 13**
> Read the plan phase 13 and the requirements' acceptance criteria. With the backend on uat, guide me through every flow on every switched on collection one at a time, including one real Trails buy per chain, and log each result. Then rebase on uat, run every check and the plan §3 greps, and prepare the PR description (no Claude attribution).
