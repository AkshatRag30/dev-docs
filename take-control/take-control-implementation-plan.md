# Take Control: Implementation Plan

Brief: `dev-docs/take-control/take-control-brief.pdf` (Mohit sir, 8 pages). Session context: `dev-docs/take-control/take-control-context.md`.
Branch: `feature/take-control`, created 8 Dec 2026 off `origin/uat` at `89094e3` (Merged in multichain-frontend, PR #246). uat already holds every multichain commit, so nothing from multichain is missing.
Written 8 Dec 2026. Code comments cite this file as "take control plan §N".
Status: plan approved 8 Dec (hook signature and gas margin kept as written). Phase 0 wording approved 8 Dec. Phase 1 done 8 Dec (not committed). Phase 2 done 8 Dec (not committed; service checked live, read only). Phase 3 done 8 Dec (not committed; user checked the preview on 3002); preview `/design-preview/take-control` kept until phase 4 is done. Phase 4 built 8 Dec (overflow fix after the user's screenshot). Phase 5 built 8 Dec. Phases 4 and 5 are tested together by one purchase (user, 8 Dec); not committed. Phase 6 (My Domains, ENS v1 badge) built 8 Dec, not committed. ENS v1 not testable live yet: no ENS v1 listing on uat. Progress log: `dev-docs/take-control/take-control-progress.html`.

---

> **Changed 8 Dec after the user's guruprasad.bnb purchase (progress log, "SPACE ID finding"):** SPACE ID .bnb and .arb registrars move the manager to the buyer inside every sale, so only ENS v1 needs Take control. Decision (user, 8 Dec): ENS v1 as in the brief; SPACE ID gets only "Point to my wallet" after a purchase (Bought screen, receipt) when its address record points elsewhere; no My Domains badge for SPACE ID. Wording approved 8 Dec (`wording/spaceid-wording.html`, A to E) and built the same day (progress log, phase 4b). Where this file still says "ENS v1, .bnb and .arb need reclaim", read it with this note.

## 1. Context

Unwrapped ENS v1 `.eth`, SPACE ID `.bnb` and SPACE ID `.arb` names have two owners. The **NFT holder** lives in the registrar (the collection contract). The **manager** lives in the registry and decides the resolver and records, including the address the name points to. A Seaport sale moves only the NFT. After a purchase the seller is still the manager, so the name still points at the seller and the seller can still change its records. Anyone who sends funds to the name can end up paying the seller.

The buyer fixes this with one transaction, `reclaim(tokenId, buyer)` on the collection contract, and optionally a second one, `setAddr(node, buyer)` on the resolver. Today the marketplace never tells them.

UD, wrapped ENS (NameWrapper) and ENSv2 names have no split. Nothing in this plan changes anything for them.

### 1.1 What already exists (verified 8 Dec on this branch)

| Where | State |
|---|---|
| `src/types/marketplace/config.ts:42` | `MarketplaceCollection.needsClaimControl: boolean` exists. Nothing reads it. |
| `src/data/marketplace/marketplaceConfig.ts:93-95` | Mock config sets it true for SPACEID_ARB, SPACEID_BNB, ENS_V1. Real values come from `GET /marketplacev2/config`. |
| `src/types/Domain.ts:138` | `MarketplaceRecentTransactionRow` has `chainId`, `domainName`, `tld`, `tokenId`, `tokenContract`, `buyer`, `seller`, but no `needsClaimControl`. The receipt API already sends it. |
| `AfterYouBuySection.tsx:18` | Hardcodes "Ownership: transfers on chain instantly" for every name. Props are only `sellerAddress`, `expiresAt`. |
| `BuyFlowModal.tsx:850-875` | Success step: heading "`<name>` is yours", summary rows You paid and Transaction, footer View Receipt (primary) and Keep browsing (secondary). |
| `pages/receipt/[orderHash].tsx` | Uses `useTransactionReceipt` and `useMarketplaceConfig`, draws `OrderHeaderCard`, `OrderReceiptCard`, `OrderTimelineCard`, `OrderNextStepsCard`. |
| `src/hooks/my-domains/useMyDomainsData.ts:141-173` | Each row already carries `tokenId` and `listingTarget` (`chainId`, `tokenContract`), plus `domainName` and `tld`, so the full name for the namehash can be rebuilt. |
| `src/helpers/marketplace/config.ts` | `collectionFor` (line 15), `listingContextFor` (19), `chainWording` (82, gives the gas coin name), `explorerTxUrl` (157). |
| `src/lib/read-providers.ts:118` | `getReadProvider(chainId)`, a `StaticJsonRpcProvider` per chain. |
| `src/core/services/marketplace/chainExpiry.service.ts` | Multicall3 at `0xcA11bde05977b3631167028862bE2a173976CA11` with `aggregate3`. This is the pattern for the batched My Domains check. |
| `useBuyFlowActions.ts:153-180` | The chain switch pattern: wagmi `useAccount` and `useSwitchChain`, `switchChainAsync({ chainId })`, then a signer from the injected provider with a chain id check before sending. |

### 1.2 Contracts

| Collection | Chain | Collection contract (reclaim, ownerOf) | Registry (reads only) | Reclaim gas |
|---|---|---|---|---|
| ENS_V1 | Ethereum (1) | `0x57f1887a8BF19b14fC0dF6Fd9B2acc9Af147eA85` | `0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e` | about 46,300 |
| SPACEID_BNB | BNB Chain (56) | `0xE3b1D32e43Ce8d658368e2CBFF95D57Ef39Be8a6` | `0x08CEd32a7f3eeC915Ba84415e9C07a7286977956` | about 42,600 |
| SPACEID_ARB | Arbitrum (42161) | `0x5d482D501b369F5bA034DEC5c5fb7A50d2D6Ca20` | `0x4a067EE58e73ac5E4a43722E008DFdf65B2bF348` | about 42,800 |

The collection contract is the one the listing already uses, so it comes from config. Registry addresses are not in `/config` yet, so they live in a small frontend map (§3, Q1).

| Contract | Function | Selector | Use |
|---|---|---|---|
| Collection | `reclaim(uint256 id, address owner)` | `0x28ed4f6c` | Makes `owner` the manager. Only the NFT holder or an approved operator may call it. |
| Collection | `ownerOf(uint256 id)` | ERC721 | Confirms the connected wallet holds the NFT. |
| Registry | `owner(bytes32 node)` | `0x02571be3` | Current manager. |
| Registry | `resolver(bytes32 node)` | `0x0178b8bf` | Resolver holding the address record. |
| Resolver | `addr(bytes32 node)` | `0x3b3b57de` | Current address record. |
| Resolver | `setAddr(bytes32 node, address a)` | `0xd5fa2b00` | Points the name at the buyer. Works only once the buyer is manager. |

`id` is the `tokenId` already on the listing, receipt and My Domains row. `node` is `ethers.utils.namehash(fullName)`; it works the same for `.bnb` and `.arb`.

For ENS after the v2 cutover, writes still go to the resolver set in the **v1 registry** (what `resolver(node)` above returns). Never send `setAddr` to the resolver the universal resolver reports.

---

## 2. The flow

One shared hook, `useClaimControl`, and one composite, `TakeControlPanel`, used on every surface.

### 2.1 Eligibility (reads only, through `getReadProvider(chainId)`)

Show the panel only when all three hold:

| Check | Rule | Source |
|---|---|---|
| (a) | The collection's `needsClaimControl` is true | `collectionFor(config, chainId, tokenContract)` |
| (b) | `ownerOf(tokenId)` equals the connected wallet | collection contract |
| (c) | `owner(namehash(name))` does **not** equal the connected wallet | registry |

Check (c) is the real signal. If the buyer already reclaimed, here or anywhere else, the panel hides on its own. Address comparisons are case insensitive (both sides lowercased), per the normalize both sides rule.

### 2.2 States of the panel

| State | When | What the panel shows |
|---|---|---|
| `checking` | Reads in flight | Nothing, or a quiet skeleton on the receipt (decided in phase 3) |
| `hidden` | (a), (b) or (c) fails, or a read failed | Nothing. A failed read never shows an error; it just hides |
| `wrongWallet` | Receipt only: viewer is not the buyer | "Connect the wallet that bought this name" |
| `wrongChain` | Wallet on another chain | Button reads "Switch to `<chain>`"; nothing is sent until the switch succeeds |
| `lowGas` | Native balance < gas estimate × gas price × safety margin | Button disabled, "You need a little `<ETH or BNB>` on `<chain>` to take control" |
| `ready` | Eligible, right chain, enough gas | Step 1 copy, Take control and Later |
| `pending` | reclaim or setAddr sent, waiting | Pending line plus explorer link (`explorerTxUrl`); button disabled, no second send |
| `pointReady` | reclaim confirmed, `addr(node)` is not the wallet, resolver set, `setAddr` gas estimate passes | Step 2 copy, Point to my wallet and Later |
| `pointUnsupported` | Resolver is zero, or `setAddr` gas estimate fails | "You now control this name. Set its records in the ENS or SPACE ID app." with a link |
| `done` | reclaim confirmed and `addr(node)` equals the wallet | "You control `<name>` and it points to your wallet." Then hides on the next check |

A wallet reject returns to the previous state with the button live and no error screen. A transaction that reverts or a read that fails after sending shows one short retry line, not a full error step.

Both steps are skippable. They stay offered on the receipt and in My Domains for as long as (c) holds.

---

## 3. Layering (CLAUDE.md §8)

| Piece | Folder | Notes |
|---|---|---|
| Registry map keyed by provider, ABI fragments | `src/data/marketplace/claimControl.ts` | Static constants only |
| Types (`ClaimControlState`, `ClaimControlReads`, `ClaimControlEligibility`) | `src/types/marketplace/claimControl.ts` | Never inside the hook or component |
| Pure helpers: `claimControlEligibility(reads)`, `claimControlNode(name, tld)`, `hasEnoughGas(...)`, `claimControlStep(...)` | `src/helpers/marketplace/claimControl.ts` | Take read results in, return a decision. No network, no React. Unit tested |
| On chain reads (single and batched via Multicall3) | `src/core/services/marketplace/claimControl.service.ts` | Same shape as `chainExpiry.service.ts`; only `core` talks to the chain |
| `useClaimControl` (one name) and `useClaimControlBatch` (My Domains rows) | `src/hooks/marketplace/` | Fetch, hold state, switch chain, send transactions |
| `TakeControlPanel` | `src/design-system/composites/marketplace/take-control/TakeControlPanel/` | Draws only: state and callbacks through props. Added to the marketplace barrel |
| Wiring | `BuyFlowModal` success step, `pages/receipt/[orderHash].tsx`, My Domains page | Hook called where the data is wired |

`useBuyFlowActions.ts` sits inside a composite folder today (an existing layering issue). The new hook copies its chain switch pattern rather than importing from there, so this feature adds no new violation.

`BuyFlowModal` already calls hooks through `useBuyFlowActions`. Calling `useClaimControl` for the success step's own Take control button fits the allowed exception "an action hook owned by one button" (§8 exception 1). That's noted in the code comment.

---

## 4. Phases

Each phase ends with a detailed entry in `dev-docs/take-control/take-control-progress.html` (Built, Decisions, Checks, In plain words, Testing log table: automated vs manual, who, env, result, gaps). Commit and push only when you say so. No Claude co author line.

### Phase 0: Wording mockup (approval gate for copy)

**Goal.** Every new string drawn as it will look, so you and Mohit sir approve copy before it's wired.

**Build.** `dev-docs/take-control/wording/phase0-wording.html` (built and approved 8 Dec, A to F as drawn), a drawn mockup page (light and dark, mobile and desktop) with these frames:

1. Review step "After you buy": the swapped Ownership row "the name moves to you instantly, then one more step gives you full control" and the new note "ENS v1 and SPACE ID names need one small extra transaction after purchase to make you the manager. Until then the seller can still change where the name points."
2. Bought screen: heading "`<name>` is yours", summary card, then the panel "One more step: take control. This makes you the manager of `<name>`, so only you can change where it points. Costs a small gas fee in `<ETH or BNB>`." with Take control and Later.
3. Panel states: wrong chain, low gas, pending with explorer link, step 2 "Point to your wallet", step 2 unsupported fallback, done.
4. Receipt: the panel in place, and the wrong wallet line.
5. My Domains: the Needs control badge on a row and a card, the tooltip "You hold this name but the previous owner still manages it. Take control to fix this.", and the Take control row action.

Unclear copy (step 2 body text, pending line, retry line) is marked as **proposed** on the page.

**Done when.** You approve the page or send changes.

### Phase 1: Data, types and pure helpers

**Build.**
1. `src/data/marketplace/claimControl.ts`: `CLAIM_CONTROL_REGISTRY` keyed by provider (`ENS_V1`, `SPACEID_BNB`, `SPACEID_ARB`) with the registry addresses from §1.2; ABI fragments for collection, registry and resolver; `ZERO_ADDRESS`; gas safety margin constant; app links per provider (Q4).
2. `src/types/marketplace/claimControl.ts`: the reads shape, eligibility result (`eligible` plus `reason`: `notFlagged`, `notHolder`, `alreadyManager`, `readFailed`), and the panel state union from §2.2.
3. `src/types/Domain.ts`: add `needsClaimControl?: boolean` to `MarketplaceRecentTransactionRow`.
4. `src/helpers/marketplace/claimControl.ts`: `claimControlFullName(domainName, tld)` (same label logic as `orderDetails.ts` `splitDomainName`), `claimControlNode(fullName)`, `claimControlEligibility({ flagged, nftHolder, manager, wallet })`, `hasEnoughGas({ balance, gasEstimate, gasPrice, margin })`, `nextClaimControlStep({ manager, wallet, resolver, addr, setAddrEstimateOk })`.

**Tests** (`claimControl.test.ts`, vitest):
1. Check (a): an unflagged collection is never eligible.
2. Check (b): a wallet that isn't the NFT holder is not eligible; vitalik.eth with the wallet mocked as NFT holder `0x220866B1A2219f40e72f5c628B65D54268cA3A9D` and manager `0xd8dA…6045` is eligible.
3. Check (c): wallet equals manager is not eligible, with mixed case addresses.
4. Namehash: `.eth`, `.bnb`, `.arb` give the expected nodes; a domainName that already includes the extension isn't doubled.
5. Gas: exactly enough, short by one wei, zero balance.
6. Step 2 routing: addr already the wallet → done; zero resolver → unsupported; estimate failed → unsupported; otherwise pointReady.

**Checks.** tsc, vitest, eslint, the §8 greps.

### Phase 2: Service and hook

**Build.**
1. `src/core/services/marketplace/claimControl.service.ts`: `readClaimControl(chainId, collection, registry, tokenId, node)` returning `nftHolder`, `manager`, `resolver`; `readAddr(chainId, resolver, node)`; `readClaimControlBatch(chainId, items[])` with Multicall3 `aggregate3` and `allowFailure: true`, so one bad row never fails the batch.
2. `src/hooks/marketplace/useClaimControl.ts` with the signature `useClaimControl({ name, tld, chainId, tokenContract, tokenId, enabled })`. It returns `{ state, gasCoin, chainName, txUrl, takeControl, pointToWallet, switchChain, recheck, dismiss }`.
   1. Reads on mount and whenever the wallet or chain changes, only when `enabled` and the collection is flagged.
   2. `switchChain` uses wagmi `switchChainAsync`, as `useBuyFlowActions` does.
   3. Before step 1: `estimateGas` for reclaim from the wallet, `getGasPrice`, `getBalance`, then `hasEnoughGas`. An estimate that reverts means not eligible (hide), never a send.
   4. `takeControl`: confirm the signer's chain id, send `reclaim(tokenId, wallet)`, set `pending` with the tx hash, wait, reread the manager, then reread resolver and addr for step 2.
   5. `pointToWallet`: estimate `setAddr(node, wallet)` on the resolver from the v1 registry; send, wait, reread addr.
   6. Wallet reject (code 4001 or `ACTION_REJECTED`) returns to the previous state silently. A guard ref blocks a second send while one is pending.
   7. `dismiss` is the Later button: hides the panel for this mount only. Nothing is stored, so the receipt and My Domains offer it again.
3. `src/hooks/marketplace/useClaimControlBatch.ts`: takes owned My Domains rows, keeps only flagged collections, groups by chain, runs one batch per chain, and returns a set of tokenIds needing control. It reruns when the wallet changes or after a take control succeeds.

**Checks.** tsc, vitest, eslint, §8 greps. A hook test with mocked providers is a nice to have, not required by the brief.

### Phase 3: `TakeControlPanel` composite

**Build.** `src/design-system/composites/marketplace/take-control/TakeControlPanel/` (tsx, module.scss, index.ts), exported from `composites/marketplace/index.ts`.

Props: `state`, `name`, `gasCoin`, `chainName`, `txUrl`, `appUrl`, `onTakeControl`, `onPointToWallet`, `onSwitchChain`, `onLater`, `variant` (`modal` for the Bought screen, `card` for receipt and My Domains). It draws every state in §2.2 with approved copy from phase 0.

Reuse first: `PrimaryButton`, `SecondaryButton`, `StatusIcon`, `KeyValueRows` styling, `Tooltip`, existing `Link` styles. No `<img>`, no `<a>`, no `!important`, no inline style for states (use `data-state`). Role tokens only (CLAUDE.md §7), both themes, mobile, tablet and desktop.

**Checks.** tsc, eslint, a temporary design preview of every state on your dev server on 3002 in both themes and three widths, then removed or kept per your call.

### Phase 4: Review step and Bought screen

**Build.**
1. `AfterYouBuySection`: add `needsClaimControl?: boolean`. When true, swap the Ownership value and add the note under the existing expiry note. False keeps "transfers on chain instantly" exactly as today.
2. `ReviewPurchaseStep` and `BuyFlowModal`: pass the flag from `collectionFor(config, listing.chainId, listing.tokenContract)?.needsClaimControl`.
3. `BuyFlowModal` success step: when flagged, render `TakeControlPanel` under the summary card using `useClaimControl` with the listing's name, chain, contract and tokenId. The footer becomes Take control (primary), View Receipt and Keep browsing (Q5). Later sits in the panel and only hides it. When the panel hides (Later, not eligible, or done), the footer falls back to today's View Receipt and Keep browsing.

Unflagged purchases (UD, wrapped ENS, ENSv2) render byte for byte as today.

**Checks.** tsc, vitest, eslint, manual buy of a flagged and an unflagged name on the dev server (fork or uat), both themes.

### Phase 5: Receipt page

**Build.** In `pages/receipt/[orderHash].tsx`: when `row.needsClaimControl` is true, call `useClaimControl` with the row's `domainName`, `tld`, `chainId`, `tokenContract`, `tokenId`. If the connected wallet equals `row.buyer` (case insensitive), show the panel (card variant) above `OrderNextStepsCard`. If it doesn't, show the wrong wallet line. With no wallet connected, show the wrong wallet line too (Q6). Absent flag means no change at all.

**Checks.** tsc, eslint, receipt of a flagged sale as buyer, as another wallet, disconnected, and an unflagged receipt; both themes, three widths.

### Phase 6: My Domains

**Build.**
1. The My Domains page wires `useClaimControlBatch` with owned rows (only rows in a flagged collection; listing status does not matter, since relisting without reclaim is allowed).
2. `MyDomainRow` and `MyDomainCard` get `needsControl?: boolean` and `onTakeControl?: () => void`. They draw the Needs control badge (reusing `badges/badge` and `Tooltip`) and a Take control row action.
3. The row action opens `TakeControlPanel` in the existing modal shell, with `useClaimControl` for that one name. On done it closes and the batch rechecks, so the badge disappears.
4. The tablet check from CLAUDE.md §5: the badge and action must fit the row, card and mobile grid.

This also catches names bought on other marketplaces or received by plain transfer.

**Checks.** tsc, vitest, eslint, §8 greps; My Domains with a flagged row needing control, one already reclaimed, and an unflagged row; wrong wallet shows no badge; both themes, three widths.

### Phase 7: Verification

1. Automated: tsc, vitest, eslint, the four §8 greps plus `dev-docs/layering/layer_audit.py` on the new files.
2. No `next build` (our rule). UI checked on your dev server on 3002, and this is written plainly in the progress log since the brief asks for build passing.
3. Fork test first, with the backend fork helpers' funded ENS v1, `.bnb` and `.arb` names. Then one real wallet pass per chain.
4. Walk the brief's acceptance list one by one in the Testing log:
   1. Buy an ENS_V1 name: new Ownership copy on review, panel on Bought screen.
   2. Take control: registry `owner(node)` equals the buyer after, panel disappears.
   3. Point to my wallet: `addr(node)` equals the buyer, ENS app shows the new address.
   4. Same three for `.bnb` and `.arb`.
   5. UD, wrapped ENS, ENSv2: no panel, "transfers on chain instantly" kept.
   6. Wrong wallet: no badge on My Domains, receipt asks for the buying wallet.
   7. Zero native gas: button disabled with the gas message, nothing sent.
   8. Reject in wallet: back to the panel, retry works.
   9. Receipt shows the panel only for the buyer when the flag is true and (c) fails.
   10. My Domains badge on a held name managed by someone else.
   11. Unit tests for all three checks.

---

## 5. Edge cases (from the brief, with where each is handled)

| Case | Behaviour | Handled in |
|---|---|---|
| Paid through Trails from another chain, no native gas | Disable with the gas message, never send a failing tx | `hasEnoughGas`, hook, panel `lowGas` |
| Wallet doesn't hold the NFT | No panel; receipt shows the wrong wallet line | check (b), phase 5 |
| Wrong chain | Ask to switch, send nothing until it succeeds | hook `switchChain`, panel `wrongChain` |
| Reject in wallet | Back to the panel, button live, no error screen | hook |
| Pending or slow (Ethereum) | Pending state with explorer link, no second send | hook guard, panel `pending` |
| Already manager | (c) fails, panel never shows | check (c) |
| Relisted without reclaim | Allowed; the next buyer gets the same prompt | nothing to block |
| Resolver missing or `setAddr` unsupported | Step 1 still runs; step 2 becomes the app link message | `nextClaimControlStep`, panel `pointUnsupported` |
| Wrapped ENS, ENSv2, UD | No change anywhere | check (a) |
| Read RPC fails | Panel hides quietly; My Domains row shows no badge | service `allowFailure`, hook |

---

## 6. Out of scope

1. Doing reclaim inside the purchase transaction (needs an audited helper contract).
2. The sale confirmation email flag (backend, tracked separately).
3. Any backend change. We never edit the backend.

---

## 7. Open questions

| # | Question | For | Blocks |
|---|---|---|---|
| Q1 | Will backend add a `registry` field to each collection in `/config`? Until then the frontend map is used. | Guru | Nothing |
| Q2 | Does Mohit sir or design approve the brief's copy as is, plus the proposed lines for states the brief doesn't word (pending, retry, step 2 body)? | Mohit sir, design | Phase 4 onward |
| Q3 | Is there a Figma frame for the panel, or do we design it from existing parts? | Design | Phase 3 look |
| Q4 | Which app links: `https://app.ens.domains/<name>` for ENS, and which SPACE ID URL for `.bnb` and `.arb`? | You | Phase 3 fallback link |
| Q5 | **Answered 8 Dec: keep Keep browsing.** Footer: Take control (primary), View Receipt, Keep browsing. Later sits in the panel and only hides it; the footer then returns to today's View Receipt and Keep browsing. | You | Done |
| Q6 | **Answered 8 Dec: the approved line plus a Connect wallet button.** A different connected wallet gets the line only; any visitor sees nothing once the buyer has control. | You | Done |
| Q7 | Fork setup: which RPC and how the frontend points at the backend fork helpers' chains for testing. | Guru | Phase 7 |

---

## 8. Phase prompts (paste into a new session)

**Phase 0.** "Read dev-docs/take-control/take-control-implementation-plan.md. Do phase 0: build the wording mockup page in dev-docs/take-control/wording/ per §4 phase 0, both themes, mobile and desktop. Mark proposed lines. Don't touch src."

**Phase 1.** "Read the take control plan. Do phase 1 on feature/take-control: data, types, pure helpers and vitest per §4 phase 1 and the §3 layering table. Run tsc, vitest, eslint and the §8 greps. Write the phase 1 entry in take-control-progress.html with a Testing log. Don't commit."

**Phase 2.** "Read the take control plan. Do phase 2: claimControl.service.ts, useClaimControl and useClaimControlBatch per §4 phase 2 and §2.2. Copy the chain switch pattern from useBuyFlowActions, don't import from that composite folder. Run checks, log the phase. Don't commit."

**Phase 3.** "Read the take control plan and the approved wording page. Do phase 3: TakeControlPanel per §4 phase 3, every §2.2 state, both themes, three widths, checked on my dev server on 3002 (no next build). Log the phase. Don't commit."

**Phase 4.** "Read the take control plan. Do phase 4: AfterYouBuySection prop and copy, BuyFlowModal success step panel and footer per §4 phase 4 and the Q5 answer. Unflagged purchases must look exactly as today. Run checks, log the phase. Don't commit."

**Phase 5.** "Read the take control plan. Do phase 5: receipt page panel and wrong wallet line per §4 phase 5 and the Q6 answer. Run checks, log the phase. Don't commit."

**Phase 6.** "Read the take control plan. Do phase 6: batched My Domains check, Needs control badge, tooltip, row action and panel modal per §4 phase 6, including the CLAUDE.md §5 tablet check. Run checks, log the phase. Don't commit."

**Phase 7.** "Read the take control plan. Do phase 7: run every automated check and the §8 audit, then walk me through the fork test and the real wallet pass per chain, recording each acceptance item in the Testing log."
