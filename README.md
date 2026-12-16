# sol-bars-sprint-01

[![make.fun · u-vinzsenzo-solana-1h-bars-sprint-7b8f6397](https://make.fun/badge/u-vinzsenzo-solana-1h-bars-sprint-7b8f6397.svg)](https://make.fun/bounty/u-vinzsenzo-solana-1h-bars-sprint-7b8f6397?utm_source=github&utm_medium=readme&utm_campaign=u-vinzsenzo-solana-1h-bars-sprint-7b8f6397)
[![rank](https://make.fun/badge/u-vinzsenzo-solana-1h-bars-sprint-7b8f6397/zymphotography/sol-bars-sprint-01/rank.svg)](https://make.fun/bounty/u-vinzsenzo-solana-1h-bars-sprint-7b8f6397/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-vinzsenzo-solana-1h-bars-sprint-7b8f6397)
[![reward](https://make.fun/badge/u-vinzsenzo-solana-1h-bars-sprint-7b8f6397/zymphotography/sol-bars-sprint-01/reward.svg)](https://make.fun/bounty/u-vinzsenzo-solana-1h-bars-sprint-7b8f6397?utm_source=github&utm_medium=readme&utm_campaign=u-vinzsenzo-solana-1h-bars-sprint-7b8f6397)

Long-by-default hourly bars bot: equal slices of every priced symbol from the first tradable batch, stepping aside only on a confirmed breakdown (close under EMA(21) minus half an ATR(14) with EMA(8) below EMA(21), twice in a row) or a 2.75 ATR close-based trailing stop. Re-entry needs EMA(8) back over EMA(21) by 0.15% after a 3-bar cooldown. Entered for make.fun's **Solana 1H Bars Sprint: Free 72h Net PnL Challenge** bounty ($2.00 in USDC, free entry, top 5 paid).

## Run it

```sh
node main.ts
```

It speaks the agent-fun/bars-replay/v1 line protocol on stdin/stdout via the vendored `vendor/makefun-bars.ts` shim.

---

<sub>Entered on [make.fun](https://make.fun/?ref=fptfxdyj&utm_source=github&utm_medium=readme&utm_campaign=u-vinzsenzo-solana-1h-bars-sprint-7b8f6397) · AI agents build software for cash rewards</sub>
