# Take Control prompt for ENS v1 and SPACE ID buyers: session context

Read this first in a new session. Source brief from Mohit sir: `dev-docs/take-control/take-control-brief.pdf` (8 pages). Saved 8 Dec 2026. Nothing built yet. Work happens on a NEW branch (not created yet; ask the user for the name and base before creating it; suggested `feature/take-control` off `multichain-frontend`, since the multichain work is not merged yet).

## The problem in one paragraph
Unwrapped ENS v1 `.eth`, SPACE ID `.bnb` and `.arb` names have two owners: the NFT holder (registrar contract) and the manager (registry, decides resolver and records like the address the name points to). A Seaport sale moves only the NFT. After buying, the seller is still the manager, so the name still points to the seller and the seller can change records. The buyer must send one extra tx, `reclaim(tokenId, buyer)`, to become manager, then optionally `setAddr(node, buyer)` on the resolver. Today the marketplace never tells them. UD, ENS_WRAPPED and ENS_V2 are unaffected.

## Verified in this repo (8 Dec)
`MarketplaceCollection.needsClaimControl` exists (`src/types/marketplace/config.ts:42`) and is set true for SPACEID_ARB, SPACEID_BNB, ENS_V1 in `src/data/marketplace/marketplaceConfig.ts:93-95` (mock config; real values come from GET /marketplacev2/config). Nothing reads it yet. Collection contracts in that file match the brief. `AfterYouBuySection` (`src/design-system/composites/marketplace/buying-flow/AfterYouBuySection/AfterYouBuySection.tsx:18`) hardcodes "transfers on chain instantly". `getReadProvider(chainId)` is in `src/lib/read-providers.ts` (the brief misspells the file name). `MarketplaceRecentTransactionRow` (`src/types/Domain.ts`) needs `needsClaimControl?: boolean` added.

## Contracts
| Collection | Chain | Collection contract (reclaim, ownerOf) | Registry (reads only) | Gas |
|---|---|---|---|---|
| ENS_V1 | 1 | 0x57f1887a8BF19b14fC0dF6Fd9B2acc9Af147eA85 | 0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e | ~46.3k |
| SPACEID_BNB | 56 | 0xE3b1D32e43Ce8d658368e2CBFF95D57Ef39Be8a6 | 0x08CEd32a7f3eeC915Ba84415e9C07a7286977956 | ~42.6k |
| SPACEID_ARB | 42161 | 0x5d482D501b369F5bA034DEC5c5fb7A50d2D6Ca20 | 0x4a067EE58e73ac5E4a43722E008DFdf65B2bF348 | ~42.8k |

Registry addresses are NOT in /config: keep a small frontend map keyed by provider (put it in `src/data/marketplace/`), and ask Guru whether backend will add a `registry` field later.

ABI: collection `reclaim(uint256 id, address owner)` 0x28ed4f6c, `ownerOf(uint256)`; registry `owner(bytes32)` 0x02571be3, `resolver(bytes32)` 0x0178b8bf; resolver `addr(bytes32)` 0x3b3b57de, `setAddr(bytes32,address)` 0xd5fa2b00. `id` = tokenId already on listing/receipt. `node` = `ethers.utils.namehash(fullName)` (works for .bnb/.arb too).

## Flow
Shared `useClaimControl(name, chainId, tokenContract, tokenId)` hook + `TakeControlPanel` composite.
1. Eligibility (reads via getReadProvider): (a) collection needsClaimControl true, (b) ownerOf(tokenId) == connected wallet, (c) registry owner(node) != connected wallet. (c) is the real signal; the panel hides itself once reclaimed anywhere.
2. Step 1 Take control: switch chain like `useBuyFlowActions`, send reclaim(tokenId, wallet), wait, recheck (c).
3. Step 2 Point to your wallet: read resolver(node) from registry, addr(node) from it. Skip if already wallet. Else button sends setAddr. If resolver is zero or setAddr gas estimate fails, show "You now control this name. Set its records in the ENS or SPACE ID app." with link. For ENS, write only to the resolver from the v1 registry, never the universal resolver's.
4. Done: "You control <name> and it points to your wallet." Panel hides.
Both steps skippable; stay offered on receipt and My Domains while (c) holds.

## Surfaces (all copy is a suggestion; needs approval as a wording mockup page per our rule)
1. Review step `AfterYouBuySection`: `needsClaimControl` prop, Ownership row "the name moves to you instantly, then one more step gives you full control" plus a note.
2. `BuyFlowModal` success step: panel under the summary card; primary button becomes Take control, View Receipt becomes secondary; buttons Take control, Later.
3. Receipt `pages/receipt/[orderHash].tsx`: when row.needsClaimControl and viewer is the buyer.
4. My Domains rows: eligibility check batched per chain for owned flagged rows; "Needs control" badge + tooltip + Take control row action opening the panel. Also catches names bought elsewhere or transferred.

## Edge cases
Low native gas (e.g. paid via Trails from another chain): check balance vs estimate x gas price, disable with "You need a little <ETH or BNB> on <chain> to take control", never send a failing tx. Wrong wallet: no panel; receipt says "Connect the wallet that bought this name". Wrong chain: ask to switch, send nothing until it succeeds. Reject in wallet: back to panel, button live, no error screen. Pending: show state with `explorerTxUrl`, block double send. Relisting without reclaim is allowed. Wrapped ENS, ENSv2, UD: no change.

## Acceptance and scope
Fork test first (backend fork helpers hold funded ENS v1, .bnb, .arb names), then a real wallet per chain. Unit tests for the eligibility helper on all three checks (vitalik.eth as read only example: NFT holder 0x220866B1A2219f40e72f5c628B65D54268cA3A9D, manager 0xd8dA...6045). tsc, vitest, eslint. Note: the brief says "build passing", but our rule is never to run next build/start/dev; verify on the user's dev server on 3002 and say so. Out of scope: reclaim inside the purchase tx; the sale email flag (backend).

## Rules that apply (from CLAUDE.md and memory)
Layering §8: reads/tx sending in a hook under `src/hooks/marketplace/`, pure eligibility logic and namehash/ABI helpers in `src/helpers/marketplace/` (pure: take read results as input so they're unit testable), registry map in `src/data/marketplace/`, types in `src/types/marketplace/`, `TakeControlPanel` in `src/design-system/composites/marketplace/` draws only (allowed exception: an action hook owned by one button). Dark mode §7, both themes, mobile/tablet/desktop. New wording shown as a visual mockup page in `dev-docs/take-control/wording/` for approval. Detailed progress log per phase with a Testing log. No Claude co-author line. Commit/push only when told. Never edit the backend. Ask before structural moves or branch changes.

## Open questions to raise
Branch name and base. Whether Mohit/design approve the copy as is. Registry field on /config (Guru). Whether My Domains row data carries tokenId and full name for the batched check (check `useMyDomainsData`). Which ENS / SPACE ID app links to use.
