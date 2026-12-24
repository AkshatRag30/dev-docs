# Secure session cookies (C3): notes for others

Ready to paste. Written 23 Dec 2026 with the plan `session-cookies-plan.md`. None sent yet.

---

## 1. DevOps

> Hi, for the secure login cookie change (audit C3), the marketplace and the main website need one new environment variable each, in every environment:
>
> | Environment | `SESSION_MARKER_COOKIE` |
> |---|---|
> | Production | `ed_logged_in` |
> | Stage | `ed_logged_in_` followed by the stage API's ENV value in lowercase (exact name to be confirmed by backend, e.g. `ed_logged_in_stage`) |
>
> A wrong value makes every user look logged out after a reload, so please copy the exact stage name once backend confirms it.
>
> The two websites must also be deployed in the same release window, on stage and on production, and rolled back together if needed: they pass logins to each other, and the change removes that handoff on both sides at once. The backend part is already on uat and accepts both the old and the new login, so the backend release can go first.

---

## 2. Main website (webui) frontend

> Hi, the marketplace side of the secure login cookie change (audit C3) is in progress on branch `session-cookies-fix`. The backend's change document covers both sites with the same session code, so you can follow it for webui.
>
> Things that have to match between our two sites:
> 1. Both sites stop posting tokens to `/marketplace/redirectauth/redirect` and stop reading tokens from `/marketplace/redirectauth/session`. After the change both just send `X-Requested-With: ed-web` with `credentials: 'include'` and read `{ userId, expiresAt }` from the session API.
> 2. The marketplace's Renew and Transfer buttons will open the main site with a plain link (no token handoff). The user should arrive logged in purely through the API cookies.
> 3. Both sites read the same marker cookie name per environment (`SESSION_MARKER_COOKIE`).
> 4. We release on stage and on production in the same window, and roll back together.
>
> Could you share your target date for stage, so we can line up the release and test moving between the two sites together?

---

## 3. Backend

> Hi, thanks for the session cookie doc and for confirming that a failed refresh deletes the marker. A few small things before we finish the marketplace side:
> 1. On stage the marker cookie is named `ed_logged_in` (seen in the Set-Cookie of /auth/logout), the same as production, instead of `ed_logged_in_<env>`. Since stage and production share .endlessdomains.io, a stage login also sets production's marker in that browser. Is that intended, or is stage's ENV value not one of the non production names?
> 2. On stage, CORS already returns the exact origin, `Access-Control-Allow-Credentials: true` and allows `X-Requested-With`, for both `https://stagemarketplace.endlessdomains.io` and `https://stage.endlessdomains.io` (checked 23 Dec). Is production set up the same way for both production sites?
> 3. Following the doc, a 401 from our API triggers one session check and one retry. Change password answers a wrong current password with 401, so that request is sent twice before the error shows. Does the API count that as two failed attempts (for lockouts or alerts)? If yes, we can skip the retry for that one call.

**Only if the local setup (option 1 in the explainer §12) is chosen, add:**

> 4. For local development we'd like to open the marketplace as `https://local.endlessdomains.io:3002` (pointing at our own machine) so it's same site with the stage API. Could you add that origin to the stage API's allowed sites (CORS and the cookie login list)? Stage only, never production.
