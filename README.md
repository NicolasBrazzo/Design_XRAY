# Design XRAY

Paste the address of a public web page and see what it is actually made of: a color palette with roles (background, surface, text, muted text, border, primary), scales and the evidence behind every guess, plus its typography, corner radii, border widths, shadows, spacing scale and breakpoints, named after the site's own CSS variables where it has them.

**Live demo:** [designxray.up.railway.app](https://designxray.up.railway.app/)

![Results for python.org: three bands show the background, text and border palettes at a glance, followed by a grid of swatches with hex values and counts](docs/screenshots/results.png)

## Why

Tools that inspect CSS tend to list every value a stylesheet declares, including rules that never apply. Design XRAY opens the page in a real browser and reads what the browser actually renders, element by element. It is the first step of a larger idea: rebuilding a site's design system (colors, type, spacing, radius, shadows) as design tokens, starting from the live page. The full plan is in [docs/brief.md](docs/brief.md) (Italian).

## How it works

```
URL field (React) ──▶ POST /api/analyze (Express) ──▶ engine (Playwright + Chromium) ──▶ JSON ──▶ palettes on screen
```

1. **Client** (`client/`, React + Vite + Tailwind): sends the URL and shows the loading, error and result states.
2. **Server** (`server/`, Express): validates the URL, refuses internal addresses, limits each IP to 10 analyses every 10 minutes and runs at most 1 analysis at once (each one launches its own browser). It also serves the built client.
3. **Engine** (`engine/`, TypeScript run directly by Node): `analyzeUrl(url)` opens the page in headless Chromium, scrolls to the bottom so content that loads late is there too, reads `getComputedStyle` for every visible element (and its `::before` and `::after`) and collects colors from four sources:
   - **backgrounds:** `background-color` and the color stops of gradients;
   - **text:** only elements that contain text themselves, so inherited colors are not counted again on every container;
   - **borders:** only the sides that are actually drawn (width > 0);
   - **icons:** `fill` and `stroke` of SVG shapes. An element counts once per distinct color and source.

   Colors are normalized to hex with [culori](https://culorijs.org/), so `rgb(255, 0, 0)`, `rgba(255, 0, 0, 1)` and `oklch(0.628 0.2577 29.23)` count as one color. Modern formats (`oklch()`, `oklab()`, `lab()`, `color(display-p3 …)`) are read too; colors outside sRGB are brought inside by lowering their chroma in OKLCH. Then the colors become a palette:
   - **semi-transparent colors** are composed on the stack of backgrounds behind them: `rgba(0, 0, 0, 0.1)` on white is the light gray you see;
   - **near-identical colors** (CIEDE2000 distance under 2.5, like python.org's `#3776ab`, `#3677a9` and `#3571a3`) become one token, unless the site gave each its own variable or each covers a large area of the page;
   - **scales:** grays (tinted ones like slate included) and hue families, ordered light to dark on steps 50…950;
   - **roles:** background (largest visible background area), surface, text (most characters), muted text, border and primary (the saturated color most used on links and buttons). Each token carries its evidence (uses per source, area, characters, example selectors, the colors it groups) and a high, medium or low confidence with the reasons in words.

   From the same single read of the page, it also finds:
   - **corner radius:** values > 0, with circles and pills grouped as `full`; the three most used values become the `sm`, `md` and `lg` levels;
   - **border widths:** of the sides that are drawn;
   - **shadows:** `box-shadow` split into its layers, invisible layers dropped (Tailwind v3 puts a transparent one on every element), then drop shadows grouped into depth levels by how far they reach (blur + offset). Rings (only spread) and inset shadows are listed apart;
   - **spacing:** padding, margin and gap (only on flex and grid) > 0. The base unit is the largest of 8, 6, 5, 4 and 2 px whose multiples cover at least 80% of the values; the multiples form the scale, the others are shown as off the scale.

   Computed styles lose two things the stylesheets still have, so the engine reads those too:
   - **variable names:** the CSS files the browser downloaded (other domains included) and the `<style>` sheets are parsed with css-tree. Each variable is resolved in the page as a color, a length and a shadow; when a value in the report matches one, it carries the variable's name (`--color-primary`). When several variables hold the same value, the one most used with `var()` comes first. Lengths need a name that says what they are (`radius`, `spacing`, `border`...), so a 4px radius is never called `--spacing-1`;
   - **breakpoints:** the `min-width` and `max-width` of every `@media` rule (range syntax too), without duplicates. `em` and `rem` count as 16px, as in browsers.

   The stylesheets are not downloaded again: the engine reads the responses Chromium already received through the SSRF proxy.

The engine works in two steps. `captureUrl` reads the page and returns `raw.json`: the computed styles of the visible elements, the resolved CSS variables and the `@media` conditions, without any text or file from the site. `reportFromRaw` turns it into the report with no browser, so a saved `raw.json` gives the same report again offline and serves as a test case ([`engine/test/fixtures/`](engine/test/fixtures/)).

The engine knows nothing about the UI: the CLI, the API and the tests all call the same functions.

### SSRF protection

The server opens URLs chosen by strangers, from inside its own network. Two layers stop it from reaching internal services (`localhost`, private networks, the cloud metadata endpoint `169.254.169.254`):

1. **Before launching the browser,** the server resolves the domain and refuses internal addresses.
2. **Inside the browser,** every request Chromium makes (redirects, images, scripts, fetch, WebSockets) goes through a small proxy started for each analysis ([`engine/src/network/guardProxy.ts`](engine/src/network/guardProxy.ts)). The proxy resolves the host, checks every address and connects to the exact address it checked. Chromium never resolves names itself, so a public page that redirects to an internal address is refused, and so is a DNS answer that changes between the check and the connection (DNS rebinding).

Playwright's `page.route()` alone is not enough: for a redirect chain it only sees the first URL.

## Known limits

- **Backgrounds behind a color follow the DOM:** an element sits on its ancestors, as in normal flow. Positioned elements that move elsewhere, `opacity`, background images and gradients (as a backdrop) are not considered when composing semi-transparent colors.
- **Roles are guesses** from where and how much each color is used; the report says how sure each one is. Error, success and warning colors are not recognized yet.
- Only the current state of the page: no `:hover`, `:focus` or dark mode. `outline` and images are not read.
- Margins set to `auto` count as their computed size (for example 312px on a centered block), so they usually end up off the spacing scale.
- One page per request, public pages only. Sites that block automated browsers return an error.
- Cookie banners and popups are analyzed like the rest of the page.
- Variable names come from the variables declared for the whole page: those set only inside a theme (`.dark`) or a component are not matched. Breakpoints from `<link media>` and `@container` are not read.

## Run it locally

Requires **Node 22.18 or later** (it runs the `.ts` files directly, without a build step).

```sh
# Engine and the Chromium build Playwright needs
cd engine
npm install
npx playwright install chromium
npm test                 # node:test, no internet needed
node src/cli.ts https://python.org
node src/cli.ts https://python.org --raw out/raw.json   # also save raw.json
node src/cli.ts --from out/raw.json                    # report from a saved raw.json, offline

# API, on http://localhost:3000
cd ../server
npm install
npm run dev

# Client, on http://localhost:5173 (proxies /api to the server)
cd ../client
npm install
npm run dev
```

To run everything as in production (Express serving the built client on one port), run `npm run build` in `client/`, then `npm start` in `server/`. Or use Docker:

```sh
docker build -t design-xray .
docker run --rm -p 3000:3000 design-xray
```

Environment variables for the server: `PORT` (default 3000), `TRUST_PROXY` (number of proxy hops in front of the app, set to 1 in the Dockerfile), `RATE_LIMIT_MAX` (analyses per IP every 10 minutes, default 10).

## What's next

One property at a time, each one finished only when it shows up in the report:

1. Semantic colors (error, success, warning) and text/background pairs below the WCAG AA contrast.
2. Motion: durations and easing curves.
3. Export of the tokens (CSS variables, DTCG JSON).

## Stack

TypeScript, Node.js, Playwright (as a library), Express 5, React, Vite, Tailwind CSS v4.
