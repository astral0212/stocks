import { useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';

const API_BASE = 'http://localhost:4000';

const socket = io(API_BASE, {
  transports: ['websocket']
});

const defaultForm = {
  strike: 25000,
  type: 'call',
  qty: 50,
  avgPrice: 120,
  daysToExpiry: 7,
  volatility: 0.18,
  riskFreeRate: 0.065
};

function App() {
  const [market, setMarket] = useState({
    price: 0,
    change: 0,
    changePercent: 0,
    history: [],
    positions: []
  });
  const [positionForm, setPositionForm] = useState(defaultForm);
  const [error, setError] = useState('');

  useEffect(() => {
    const onTick = (payload) => {
      setMarket(payload);
    };

    socket.on('nifty-tick', onTick);

    fetch(`${API_BASE}/api/market`)
      .then((res) => res.json())
      .then((data) => setMarket(data))
      .catch(() => setError('Unable to fetch initial market snapshot.'));

    return () => {
      socket.off('nifty-tick', onTick);
    };
  }, []);

  const submitPosition = async (e) => {
    e.preventDefault();
    setError('');

    const payload = {
      ...positionForm,
      strike: Number(positionForm.strike),
      qty: Number(positionForm.qty),
      avgPrice: Number(positionForm.avgPrice),
      daysToExpiry: Number(positionForm.daysToExpiry),
      volatility: Number(positionForm.volatility),
      riskFreeRate: Number(positionForm.riskFreeRate)
    };

    try {
      const res = await fetch(`${API_BASE}/api/positions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        throw new Error('Position rejected');
      }
    } catch (submitErr) {
      setError(`Failed to submit position: ${submitErr.message}`);
    }
  };

  const pnlSeries = useMemo(() => {
    return market.positions.map((pos, idx) => ({
      name: `${pos.type.toUpperCase()} ${pos.strike}`,
      index: idx + 1,
      pnl: Number(pos.totalPnl.toFixed(2))
    }));
  }, [market.positions]);

  const priceColor = market.change >= 0 ? 'up' : 'down';

  return (
    <div className="page">
      <h1>NIFTY 50 Live Option Simulator</h1>

      <section className="summary-card">
        <div>
          <p className="label">Current NIFTY 50</p>
          <h2>{market.price ? market.price.toFixed(2) : '--'}</h2>
        </div>
        <div>
          <p className="label">Daily Change</p>
          <h3 className={priceColor}>
            {market.change?.toFixed(2)} ({market.changePercent?.toFixed(2)}%)
          </h3>
        </div>
      </section>

      <section className="chart-card">
        <h3>NIFTY Price (Live Line Chart)</h3>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={market.history || []}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="time"
              tickFormatter={(v) => new Date(v).toLocaleTimeString()}
              minTickGap={40}
            />
            <YAxis domain={["dataMin - 20", "dataMax + 20"]} />
            <Tooltip labelFormatter={(v) => new Date(v).toLocaleString()} />
            <Legend />
            <Line
              type="monotone"
              dataKey="price"
              stroke="#2d8cff"
              strokeWidth={2}
              dot={false}
              name="NIFTY 50"
            />
          </LineChart>
        </ResponsiveContainer>
      </section>

      <section className="two-col">
        <form className="position-form" onSubmit={submitPosition}>
          <h3>Add Simulated Option Position</h3>
          {error && <p className="error">{error}</p>}

          <label>
            Strike Price
            <input
              type="number"
              value={positionForm.strike}
              onChange={(e) => setPositionForm((p) => ({ ...p, strike: e.target.value }))}
            />
          </label>

          <label>
            Option Type
            <select
              value={positionForm.type}
              onChange={(e) => setPositionForm((p) => ({ ...p, type: e.target.value }))}
            >
              <option value="call">Call</option>
              <option value="put">Put</option>
            </select>
          </label>

          <label>
            Quantity
            <input
              type="number"
              value={positionForm.qty}
              onChange={(e) => setPositionForm((p) => ({ ...p, qty: e.target.value }))}
            />
          </label>

          <label>
            Average Buy Price
            <input
              type="number"
              step="0.01"
              value={positionForm.avgPrice}
              onChange={(e) => setPositionForm((p) => ({ ...p, avgPrice: e.target.value }))}
            />
          </label>

          <label>
            Days to Expiry
            <input
              type="number"
              value={positionForm.daysToExpiry}
              onChange={(e) =>
                setPositionForm((p) => ({ ...p, daysToExpiry: e.target.value }))
              }
            />
          </label>

          <button type="submit">Add Position</button>
        </form>

        <div className="positions-card">
          <h3>Simulated Position P/L</h3>
          {market.positions?.length ? (
            <ul>
              {market.positions.map((pos) => (
                <li key={pos.id}>
                  <strong>
                    {pos.type.toUpperCase()} {pos.strike} x {pos.qty}
                  </strong>
                  <p>Current Option Value: ₹{pos.currentValue.toFixed(2)}</p>
                  <p>Delta: {pos.delta.toFixed(3)}</p>
                  <p className={pos.totalPnl >= 0 ? 'up' : 'down'}>
                    Total P/L: ₹{pos.totalPnl.toFixed(2)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p>No positions yet.</p>
          )}
        </div>
      </section>

      <section className="chart-card">
        <h3>P/L Line Graph</h3>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={pnlSeries}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="index" />
            <YAxis />
            <Tooltip />
            <Line type="monotone" dataKey="pnl" stroke="#22a06b" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </section>
    </div>
  );
}

export default App;
