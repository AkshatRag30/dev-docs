# Trails on Every Chain: Frontend Plan

Source: Mohit sir's "Trails on Every Chain: Backend and Frontend Requirements" (7 pages, frontend tickets TF1 to TF8).
Written 8 Dec 2026. Code comments cite this file as "trails every chain plan §N".
Status: plan approved 9 Dec 2026. Work happens on `feature/take-control` (user, 9 Dec: "work on this branch only"; Q1 answered). Phase 0 wording approved 9 Dec (A to G). Phase 1 done 9 Dec. Phase 2 done 10 Dec. Phase 3 done 10 Dec. Phase 4 done 10 Dec; phase 5 needs nothing new. Backend live on stage 11 Dec; phase 6 in progress. Log: `trails-every-chain-progress.html`.

---

## 1. Context

Paying with Trails (any token, from any chain) works today only for Polygon listings. The requirements open it for Base, Arbitrum, BNB Chain and Ethereum too, all four at once, to every buyer, with a per chain switch on the server as a kill switch. Trails already supports all five chains; the blocker is our code assuming Polygon.

**One rule runs through the whole frontend part:** wherever the code assumes Polygon (chain 137, its stablecoin, 6 decimals), use the listing's own chain, coin and decimals, which the backend will send.

**Most of the work is backend** (TB1 to TB12). Our part depends on four additive API changes (§4). Every phase below is written to **fall back to today's Polygon behaviour when a new field is missing**, so our side can ship before or after the backend without breaking anything, and switches on by itself once the backend sends the new fields.

### 1.1 What the code does today (checked 8 Dec on `feature/take-control`, same as uat `89094e3`)

| Place | Today | Ticket |
|---|---|---|
| `useBuyFlowActions.ts:174` | `trailsChain = listedChain !== undefined && buyChainId === primary.chain.chainId`: Trails only for the primary chain (Polygon) | TF1 |
| `BuyFlowModal.tsx:365` | `trailsAvailable = trailsChain && isTrailsAvailable(TRAILS_CONFIG, trails.serverConfig, priceUsd)` | TF1 |
| `helpers/trails/checkoutGate.ts:6` | `TRAILS_DECIMALS = POLYGON_UD_CONTEXT…decimals`; compares the price with `minPriceUsdt` / `maxPriceUsdt` in Polygon minor units | TF4 |
| `trails/TrailsWidgetLoader/TrailsWidget.tsx:11, 51` | Turns `destination.amount` into a decimal string with Polygon's decimals. A BNB checkout (18 decimals) would be wrong by 10¹² | TF2 |
| `helpers/trails/usdtAmount.ts:7` | `usdtFromMinorUnits` uses Polygon's decimals; used by the refund toast (`trailsOutcomeToast.ts:26`) and the refund screen (`BuyFlowModal.tsx:1026`) | TF3 |
| `types/trails/checkout.ts:117` | `refund: { chainId: 137; … }`, no `decimals` or `symbol`; `destination` (line 102) has no `decimals` or `symbol` | TF5 |
| `types/trails/config.ts` | `TrailsServerConfig` has `minPriceUsdt`, `maxPriceUsdt`, no `chains`, no USD names | TF5 |
| `types/trails/checkout.ts` `StoredCheckout.amount`, `CheckoutLabel.amount`, `CheckoutListItem.amount` | "USDT minor units", no decimals: used to show amounts after a reload and on /history | TF3 |
| `data/trails/copy.ts:21` | Refund toast: "… USDT was refunded to your wallet on Polygon …" | TF6 |
| `BuyFlowModal.tsx:1007` | Progress subtext: "… buying the domain for you on Polygon …" | TF6 |
| `BuyFlowModal.tsx:1026` | Refund screen: "… refunded … USDT to your wallet on Polygon …" | TF6 |
| `WhatYouPaySection.tsx:57` | Explainer: "Trails turns your token into USDT and buys the domain for you on Polygon … refunded to your wallet on Polygon" | TF6 |
| `HistoryTrailsNotice` | To be read in phase 0 for Polygon or USDT wording | TF6 |
| `core/services/trails/browserCheckoutSource.ts:16` | The rollback path builds Polygon calls from `POLYGON_UD_CONTEXT` | TF8 |
| Take control panel (`feature/take-control`) | Already checks the buyer's ETH or BNB on the name's chain and shows "You need a little <coin> on <chain> to take control" | TF7 |

