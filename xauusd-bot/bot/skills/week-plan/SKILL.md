---
name: week-plan
description: Monday–Friday XAUUSD trading plan for the current week (sessions, FOMC/CPI stand-aside, official entry rules). Use for weekly planning or Monday briefings.
---

# Week plan — Mon 7 Dec → Fri 11 Dec 2026 (Europe/Dublin)

## Mission

Paper/manual XAUUSD only. Official BUY/SELL only when the **edge gate** is open. Otherwise coach WAIT with H1/EMA watch levels.

**Process (Douglas):** this week is judged on adherence over ≥20-trade sample thinking — not on “winning FOMC.” Accept risk or stand aside; no revenge after prints.

### Full-reliance protocol (Jason)

Jason will follow bot signals only and wants **actionable up/down tickets** (not multi-day droughts).

1. **SEND only** when `officialOk` / phoneStatus is BUY or SELL — never invent discretionary entries.
2. **WAIT means flat** — no “close enough” chases or early entries at old levels.
3. Ticket always includes **Entry · SL · TP · 0.01 lot (~€8–12 risk)** — broker marks, not Yahoo.
4. **Day cap: up to 3 official tickets** if the edge gate re-opens after the prior trade is fully closed.
5. **No stacking** — one position at a time. No revenge re-entry in the same 15m after an SL.
6. **Daily circuit breaker:** stop new official risk if day is down ~**€25** (~3 full SLs) — training test ends; account survives.
7. Bot still does **not** place broker orders — he must tap the ticket in his app.
8. Into doubt: prefer WAIT. Do not invent tickets outside Lon/OL or during calendar stand-aside.

## Promoted stack (Fri 11 Dec — momentum-swing + Alex AOI soft)

Live Thu sample under H1-pb: **−1R then +~2R → net ~+1R**. Trader-study lab then soft-promoted Alex AOI:

| Variant | Trades | Expectancy (cost) | Verdict |
| --- | ---: | ---: | --- |
| **ALEX_aoi_engulf_h1_2.0R** | 18 | **~+0.71R** | **SOFT PROMOTE** |
| **ALEX_aoi_pb_h1_2.0R_max2** | 41 | **~+0.16R** | **SOFT PROMOTE** |
| STRICT max1/day 2.0R | 21 | ~+0.26R | Process keep |
| Baseline H1-pb only (rolling) | 58 | ~−0.11R | Tighten with AOI |
| TJR mechanical sweep | 0 | — | KILL |
| MentFx ICI / BE@1R | — | ≤0 | KILL |

**Locked rules for official tickets (now)**
1. **H1 EMA bias supports** the side (long **or** short — catch moves both ways)
2. M5 trigger + M1 confirm; M15 not opposing
3. **Pullback to M5 EMA12 only** (no chase / no continuation)
4. **London or London/NY overlap only** (no Asia / NY / quiet official entries)
5. News not in hard conflict; ±45m stand-aside on FOMC/CPI/NFP/PCE
6. Quality A/B/C and edge score ≥ **52** (H1+pullback already required)
7. Targets: **B ≈ 2.0R · A ≈ 2.2R** (stop ~1.35×ATR) — Alex set-forget bank
8. Soft **AOI** confluence (trader-study): C needs AOI; without AOI edge≥58
9. Daily EMA is **context** (soft), not a hard block when H1 agrees
10. Do **not** auto BE at +1R — honor plan TP unless news forces protect

## Calendar (HIGH)

| When (Dublin) | Event | Approach |
| --- | --- | --- |
| **Wed 9 Dec 19:00** | FOMC decision + projections | Flat new risk ±45–60m; protect opens before |
| **Wed 9 Dec 19:30** | FOMC press | Same — trade only after M5/M1 reset post-print |
| **Thu 10 Dec 13:30** | CPI + jobless claims | Stand aside ±45m; then H1-aligned pullback |

Medium: Tue ADP ~13:15 · Fri Fed speeches — size down / prefer no new risk into speeches.

## Day-by-day

### Wednesday 9 Dec (FOMC) — strategy flip day
- **New gate live:** H1 pullback both ways, Lon/OL, ~1.8R TP.
- **19:00–20:30 Dublin**: no new official tickets (calendar stand-aside) — FOMC still stands.
- After press: wait M5+M1 **pullback** with H1 support — do not chase the spike.

### Thursday 10 Dec (CPI)
- First full London under new gate (unless CPI window).
- **13:30 Dublin CPI**: stand aside ±45m.
- Post-CPI: Lon/OL H1 pullbacks; elevated ATR → prefer A/B or skip C.

### Friday 11 Dec
- Fed speeches medium — prefer manage over add.
- No revenge trading. Week review: count official vs discretionary, R multiple.

## Risk for Jason’s live account (~€80 — micro)

Jason wants faster growth and is willing to be riskier. Still: **high lots on gold with €80 is ruin**, not edge.

**Micro rules (locked)**
- Equity ~**€80**. Riskier mode = risk about **€8–12 per official ticket** (~10–15%), **not** max leverage.
- Prefer **0.01 lot** (or broker minimum).
- Up to **3** sequential official tickets/day (0.01 lot), circuit-break at ~−€25. No stacking / no revenge same-15m.
- Honor full SL; plan TP **1.8–2.0R**. Do not default BE at +1R.
- **Flat into FOMC / CPI** with this balance — calendar spikes are account killers at micro size.
- Broker marks for SL — not Yahoo.

## Tools

- `get_week_calendar` — board + plan text
- `get_strategy_study` — live edge grade
- `get_trade_signal` — ticket / phoneStatus
- `node scripts/backtest-momentum-swing.mjs` — re-run when rules change
