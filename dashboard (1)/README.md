# SIVPL-AMNS Master Dashboard

**Pure static HTML — no npm, no Node, no build, no backend.** Just a landing page that links to the 4 standalone trackers running locally on your laptop.

## Usage

Double-click `index.html`. That's it. Opens in your default browser.

Or if you prefer a URL: open `file:///C:/Users/Admin3/Downloads/dashboard/index.html` in any browser.

## What it shows

4 cards, one per tracker:

| Tracker     | Frontend URL          | Backend port |
|-------------|-----------------------|--------------|
| Dispatch    | http://localhost:5173 | 8080         |
| Trip        | http://localhost:5174 | 8082         |
| Diesel      | http://localhost:5175 | 8083         |
| Equipment   | http://localhost:5176 | 8084         |

Plus quick links to each tracker's reports page.

## Notes

- Tailwind is loaded via CDN — needs internet on first open (cached after).
- Clicking a card opens that tracker in a **new tab**. If the tracker isn't running (no `npm run dev` in its folder), browser will show "site can't be reached" — just start the missing tracker and refresh.
- Adjust the URLs in `index.html` if you changed any port via `.env`.
