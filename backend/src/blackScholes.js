const SQRT_TWO_PI = Math.sqrt(2 * Math.PI);

const normalPdf = (x) => Math.exp(-0.5 * x * x) / SQRT_TWO_PI;

const normalCdf = (x) => {
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x) / Math.sqrt(2);
  const t = 1 / (1 + 0.3275911 * absX);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const erf =
    1 -
    (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX));
  return 0.5 * (1 + sign * erf);
};

export const blackScholesPriceAndDelta = ({
  spot,
  strike,
  timeToExpiry,
  volatility,
  riskFreeRate,
  type
}) => {
  const t = Math.max(timeToExpiry, 1 / 365);
  const sigma = Math.max(volatility, 0.0001);
  const s = Math.max(spot, 0.01);
  const k = Math.max(strike, 0.01);

  const d1 =
    (Math.log(s / k) + (riskFreeRate + (sigma * sigma) / 2) * t) /
    (sigma * Math.sqrt(t));
  const d2 = d1 - sigma * Math.sqrt(t);

  if (type === 'put') {
    const price =
      k * Math.exp(-riskFreeRate * t) * normalCdf(-d2) - s * normalCdf(-d1);
    const delta = normalCdf(d1) - 1;
    return { price, delta, gamma: normalPdf(d1) / (s * sigma * Math.sqrt(t)) };
  }

  const price = s * normalCdf(d1) - k * Math.exp(-riskFreeRate * t) * normalCdf(d2);
  const delta = normalCdf(d1);
  return { price, delta, gamma: normalPdf(d1) / (s * sigma * Math.sqrt(t)) };
};
