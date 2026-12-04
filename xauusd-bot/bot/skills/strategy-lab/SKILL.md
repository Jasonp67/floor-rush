---
name: strategy-lab
description: Overnight / between-session strategy training notes for XAUUSD Bot. Use when refining rules, reviewing session mistakes, or preparing the next trading day.
---

# Strategy lab (session lessons)

## 2026-12-04 live session — takeaways

1. **Early discretionary long** (~3759) beat waiting for bot confirmation — coaching must cover management of early fills, not shame them.
2. **Official WAIT while tech BUY** was correct under news conflict — still show Entry/SL/TP as provisional, never as “must enter”.
3. **Price revisiting prior entry ≠ signal** — user asked to re-enter; answer is M1+M5+stretch+news, not the number.
4. **Minute spam** of identical WAIT lines is bad UX — switch to change-only + phoneStatus.
5. **Broker vs Yahoo feed gap** (~15–20 pts) — always coach on broker marks for SL moves.
6. **Small account** (≈€45 bal, 0.05 lots): protect first; no adds.

## Rule upgrades shipped

- RSI stretch filter on live entry (M5 ≥70 long / ≤30 short → wait pullback).
- `phoneStatus` short line on every ticket.
- `get_week_calendar` for Mon–Sun gold USD events (Dublin).
- Playbook: manage > chase; calendar stand-aside; change-only messaging.

## Next drills (when user returns)

- Walk next-week calendar together (FOMC / CPI week).
- Define personal risk: max lots, max daily loss, stand-aside windows.
- Optional: pullback-entry mode (enter on M1 dip into M5 trend) as an alternate to breakout chase.
- Optional: session journal of paper trades vs live discretionary fills.
