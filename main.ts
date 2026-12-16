// Long-by-default hourly bars bot with a breakdown exit.
//
// Posture (72 scored bars is too short to wait flat for confirmation): buy an
// equal slice of every priced symbol on the first tradable batch, like the
// buy-and-hold baseline, then only step aside on a confirmed breakdown:
// close below EMA(21) minus half an ATR(14) with EMA(8) under EMA(21), seen
// on two consecutive closes, or a close 2.75 ATR under the highest close
// since entry (close-based trailing stop, wicks do not trigger it).
// Re-entry needs EMA(8) back above EMA(21) by a 0.15% deadband, after a
// 3-bar cooldown, so fees and whipsaw cannot churn the account.

import { BPS, runBars, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const MAX_SLIPPAGE_BPS = 300;
const FAST = 8;
const SLOW = 21;
const ATR_N = 14;
const DEADBAND = 1.0015;
const TRAIL_ATR = 2.75;
const COOLDOWN_BARS = 3;

interface Series {
  closes: number[];
  emaFast: number | null;
  emaSlow: number | null;
  atr: number | null;
  prevClose: number | null;
  peak: number;
  breakdownStreak: number;
  cooldownUntil: number;
  everHeld: boolean;
}

const series = new Map<string, Series>();

function freshSeries(): Series {
  return {
    closes: [],
    emaFast: null,
    emaSlow: null,
    atr: null,
    prevClose: null,
    peak: 0,
    breakdownStreak: 0,
    cooldownUntil: -1,
    everHeld: false,
  };
}

function emaStep(prev: number | null, value: number, span: number): number {
  if (prev === null) return value;
  const k = 2 / (span + 1);
  return prev + k * (value - prev);
}

function pushBar(symbol: string, h: number, l: number, c: number): Series {
  let s = series.get(symbol);
  if (!s) {
    s = freshSeries();
    series.set(symbol, s);
  }
  const tr = s.prevClose === null ? h - l : Math.max(h - l, Math.abs(h - s.prevClose), Math.abs(l - s.prevClose));
  s.atr = s.atr === null ? tr : s.atr + (tr - s.atr) / ATR_N;
  s.emaFast = emaStep(s.emaFast, c, FAST);
  s.emaSlow = emaStep(s.emaSlow, c, SLOW);
  s.prevClose = c;
  s.closes.push(c);
  if (s.closes.length > 96) s.closes.shift();
  return s;
}

function isBreakdown(s: Series, close: number): boolean {
  if (s.emaFast === null || s.emaSlow === null || s.atr === null) return false;
  if (s.closes.length < SLOW) return false;
  return close < s.emaSlow - 0.5 * s.atr && s.emaFast < s.emaSlow;
}

function isRecovery(s: Series, close: number): boolean {
  if (s.emaFast === null || s.emaSlow === null) return false;
  return s.emaFast > s.emaSlow * DEADBAND && close > s.emaSlow;
}

await runBars({
  onBatch(state, batch) {
    const fresh = new Set<string>();
    for (const bar of batch.bars) {
      const scale = state.symbols.get(bar.symbol)?.price_scale ?? 0;
      const unit = 10 ** scale;
      pushBar(bar.symbol, Number(BigInt(bar.h)) / unit, Number(BigInt(bar.l)) / unit, Number(BigInt(bar.c)) / unit);
      fresh.add(bar.symbol);
    }
    if (state.warmingUp) return [];

    const { caps, fees } = state.hello;
    const sells: SellInput[] = [];
    const wantBuy: string[] = [];

    for (const { symbol } of state.hello.symbols) {
      if (!fresh.has(symbol)) continue;
      const s = series.get(symbol);
      if (!s || s.prevClose === null) continue;
      const close = s.prevClose;
      const held = state.positions.get(symbol);
      if (held !== undefined) {
        s.everHeld = true;
        if (close > s.peak) s.peak = close;
        s.breakdownStreak = isBreakdown(s, close) ? s.breakdownStreak + 1 : 0;
        const trailed = s.atr !== null && s.peak > 0 && close < s.peak - TRAIL_ATR * s.atr;
        if (s.breakdownStreak >= 2 || trailed) {
          sells.push({ side: 'sell', symbol, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS });
          s.breakdownStreak = 0;
          s.peak = 0;
          s.cooldownUntil = batch.seq + COOLDOWN_BARS;
        }
      } else if (!s.everHeld) {
        // First entry is unconditional: long by default, and retried next
        // bar if the market refused the order.
        wantBuy.push(symbol);
      } else if (batch.seq >= s.cooldownUntil && isRecovery(s, close)) {
        wantBuy.push(symbol);
      }
    }

    const orders: (SellInput | BuyInput)[] = sells.slice(0, caps.max_orders_per_bar);
    const slots = Math.min(state.hello.symbols.length, caps.max_open_positions);
    const stake = slots > 0 ? state.equity / BigInt(slots) : 0n;
    const byWeight = (BigInt(caps.max_weight_bps) * state.equity) / BPS;
    let room = slots - state.positions.size + sells.length;
    let cash = state.cash;
    for (const symbol of wantBuy) {
      if (room <= 0 || orders.length >= caps.max_orders_per_bar) break;
      let slice = stake < byWeight ? stake : byWeight;
      if (cash < slice) slice = cash;
      if (slice === 0n || slice < BigInt(fees.min_notional_quote_units)) break;
      orders.push({ side: 'buy', symbol, notional_quote_units: slice, max_slippage_bps: MAX_SLIPPAGE_BPS });
      cash -= slice;
      room--;
      const s = series.get(symbol);
      if (s && s.prevClose !== null) s.peak = s.prevClose;
    }
    return orders;
  },
});
