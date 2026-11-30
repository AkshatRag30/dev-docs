**Title:** Bulk listing on My Domains (v2: one signature for up to 50 names)

## What this adds

Sellers can now list up to 50 domains in one go from My Domains, following Mohit sir's requirements PDF (Bulk Listing and Multi Chain Marketplace, 10 Nov). Every frontend ticket for bulk listing in it, F1 to F9, is built.

1. **Select mode on My Domains.** A Bulk List button and Quick Action, a banner with the count and Select All (capped at 50), and a Select button on every row and card. Names that can't be listed show a disabled Select with the reason on hover.
2. **Bulk listing drawer.** One price for all names or a price per name, live fee and payout totals, then the whole batch is signed with **one wallet signature** and sent in **one request** (`POST /marketplacev2/orders/bulk`).
3. **Approvals per contract.** The NFT approval is asked at most once per contract and skipped when already given.
4. **Fallback.** If the one signature path fails, the seller can list name by name instead, with progress, a choice to continue or stop after a rejected signature, and a clear result per name.
5. **On chain delist.** Single delist, bulk delist of many names in one transaction (`cancel-bulk`), and cancelling older listings, with a "Cancelling" state until the backend records it.
6. **Edit price.** Lowering a price is one free signature; raising it goes through delist and relist (waiting for Mohit sir to confirm).
7. **Product rules (phase 7).** A listing ends 7 days before the domain expires, names with under 14 days left can't be selected, the expiry is read on chain in one Multicall3 call, and one batch always stays on one chain (the chain filter is set for the seller). `?bulk=1` opens My Domains straight in select mode.
8. **Code review fixes.** A full review of the branch was done (0 critical, 5 high, 17 medium, 29 low) and steps 2, 3, 4 and 6 are fixed: Cancel hidden while publishing, backend refusals and timeouts handled with clear messages, a "Your login has expired" message on 401, correct counts in the drawer, typed prices kept, shared types moved to `src/types`.
9. **Dark mode and small fixes.** List, buy and bulk list drawers match the dark Figma frames; Escape on a filter dropdown closes it without clearing the page's filters.

## Where the code is

1. `pages/seller-hub/my-domains/index.tsx`: select mode, chain rule, `?bulk=1`.
2. `src/design-system/composites/my-domains/bulk-listing/`: the drawer steps, select banner and button, bulk delist modal, pending cancel chip.
3. `src/helpers/my-domains/`: the pure logic (eligibility, prices and totals, batch building, fallback loop, on chain cancel), with tests.
4. `src/hooks/my-domains/`: bulk actions, draft state, approvals, on chain cancel, pending cancels.
5. `src/core/services/my-domains/`: bulk orders and cancel endpoints.

99 files changed, all under `src/` plus the My Domains page.

## How it was tested

1. **Automated:** 240 Vitest tests, all passing (`npm test`). `tsc` and ESLint clean.
2. **By hand on Polygon with MetaMask:** one signature for a batch of 8 names, cancel during signing, wrong network banner, single and bulk on chain delist (2 names in one transaction), cancelling older listings, edit price down by one signature, review fixes, login expired message.
3. **Phase 7 checks (25 Nov):** chain filter set to Polygon in select mode and restored on exit, a .eth name disabled with "Only Polygon names can be listed for now", `?bulk=1` opens select mode.
4. **Themes and widths:** dark and light, desktop and phone width over the bulk and delist screens.

## Wallet matrix (F3)

| Wallet | State |
|---|---|
| MetaMask | Tested (signature, cancel, network switch, delist) |
| Rabby | Not tested yet, Mohit sir to test |
| Coinbase Wallet | Not tested yet, Mohit sir to test |
| Trust, Ledger through MetaMask, WalletConnect phone wallet | Not tested, no device |

## Waiting on Mohit sir

1. **A 50 name batch** (acceptance criterion 1). I own fewer than 50 names, so the largest batch tried is 8.
2. **The 14 day rule on a real name close to expiry.** None of my names is near expiry; the rule is covered by automated tests (`bulkPhase7.test.ts`).
3. **The wallet matrix** above.
4. **Decisions to confirm**, listed in the status doc: the cancel safeguards (removed for now), the edit price rule, and Trails slippage.

## Follow ups (not in this PR)

1. Code review step 5 (more tests for the drawer's money maths) and step 7 (small accessibility and display items).
2. Phase 6, true bulk signatures on the backend side, and the backend cross checks.
3. Multi chain: today only Polygon names can be listed; other chains come with the multi chain work.
4. Known layering items (order posting from a composite folder, drawers calling data hooks) are recorded in the layering cleanup plan and will be refactored with the other pages.
