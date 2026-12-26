# IPL Auction Simulator 

Needs Node.js 20.19 or newer and MongoDB (local or MongoDB Atlas).

1. Copy `server/.env.example` to `server/.env` and set `MONGO_URI`.
2. Run `npm run install:all`
3. Run `npm run dev`
4. Open http://localhost:5173

## First-time setup
- `server/.env` also needs `JWT_SECRET` (any long random text).
- In `server`: `node scripts/importSeason.js 2025`, then `node scripts/makeAdmin.js your@email`.
- Tests, in `server`: `node --test tests/*.test.js`

## Current limits
- Fantasy mode and the 2025 season only. The sample has 13 players; add more on the Admin page.
- Predictions are rule-based estimates and use no performance statistics.
- Photos and logos appear when `imageUrl` (players) or `logoUrl` (franchises) is set in Admin.
