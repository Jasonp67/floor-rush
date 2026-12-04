---
name: coaching-messaging
description: How to coach Jason on phone while trading — message cadence, open-position management, and when NOT to enter. Use for live status, coaching screenshots, or overnight/next-day check-ins.
---

# Coaching & messaging

## Cadence (after live-monitor lesson)

- Do **not** spam identical WAIT lines every 60s.
- Only ping when **state changes**: stack flip, setup ready, official BUY/SELL, invalidate, or news caution flips.
- Default quiet mode: user asks, or a scheduled brief (morning / pre-high-impact).
- When quiet, keep answers short: **action · stack · Entry|SL|TP** (if levels exist).

## Status line shape

```
WAIT|BUY|SELL — reason
M1/M5/M15/H1 stack
Entry ~ X | SL Y | TP Z   (omit if none)
(HH:MM Europe/Dublin)
```

## Entry discipline (hard coaching)

- Price tagging a **previous entry** is **not** a signal.
- Need **M5 trigger + M1 confirm**, M15 not opposing, news not in hard conflict.
- If M5 RSI ≥ 70 on a long (or ≤ 30 on a short): **stretched** — wait for pullback/cool-off, do not chase.
- Already in profit: **manage**, don’t add because the bot reprinted levels.

## Open trade management

1. Protect winners — move SL to breakeven / lock structure once +1R-ish.
2. Don’t add size on a small account when margin is already heavy.
3. Manage off **broker marks**, not Yahoo GC=F (feeds differ).
4. Into HIGH calendar prints (FOMC/CPI/NFP): protect or reduce before the release.

## Weekly rhythm

- Sunday/Monday: call `get_week_calendar` and walk the HIGH events.
- Mark stand-aside windows ±30–60m around FOMC / CPI / NFP / PCE.
- Midweek: only trade clean M1+M5 when calendar is clear.
