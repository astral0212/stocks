# NIFTY 50 Live Option Simulator

A full-stack demo app with:
- **React + Vite frontend** showing live NIFTY 50 line chart, daily move, position form, and P/L chart.
- **Node + Express + Socket.IO backend** that polls live NIFTY quote every 3 seconds and streams ticks to clients.
- **In-memory simulated options positions** priced by **Black–Scholes** (price + delta + gamma).

## Project structure

- `backend/` – API + websocket server
- `frontend/` – React UI

## Run locally

### 1) Install dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2) Start backend

```bash
cd backend
npm run dev
```

Backend runs on `http://localhost:4000`.

### 3) Start frontend

```bash
cd frontend
npm run dev
```

Frontend runs on `http://localhost:5173`.

## API

### `GET /api/market`
Returns the latest NIFTY quote, history, and simulated positions.

### `POST /api/positions`
Creates an in-memory simulated position:

```json
{
  "strike": 25000,
  "type": "call",
  "avgPrice": 120,
  "qty": 50,
  "daysToExpiry": 7,
  "volatility": 0.18,
  "riskFreeRate": 0.065
}
```

## Notes

- Source quote endpoint: Yahoo Finance quote API for `^NSEI`.
- No database is used; positions reset on backend restart.
