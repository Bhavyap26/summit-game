# SUMMIT — Build, Deploy & Operations Guide

Static site (React + Vite + Tailwind). No backend, no server code. Output is the `dist/` folder.

| Thing | Value |
|---|---|
| Live site | https://summit-game-7ts.pages.dev |
| Cloudflare Pages project | `summit-game` (Direct Upload type, free tier) |
| Node version | 22 (pinned in `.nvmrc` and `package.json` → `engines`) |
| Games | **Grid** (daily number puzzle) and **CRUX** (Blitz tab, number sprint) |

---

## 1. Build (reproducible)

```bash
nvm use            # or install Node 22
npm ci             # exact versions from package-lock.json (never `npm install` for releases)
npm run build      # type-check + production build -> dist/
```

A clean `npm ci && npm run build` was verified to produce **byte-identical** files to a local build (same hashes for every file in `dist/`). Do not change `package-lock.json` for a release unless you mean to.

**Before every release**
1. `npm run build` finishes with no errors or warnings.
2. `npm run preview`, open http://localhost:4173, play one Grid guess and one CRUX pitch.
3. Make sure there are no stray `.js` files inside `src/` (they would be bundled instead of the `.ts` source): `find src -name "*.js"` should print nothing.

---

## 2. Deploy an update (manual upload — the supported path)

The site was created as a **Direct Upload** project, so every update is a manual upload. Takes about two minutes.

1. Package the build:
   ```bash
   npm run package:pages     # builds, then creates summit-pages.zip (index.html at the zip root)
   ```
   No `zip` command available (e.g. Windows without PowerShell, ChromeOS)? Skip the zip and drag the whole **`dist/`** folder into the upload box instead; Cloudflare accepts a folder.
2. Open **https://dash.cloudflare.com → Workers & Pages → summit-game**.
3. Click **Create deployment** (it may be labelled **Upload assets**).
4. Choose **Production** if asked for a branch/environment, drag in `summit-pages.zip` (or the `dist/` folder), click **Deploy**.
5. Wait for the deployment to show **Success**.

### Verify the release (30 seconds)
```bash
URL=https://summit-game-7ts.pages.dev
curl -sI $URL/ | head -1                                  # expect HTTP/2 200
JS=$(curl -s $URL/ | grep -o 'assets/index-[A-Za-z0-9_-]*\.js' | head -1)
curl -s $URL/$JS | sha256sum ; sha256sum dist/$JS         # the two hashes must match
```
Then open the site on a phone: play a Grid guess, open the Blitz tab, start a CRUX run.

A brand-new deployment can briefly return **HTTP 522** for individual files for up to a minute while it propagates. Retry before assuming something is wrong.

### Roll back
Cloudflare keeps every deployment. **Workers & Pages → summit-game → Deployments →** pick the last good one → **Rollback to this deployment** (or "Manage deployment").

---

## 3. Things that will bite you (learned the hard way)

- **Do not run `wrangler pages project create` or `wrangler deploy` inside this folder.** Newer Wrangler versions auto-"configure" the project: they edit `vite.config.ts` (adding the Cloudflare Workers plugin), `package.json`, `.gitignore`, and create `wrangler.jsonc` / `.wrangler/`. This happened once and had to be reverted. If you ever want CLI deploys, do it from a *separate* empty folder (`npx wrangler pages deploy ../summit/dist --project-name summit-game`) with an API token that has **Account → Cloudflare Pages → Edit**.
- **Never compile TypeScript with `tsc` into `src/`.** A stray `src/lib/*.js` file shadows the `.ts` file in the bundler and ships stale code.
- **Open Graph / Twitter image URLs are absolute** in `index.html` and point at `summit-game-7ts.pages.dev`. If you add a custom domain, update `og:image`, `og:url` and `twitter:image`.
- **API tokens:** the deployment token used during setup should be deleted (Cloudflare dashboard → *Manage Account → Account API Tokens*). Never commit tokens; the project contains none (scanned).

---

## 4. Before turning on money (NOT done yet — payments and ads are inactive)

Everything lives in `src/config/monetization.ts`. Currently: Stripe link = placeholder, AdSense IDs = placeholders, so **no ad script loads and no checkout exists**.

**Do not activate Stripe until the unlock scheme is hardened.** Today:
- The unlock codes (`SUMMITPRO`, `PEAK-2026`, `THANKYOU-CLIMBER`) are plain text in the public JavaScript. Anyone who views the page source can unlock Pro for free.
- Pro status is a flag in the player's own browser (`localStorage`), editable in DevTools.
- `?seed=…&d=expert` challenge links let anyone play any board size without Pro (intended for friend challenges, but it is also a bypass).

Fine for free testers; **not acceptable for paid sales.** Planned fix: a tiny free Cloudflare Worker that issues a unique, single-use code per Stripe purchase and verifies it server-side.

Minimum checklist when you do go live:
1. Remove `SUMMITPRO` (and replace the other codes) from `MASTER_UNLOCK_CODES`.
2. Paste the real Stripe Payment Link; set its post-payment message to show the buyer's code.
3. AdSense needs your own domain, then fill `ADSENSE_CLIENT_ID` / `ADSENSE_SLOT_ID` and add `public/ads.txt`. Add a Content-Security-Policy header in `public/_headers` that allows Google's ad domains at the same time.
4. Update the Privacy Policy modal for ads/payments (it currently says free users *may* see ads; Google Fonts is already disclosed).

---

## 5. Portal build (CrazyGames / Poki) — optional

```bash
npm run package:portal    # builds dist-portal/ with VITE_PORTAL=1 and zips it to summit-portal.zip
```
The portal build hides Stripe/AdSense/Pro (portals forbid external payments and ads) and unlocks all content. You still have to integrate the portal's SDK (gameplay start/stop, ad breaks) before submitting. Self-host the two fonts for the portal build, since portals often block external requests (the game falls back to system fonts and stays playable).

---

## 6. Where things are

| Path | What |
|---|---|
| `src/lib/puzzle.ts` | Grid generator (unique-solution boards), weekday twists |
| `src/lib/crux.ts` | CRUX pitches, gear, medals (timing constants at the top) |
| `src/lib/meta.ts` | XP, ranks, badges, skins, Summit Draw odds (`DRAW_ODDS`, `PITY`) |
| `src/lib/storage.ts`, `sanitize.ts` | Save data; every field is validated on load so corrupt saves can't crash the app |
| `src/components/ErrorBoundary.tsx` | Shows Reload / Reset instead of a blank page if anything throws |
| `public/_headers` | Cache + security headers (hashed assets cached for a year) |
| `localStorage` keys | `summit:v1` (Grid), `summit:crux:v2` (CRUX), `summit:meta:v1` (XP/ranks/skins) |

---

## 7. How "today" works (days, weekdays, free plays, streaks)
- Everything follows the **player's own calendar day** (their device's time zone), so the daily puzzle, the weekday name (Frosty Tuesday, Wide Wednesday…), the free Endless plays and streaks all turn over at **their** local midnight.
- The puzzle is chosen by the calendar *date*: anyone on Dec 2 gets the same Dec 2 puzzle, just at different real-world moments (Tokyo gets it before Los Angeles).
- The game notices midnight while it is open (exact timer, plus a re-check when the tab wakes). A finished or untouched daily switches to the new day by itself; a half-played puzzle is never taken away.
- Daylight-saving days (23h / 25h) and half-hour time zones are handled; see `qa_tz` results in the QA report.
- Device clock changes are not defended against (no server), so someone can set their clock to see another day's puzzle. That is accepted for a no-backend game.
