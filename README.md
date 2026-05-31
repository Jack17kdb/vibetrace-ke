# VibeTrace KE

Real-time Nairobi nightlife map. Find the vibes — no sign-up needed.

## Stack

| Layer | Tech |
|---|---|
| Frontend | React 18 + Vite + Tailwind CSS |
| Map | React-Leaflet + CartoDB Dark tiles |
| State | Zustand |
| Backend | Node.js + Express + Socket.IO |
| Database | MongoDB Atlas (TTL auto-expiry) |
| AI Service | Python FastAPI (audio fingerprint + face blur) |
| Media | Cloudinary |

---

## Project Structure

vibetrace-ke/
  frontend/          React PWA
    src/
      App.jsx        Root shell — full-screen map + overlays
      components/    InteractiveMap, GenreFilterRibbon, BottomNavDock,
                     RecordOverlay, VibeSheet, LoreSheet, VenueSheet
      context/       Zustand store
      hooks/         useLocationTracking + animation hooks
      utils/         api.js (axios) + helpers.js
      styles/        global.css (design tokens + component classes)
  backend/           Express API
    routes/          vibeRoutes, lorePinRoutes, venueRoutes
    controllers/     pulse, lore, venue, admin
    models/          VibePost (TTL 6h), LorePin, Venue, BannedDevice
    middleware/      deviceId, errorHandler, auth
  ai-service/        Python FastAPI — audio + video analysis

---

## Quick Start

### 1. Backend

cd backend
cp .env.example .env        # fill in MONGODB_URI + JWT_SECRET
npm install
npm run dev                 # http://localhost:5000

### 2. Frontend

cd frontend
cp .env.example .env.local  # set VITE_API_URL if backend is remote
npm install
npm run dev                 # http://localhost:3000

### 3. AI Service (optional for full pipeline)

cd ai-service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

---

## Deployment

### Frontend (Vercel)
- Import the frontend/ folder as a Vercel project
- Set VITE_API_URL env var to your backend URL
- Build command: npm run build
- Output dir: dist

### Backend (Railway / Render)
- Connect the backend/ folder
- Set all .env.example variables in the dashboard
- Start command: node server.js

### MongoDB Atlas
- Create a free M0 cluster
- Enable the 2dsphere index on VibePost.location for geo queries
- The TTL index (6h) on VibePost.expiresAt auto-deletes old vibes

---

## Design System

All CSS design tokens live in src/styles/global.css:

  --midnight   #0B0B0F   page background
  --obsidian   #111117   sheet / panel background
  --pink       #FF2A85   primary neon / record button
  --cyan       #00F2FE   active state / user dot / lore
  --violet     #8A2BE2   secondary accent
  --amber      #FF9F0A   warnings / riddim genre

Utility classes: .glass, .chip, .chip.active-pink, .sheet, .fab-record,
  .nav-dock, .lore-card, .live-badge, .stat-badge, .toast, .spinner,
  .wave-bar, .gradient-text, .filter-scroll

---

## Key Flows

1. User opens app -> location acquired -> dark map loads -> genre chips appear
2. User taps genre chip -> heatmap re-fetches with filter
3. User holds FAB -> RecordOverlay opens -> mic captures audio -> AI returns genre + tempo -> vibe posted -> socket broadcasts -> all maps update
4. User taps Lore tab -> LoreSheet slides up -> scrollable lore cards
5. Admin visits /admin-portal -> JWT login -> can purge posts / ban devices

---

## License
MIT
