# RouteGrade — Truck 3D Terrain & Adjusted KM Calculator

RouteGrade calculates true 3D road distance, elevation climb/descent slowdowns, To & Fro adjusted KM, fleet diesel requirements, and road-condition-refined dispatch telemetry across Nigeria.

Configured out of the box for:
- **Plant Origin:** Niger Bridge Layout, Onitsha, Anambra
- **Fleet Rig:** FAW J5P 4x2 (340 HP, 50 km/h max) + IPI/SEVAN Tri-Axle Semi-Trailer (30 t / 22 pallets)
- **Dispatch Pricing:** Full Drinks + Empties Back (To & Fro) or Empty Truck at `₦987/L` & `0.50 L/km` (`2.0 km/L`)
- **Exact Pinpointing:** Nigerian street/market search, Google Maps Streets & Satellite layers, shortened `maps.app.goo.gl` links & Plus Codes
- **Field Learning:** Save delivery places & observed road status so future routes along that corridor refine automatically

---

## Go Live in Minutes

### Option A: Deploy on Render (Free Tier or Persistent Disk)
1. Push this repository to GitHub.
2. In [Render Dashboard](https://dashboard.render.com/), click **New + → Blueprint** (or **Web Service**) and select your GitHub repository.
3. Render reads [`render.yaml`](./render.yaml) automatically (`npm ci --omit=dev`, `npm start`, health check `/api/health`).
4. **Optional (Recommended for production):** If using a Render Starter plan or higher to keep **Saved Places & Road Status** across deploys, add a Persistent Disk mounted at `/var/data` and set environment variable `RENDER_DISK_PATH=/var/data`.

### Option B: Deploy on Railway
1. Push this repository to GitHub.
2. In [Railway](https://railway.app/), create **New Project → Deploy from GitHub Repo** (`railway.json` & `Dockerfile` are detected automatically).
3. Attach a Railway **Volume** mounted at `/app/data` (Railway sets `RAILWAY_VOLUME_MOUNT_PATH` automatically, which RouteGrade reads natively).

### Option C: Local / VPS Run
```bash
npm ci --omit=dev
npm start
```
Environment variables (all optional):
- `PORT` (default `3456`)
- `HOST` (default `0.0.0.0`)
- `DATA_DIR` (directory to store `savedLocations.json`)
- `HERE_API_KEY` / `TOMTOM_API_KEY` (only if switching away from the default OpenStreetMap Valhalla truck engine)

## Tests
```bash
npm test
```
