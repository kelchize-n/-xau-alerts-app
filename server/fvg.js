// server/fvg.js
// Fair value gap (FVG) detector for XAU/USD. Timeframes: 3m, 5m, 15m, 1h.
// Uses CLOSES only, to match the order block detector.
//
// Bullish gap: candle 1 high is below candle 3 low, and the middle candle
//   closes above candle 1 high. Box bottom = candle 1 high, top = candle 3 low.
// Bearish gap: the mirror image. Box bottom = candle 3 high, top = candle 1 low.
// A gap stays open until a candle CLOSE goes through its far side:
//   bullish: a close below the bottom. bearish: a close above the top.
// Gaps that cross a break in the data (the weekend) are left out.

const TF_MINUTES = { '3m': 3, '5m': 5, '15m': 15, '1h': 60 };

function toMs(t) {
  return Date.parse(String(t).replace(' ', 'T') + 'Z');
}

function detectFvgs(candles, timeframe) {
  const minutes = TF_MINUTES[timeframe];
  if (!minutes || !candles || candles.length < 3) return [];

  // A normal step between candles is one timeframe. Anything over two
  // timeframes means the data jumped (weekend cut), so skip that gap.
  const maxStep = minutes * 60000 * 2;
  const gaps = [];

  for (let i = 2; i < candles.length; i++) {
    const c1 = candles[i - 2];
    const c2 = candles[i - 1];
    const c3 = candles[i];

    const t1 = toMs(c1.time);
    const t2 = toMs(c2.time);
    const t3 = toMs(c3.time);
    if (!(t2 - t1 <= maxStep && t3 - t2 <= maxStep)) continue;

    let gap = null;
    if (c3.low > c1.high && c2.close > c1.high) {
      gap = { direction: 'bullish', bottom: c1.high, top: c3.low };
    } else if (c3.high < c1.low && c2.close < c1.low) {
      gap = { direction: 'bearish', bottom: c3.high, top: c1.low };
    }
    if (!gap) continue;

    // Filled once a later candle closes through the far side of the gap
    let filled = false;
    for (let j = i + 1; j < candles.length; j++) {
      const c = candles[j];
      if (gap.direction === 'bullish' && c.close < gap.bottom) { filled = true; break; }
      if (gap.direction === 'bearish' && c.close > gap.top) { filled = true; break; }
    }

    gaps.push({
      timeframe: timeframe,
      direction: gap.direction,
      top: gap.top,
      bottom: gap.bottom,
      startTime: c1.time,   // box starts at the first candle of the gap
      formedTime: c3.time,  // candle that completed the gap
      filled: filled,
    });
  }
  return gaps;
}

module.exports = { detectFvgs };
