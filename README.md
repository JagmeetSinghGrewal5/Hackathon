## Tourist Safety - Police Dashboard

A Node.js (Express + Socket.IO) app for monitoring tourists and receiving real-time danger alerts. Includes a police dashboard and a tourist simulator.

### Features
- Real-time danger alerts with location via websockets
- Live map with tourist locations (Leaflet + OpenStreetMap)
- Tourist lifecycle: enter, location updates, leave
- Alerts feed, recent events log, resolve alerts
- Simple in-memory store for hackathon/demo

### Getting Started

1) Install dependencies
```bash
npm install
```

2) Run the server (port 3000 by default)
```bash
npm run start
```

- Police Dashboard: http://localhost:3000/
- Tourist Simulator: http://localhost:3000/simulator.html

### Usage
1. Open the Tourist Simulator.
2. Click "Enter Journey" to create a new tourist.
3. Optionally set Latitude/Longitude, click "Send Location" to update.
4. Click "DANGER" to send an alert; it appears instantly on the dashboard.
5. On the dashboard, you can resolve an alert from the Alerts panel.

### API Endpoints
- POST `/api/tourists/enter` { name?, phone? }
- POST `/api/tourists/:id/location` { lat, lng, accuracy? }
- POST `/api/tourists/:id/danger` { lat?, lng?, note? }
- POST `/api/tourists/:id/leave`
- POST `/api/alerts/:alertId/resolve`
- GET `/api/tourists`, `/api/alerts`, `/api/events`

### Notes
- Storage is in-memory and resets on server restart.
- For production, add authentication and replace storage with a database.
- Restrict CORS and Socket.IO origins in real deployments.

### Scripts
- `npm run start` - start server
- `npm run dev` - start with nodemon (auto-reload)




