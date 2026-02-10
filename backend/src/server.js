import express from 'express';
import cors from 'cors';
import axios from 'axios';
import http from 'http';
import { Server } from 'socket.io';
import { blackScholesPriceAndDelta } from './blackScholes.js';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

const PORT = process.env.PORT || 4000;
const POLL_INTERVAL_MS = 3000;

app.use(cors());
app.use(express.json());

const marketState = {
  symbol: '^NSEI',
  price: 0,
  previousClose: 0,
  change: 0,
  changePercent: 0,
  timestamp: null,
  history: []
};

const positions = [];
let nextPositionId = 1;

const buildQuoteUrl = () =>
  'https://query1.finance.yahoo.com/v7/finance/quote?symbols=%5ENSEI';

const syncQuote = async () => {
  try {
    const { data } = await axios.get(buildQuoteUrl(), {
      timeout: 5000,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const quote = data?.quoteResponse?.result?.[0];
    if (!quote?.regularMarketPrice) {
      return;
    }

    marketState.price = quote.regularMarketPrice;
    marketState.previousClose = quote.regularMarketPreviousClose || marketState.previousClose;
    marketState.change = quote.regularMarketChange ?? marketState.price - marketState.previousClose;
    marketState.changePercent =
      quote.regularMarketChangePercent ??
      ((marketState.change / Math.max(marketState.previousClose, 1)) * 100);
    marketState.timestamp = new Date().toISOString();
    marketState.history.push({
      time: marketState.timestamp,
      price: marketState.price
    });
    if (marketState.history.length > 300) {
      marketState.history.shift();
    }

    io.emit('nifty-tick', {
      ...marketState,
      positions: positions.map(simulatePosition)
    });
  } catch (error) {
    console.error('Failed to fetch NIFTY quote:', error.message);
  }
};

const simulatePosition = (position) => {
  const bs = blackScholesPriceAndDelta({
    spot: marketState.price || position.createdSpot,
    strike: Number(position.strike),
    timeToExpiry: Number(position.daysToExpiry) / 365,
    volatility: Number(position.volatility),
    riskFreeRate: Number(position.riskFreeRate),
    type: position.type
  });

  const currentValue = bs.price;
  const pnlPerUnit = currentValue - Number(position.avgPrice);
  const totalPnl = pnlPerUnit * Number(position.qty);

  return {
    ...position,
    currentValue,
    delta: bs.delta,
    gamma: bs.gamma,
    pnlPerUnit,
    totalPnl
  };
};

app.get('/api/market', (_req, res) => {
  res.json({
    ...marketState,
    positions: positions.map(simulatePosition)
  });
});

app.post('/api/positions', (req, res) => {
  const { strike, type, avgPrice, qty, daysToExpiry = 7, volatility = 0.18, riskFreeRate = 0.065 } = req.body;

  if (!strike || !avgPrice || !qty || !['call', 'put'].includes(type)) {
    return res.status(400).json({ error: 'Invalid position payload.' });
  }

  const position = {
    id: nextPositionId++,
    strike: Number(strike),
    type,
    avgPrice: Number(avgPrice),
    qty: Number(qty),
    daysToExpiry: Number(daysToExpiry),
    volatility: Number(volatility),
    riskFreeRate: Number(riskFreeRate),
    createdAt: new Date().toISOString(),
    createdSpot: marketState.price || Number(strike)
  };
  positions.push(position);

  return res.status(201).json(simulatePosition(position));
});

io.on('connection', (socket) => {
  socket.emit('nifty-tick', {
    ...marketState,
    positions: positions.map(simulatePosition)
  });
});

server.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
  syncQuote();
  setInterval(syncQuote, POLL_INTERVAL_MS);
});