Also found in phase 0 (9 Dec): the Total row `WhatYouPaySection.tsx:43` and `TrailsPayStep.tsx:19` say USDT; four "buy with USDT from your wallet" notes (`BuyFlowModal.tsx` trails-expiring, trails-disabled, trails-price, trails-wallet); the refund link uses `txExplorerHref('polygon', …)` (`BuyFlowModal.tsx` trails-refunded, fixed in phase 3 with the refund's chain).

Not Trails, left alone: `BuyFlowModal.tsx:191` "Couldn't reach the Polygon network" belongs to the plain USDT path's RPC error (Q7).

---

## 2. Principles

1. **Polygon fallback everywhere.** A missing `chains`, `decimals`, `symbol`, `minPriceUsd` or `maxPriceUsd` means "behave exactly as today". So nothing changes for users until the backend ships, and Polygon keeps working for checkouts created before the backend's migration.
2. **TF1 is the safety catch.** Trails is offered for a chain only when the server lists it in `chains`. Even if our side ships first, no buyer can start a checkout on a chain the backend doesn't support yet.
3. **Read chain, coin and decimals from the checkout itself** (its `destination` or `refund`), never from the listing, once a checkout exists. The checkout is what Trails is actually paying into.
4. **No new numbers live in the frontend.** Per chain minimums come from the server's `chains`; we never hardcode 5 USD for Ethereum.
5. **Wording follows the chain and coin** through the existing helpers (`chainWording`, the display coin helpers), so "USDC on Base" and "USDT on BNB" come out right without per chain copy.

---

## 3. Layering (CLAUDE.md §8)

| Piece | Folder | Notes |
|---|---|---|
| New optional fields (`chains`, `minPriceUsd`, `maxPriceUsd`, `decimals`, `symbol`, `chainId: number`) | `src/types/trails/` | Optional, so today's replies still type check |
| Reading the per chain limits, the chain gate, amount conversion with a fallback | `src/helpers/trails/` (`checkoutGate.ts`, `usdtAmount.ts`) | Pure, unit tested, take the server reply and decimals as input |
| Reading `/config` and the checkout replies | `src/core/services/trails/trailsBackend.service.ts` | Unchanged calls; only the shapes widen |
| `trailsChain` | `useBuyFlowActions.ts` | Existing hook in a composite folder (a known item in §8); this changes one line, adds no new import of a hook |
| Wording | `src/data/trails/copy.ts` | Functions taking chain name and coin |

---

## 4. Backend dependency

The frontend tickets depend on these four API changes (requirements p. 4). Until they land on uat, each phase can be built and unit tested, but only Polygon can be tried on screen.

| API change | Used by | Before it lands |
|---|---|---|
| `GET /trails/config` → `chains: [{ chainId, minPriceUsd }]` | Phase 2 (TF1, TF4) | No `chains` → Trails stays Polygon only |
| `GET /trails/config` → `minPriceUsd`, `maxPriceUsd` (USD, 6 decimals) | Phase 2 (TF4) | Fall back to `minPriceUsdt`, `maxPriceUsdt` (same numbers on Polygon) |
| `POST /checkouts` → `destination { chainId, token, amount, decimals, symbol }` | Phase 3 (TF2), phase 4 (TF6) | No `decimals` → 6 (Polygon) |
| `GET /checkouts/:id` → `refund { chainId, token, amount, decimals, symbol, to }` | Phase 3 (TF3), phase 4 (TF6) | No `decimals` → 6; no chain other than 137 can occur |

Not mentioned in the requirements, needed for /history and the resume banner (Q3): whether `GET /checkouts` (the list) also gets `decimals` and `symbol` per item.

---

## 5. Phases

Each phase ends with a detailed entry in `dev-docs/trails/trails-every-chain-progress.html` (Built, Decisions, Checks, In plain words, Testing log: automated vs manual, who, env, result, gaps). Commit and push only when you say so. No Claude co author line.

### Phase 0: Wording mockup (approval gate)

**Goal.** Every Trails line that names Polygon or USDT, drawn for one Polygon, one BNB and one Ethereum example, for approval before code.

**Build.** `dev-docs/trails/wording/every-chain-wording.html`, a drawn mockup (light and dark), today vs after, for:
1. The refund toast (`copy.ts:21`): "<amount> <coin> was refunded to your wallet on <chain>, not converted back to your original token."
2. The refund screen (`BuyFlowModal.tsx:1026`).
3. The progress subtext (`BuyFlowModal.tsx:1007`): "… buying the domain for you on <chain> …".
4. The "What you pay" explainer (`WhatYouPaySection.tsx:57`): "Trails turns your token into <coin> and buys the domain for you on <chain> …".
5. `HistoryTrailsNotice` and anything else found by a full grep of Trails files for Polygon, USDT and POL.
6. The take control gas note after a Trails purchase on BNB (TF7), as it already reads.

Proposed lines marked as proposed; the chain and coin come from the existing helpers.

**Done when.** You approve the page.

### Phase 1: Types and parsing (TF5)

**Build.**
1. `types/trails/config.ts`: `TrailsServerConfig` gains optional `chains?: { chainId: number; minPriceUsd: string }[]`, `minPriceUsd?: string`, `maxPriceUsd?: string | null`. Old names stay (the backend keeps them one release).
2. `types/trails/checkout.ts`: `destination` gains optional `decimals?: number`, `symbol?: string`; `refund.chainId` becomes `number`, plus optional `decimals?`, `symbol?`. `StoredCheckout`, `CheckoutLabel`, `CheckoutListItem` gain optional `chainId?`, `decimals?`, `symbol?` so a saved checkout can be shown right after a reload.
3. Fix the comments that say "USDT minor units (6 decimals)".

**Checks.** tsc (every existing use still compiles because all fields are optional), vitest, eslint.

### Phase 2: The gate (TF1, TF4, TF8)

**Build.**
1. `helpers/trails/checkoutGate.ts`:
   1. `trailsChainOn(server, chainId)`: true when `server.chains` lists the chain; when `chains` is missing, true only for Polygon (today's rule).
   2. `trailsPriceRange(server, chainId)`: the minimum from that chain's entry in `chains`, else `minPriceUsd`, else `minPriceUsdt`; the maximum from `maxPriceUsd`, else `maxPriceUsdt`. All USD, 6 decimals.
   3. `isPriceInTrailsRange(priceUsd, range)`: compares the listing's **USD** price, never token units, so an 18 decimal coin can't break it.
   4. `isTrailsAvailable(config, server, priceUsd, chainId)`: today's rules plus `trailsChainOn` and the per chain range. When `config.source === 'browser'` and the chain isn't Polygon, false (TF8).
2. `useBuyFlowActions.ts:174`: `trailsChain` stops comparing with the primary chain; the chain decision moves into `isTrailsAvailable` with the listing's chain.
3. `BuyFlowModal.tsx:365`: passes the listing's chain id.

**Tests.** No `chains` → Polygon on, others off. `chains` with Base → Base on. Ethereum with `minPriceUsd` 5: 4.99 off, 5 on. Another chain at 0.10: 1 USD on. Above the maximum: off on every chain. Old names only → same answers as today. Browser source + Base → off; browser + Polygon → on.

### Phase 3: Amounts (TF2, TF3)

**Build.**
1. `helpers/trails/usdtAmount.ts`: `trailsAmountToNumber(minorUnits, decimals?)` with Polygon's decimals as the fallback; keep `usdtFromMinorUnits` as a thin wrapper until every caller moves, then remove it.
2. `TrailsWidget.tsx:51`: `unitsToDecimalString(destination.amount, destination.decimals ?? POLYGON_DECIMALS)`.
3. Refund toast and refund screen: use `refund.decimals`.
4. Saving a checkout (`checkoutStore.service.ts`, the tracker): store `chainId`, `decimals`, `symbol` from `destination`, so a reload or the /history banner shows the right amount and coin. Old saved checkouts without them read as Polygon.

**Tests.** A BNB fixture: `amount` "150000000000000000" with 18 decimals → 0.15, and the widget string "0.15"; the same amount with no `decimals` would be wrong, which is exactly what the fallback must never meet on BNB (it can't, since the server always sends `decimals` for non Polygon checkouts). Polygon "250000" with and without `decimals` → 0.25.

### Phase 4: Wording (TF6)

**Build.** The approved phase 0 lines: `copy.ts` functions take chain name and coin; the four places in §1.1 pass them from the checkout (`refund.chainId`, `refund.symbol`, `destination.chainId`, `destination.symbol`) through `chainWording` and the display coin helpers. Before a checkout exists (the explainer), from the listing's chain. A wording test locks each line, as on take control.

### Phase 5: Take control after a Trails purchase (TF7)

**Mostly done on `feature/take-control`.** A Trails purchase ends on the same Bought screen (`BuyFlowModal.tsx:354`), where the take control panel already checks the buyer's native coin and shows the approved gas note.

**Build.** Nothing new beyond confirming it once both branches are together (Q1). **Correction to send to Mohit sir:** TF7 and acceptance check 10 say ENS v1 **and SPACE ID** need reclaim; the 8 Dec purchase test proved SPACE ID doesn't (its registrar moves the manager in the sale). After a Trails purchase: ENS v1 → Take control; SPACE ID → Point to my wallet when it points elsewhere.

### Phase 6: Verification

1. Automated: tsc, vitest, eslint, §8 greps, `layer_audit.py`. No `next build` (our rule); you check on the dev server on 3002.
2. **Before the backend lands (Polygon only, by you on 3002 against uat):** a Polygon Trails purchase end to end exactly as before; resume after reload; a forced refund toast; a non Polygon listing shows no Trails option; with `NEXT_PUBLIC_TRAILS_SOURCE=browser`, Polygon still works.
3. **After the backend's API changes are on uat**, the requirements' frontend facing acceptance checks: a cross chain and a same chain purchase on each chain; the BNB amount right in the drawer and receipt; a forced refund names the right chain, coin and amount; a chain switched off hides Trails; Ethereum under 5 USD hides it, 1 USD elsewhere offers it, above the maximum hides it everywhere; old Polygon checkouts still show right.

---

## 6. Open questions

| # | Question | For | Blocks |
|---|---|---|---|
| Q1 | **Answered 9 Dec:** on `feature/take-control`, no new branch | You | Nothing |
| Q2 | When will the backend's API changes (and TB1 to TB4) reach uat, and who on the backend? | Guru, Mohit sir | Phase 6 part 3 |
| Q3 | Does the checkout **list** (`GET /trails/checkouts`, used by /history and resume) also get `chainId`, `decimals`, `symbol` per item? The requirements only name `POST /checkouts` and `GET /checkouts/:id` | Guru | Phase 3 for /history |
| Q4 | Does `chains` include Polygon itself (assumed yes), so Polygon can be switched off too? | Guru | Phase 2 |
| Q5 | Does `available` (who may use Trails) stay one global answer, or become per chain? | Guru | Phase 2 |
| Q6 | **Done 11 Dec:** the SPACE ID correction (point only, no reclaim) was sent to Mohit sir by the user | Mohit sir | Nothing |
| Q7 | "Couldn't reach the Polygon network" (`BuyFlowModal.tsx:191`) on the plain USDT path: in scope here, or separate? | You | Nothing |

---

## 7. Rules that apply

CLAUDE.md §4 (no `<img>`, `<a>`, `!important`, fragments in maps, inline style for states), §7 dark mode (any touched screen checked in both themes, three widths), §8 layering. New wording shown as a visual page first. Detailed progress log per phase with a Testing log. Never edit the backend. No commits until you say so.

---

## 8. Phase prompts (paste into a new session)

**Phase 0.** "Read dev-docs/trails/trails-every-chain-frontend-plan.md. Do phase 0: grep every Trails file for Polygon, USDT and POL wording, then build the wording page per §5 phase 0. Don't touch src."

**Phase 1.** "Read the trails every chain plan. Do phase 1 (types, all new fields optional) on the agreed branch. Run tsc, vitest, eslint. Log the phase in trails-every-chain-progress.html. Don't commit."

**Phase 2.** "Read the plan. Do phase 2: the chain gate and USD price range in checkoutGate.ts with the §2 Polygon fallback, the trailsChain change, and TF8. Write the tests listed in §5 phase 2. Log it. Don't commit."

**Phase 3.** "Read the plan. Do phase 3: amounts with decimals and the Polygon fallback, the widget, the refund toast and screen, and storing chain, decimals and symbol with saved checkouts. Include the BNB 18 decimal test. Log it. Don't commit."

**Phase 4.** "Read the plan and the approved wording page. Do phase 4: the wording, from the checkout's chain and coin, locked by tests. Log it. Don't commit."

**Phase 6.** "Read the plan. Run every automated check, then walk me through the Polygon regression on 3002, and the per chain checks once the backend is on uat, recording each in the Testing log."
