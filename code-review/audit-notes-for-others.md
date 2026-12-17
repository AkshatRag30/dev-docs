# Audit fixes: notes for other teams

Written 17 Dec 2026 for the 14 Dec marketplace audit (`marketplace-audit-14dec.html`, fix plan `audit-fixes-plan.md`). The frontend fixes its own items on `fix/audit-14dec`; these are the items only someone else can fix. Each block is a message ready to paste (plan Q7). Tick the status line when it's sent and when it's answered.

---

## 1. Backend (Guru)

**Status:** not sent

> Hi Guru, the 14 Dec security audit of the marketplace raised four things that need the API. None of them block anything today, but I'd like to agree a plan for each:
>
> 1. **Session cookies (audit C3, critical).** Right now the marketplace stores `access_token` and `refresh_token` in cookies written from the browser, so any script on the page can read them. The safe setup is for the API to set the session as an HttpOnly, Secure, SameSite=Lax cookie, and the frontend stops writing tokens at all. This changes how login, refresh and the main site handoff (`redirectauth/session`) work, so can we plan it together? Meanwhile, on our side, we're adding Secure and SameSite=Lax to the cookies we write, as a stopgap.
> 2. **`redirectauth/session` answers 401 for every signed out visitor (R9).** Nothing breaks, but every page load fills the console with a red error. Could it return 200 with an empty session (for example `{ authenticated: false }`) when there's no session? Tell me the shape and I'll match it.
> 3. **Wallet sign in message (R11).** The message is "Sign this message to verify wallet ownership on Endless Domains. Nonce: …". It has a nonce but no domain, URI or expiry, so in theory a signature could be replayed elsewhere. The standard is SIWE (EIP 4361). Since your side checks the exact text, we'd have to change it together. Is that something we can schedule?
> 4. **CORS with credentials (R18).** We call the session API with `credentials: 'include'`. Can you confirm the API only allows our own origins (marketplace, main site, stage and uat) when credentials are sent, and never echoes back any Origin?
>
> The full write up with the code references is in the audit page. Thanks!

Phase 5 (R10) checked 17 Dec: both routes exist and allow our origin on stage and prod, so no fifth point is needed.

---

## 2. DevOps

**Status:** not sent

> Hi, the 14 Dec audit flagged five infrastructure items for marketplace.endlessdomains.io:
>
> 1. **Cloudflare (C2, critical).** The marketplace isn't behind Cloudflare, unlike the main site; it sits straight on an AWS load balancer. Could we put it behind Cloudflare and lock the load balancer to Cloudflare's IP ranges? This is the page where people sign wallet transactions, so it's the one that most needs it.
> 2. **TLS policy (R17).** The auditor couldn't reach the host to test it. Could you run SSL Labs on marketplace.endlessdomains.io and check the ELB policy is `ELBSecurityPolicy-TLS13-1-2-2021-06` or newer? This becomes moot once Cloudflare is in front.
> 3. **Dedicated RPC keys (R16).** With no `NEXT_PUBLIC_*_RPC_URL` set, the marketplace reads the chain through free public nodes (drpc, publicnode, 1rpc) on all five chains: Ethereum, Polygon, Base, Arbitrum and BNB. They're slow under load, which was part of the take control trouble. Could we get a paid provider key per chain, locked to our domains, and set these on stage and prod: `NEXT_PUBLIC_ETHEREUM_RPC_URL`, `NEXT_PUBLIC_POLYGON_RPC_URL`, `NEXT_PUBLIC_BASE_RPC_URL`, `NEXT_PUBLIC_ARBITRUM_RPC_URL`, `NEXT_PUBLIC_BNB_RPC_URL`.
> 4. **Node version (needed for the Next.js security upgrade).** We're upgrading Next.js and its image tool sharp to fix critical security holes. The new sharp needs Node 20.9 or newer on the server. Which Node version do stage and prod run the marketplace on? If it's older, the upgrade must wait for a Node bump, or image loading will break.
> 5. **HSTS preload.** The frontend is adding the HSTS header (one year, include subdomains) without `preload`, because preload is very hard to undo across all subdomains. Tell us if you'd like preload later.
>
> Also from the audit, company wide rather than marketplace code: DMARC, DKIM, SPF, MTA STS and DNSSEC for endlessdomains.io. A spoofed "your listing expired" email would hit marketplace users, so whoever runs DNS should look at these.

---

## 3. Whoever owns the Reown (WalletConnect) account

**Status:** not sent

> Hi, one 10 minute setting from the security audit (R12): in the Reown dashboard, please set the marketplace project ID's allowed origins to our own sites only (marketplace.endlessdomains.io, plus the stage and uat hosts, and `http://localhost:3002` for development). The ID is visible in our code, which is normal, but without an allowlist anyone could use it on a copycat site.

---

## 4. Design

**Status:** not sent

> Hi, could you make a social preview image for the marketplace (R6)? Size 1200×630, PNG or WebP. Right now links shared on X, LinkedIn and WhatsApp show no picture, because our preview image is an SVG and those apps don't display SVGs. Something with the Endless Domains logo and a "Marketplace" line works; keep important content away from the edges, since some apps crop it. Once it exists, it's a one line change on our side.

---

## 5. Legal

**Status:** not sent

> Hi, the audit (R8) flagged that the marketplace footer has a Privacy Policy link but no Terms link, and the marketplace privacy page doesn't state the company that runs the site, the last updated date or a contact. The 2.5% marketplace fee and the listing rules aren't written down anywhere either. Could you give us the text (or tell us to link the main site's Terms), and we'll add the links and update the page?

---

## 6. Email or IT (security.txt address)

**Status:** not sent

> Hi, we're adding a standard `security.txt` file to the marketplace (R19), which tells security researchers where to report problems. Does security@endlessdomains.io exist and does someone read it? If not, we'll use support@endlessdomains.io instead. A listed address nobody reads is worse than none, so please confirm before we publish it.

**Answer decides:** the `Contact:` line in phase 4 (wording page item 6).
