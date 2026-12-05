---
name: week-plan
description: Monday–Friday XAUUSD trading plan for the current week (sessions, FOMC/CPI stand-aside, official entry rules). Use for weekly planning or Monday briefings.
---

# Week plan — Mon 7 Dec → Fri 11 Dec 2026 (Europe/Dublin)

## Mission

Paper/manual XAUUSD only. Official BUY/SELL only when the **edge gate** is open. Otherwise coach WAIT with HTF/EMA watch levels.

**Process (Douglas):** this week is judged on adherence over ≥20-trade sample thinking — not on “winning FOMC.” Accept risk or stand aside; no revenge after prints.

## Backtest lock (what we trade)

From ~1 month GC=F M5 offline tests (`scripts/backtest-edge.mjs` + `scripts/backtest-sweep.mjs`):

| Variant | Trades | Win% | Expectancy |
| --- | ---: | ---: | ---: |
| Pullback + HTF + Lon/OL @ **2.5R TP** | 55 | 42% | **+0.46R** |
| Pullback + HTF + **London only** | 29 | 45% | +0.43R |
| Same + news-window skip | 55 | 44% | +0.40R |
| Pullback + HTF + Lon/OL @ 2.2R TP | 57 | 42% | +0.35R |
| Pullback **without** HTF | 135 | 35% | +0.11R |
| BE stop @ 1R | — | — | **Kills edge** — do not default |

**Locked rules for official tickets**
1. Daily HTF aligned (EMA50/200)
2. M5 trigger + M1 confirm; M15 not opposing
3. **Pullback to M5 EMA12 only** (no chase / no continuation)
4. **London or London/NY overlap only** (no Asia / NY / quiet official entries)
5. News not in hard conflict; ±45m stand-aside on FOMC/CPI/NFP/PCE
6. Quality A/B and edge score ≥ 58
7. Targets: **B ≈ 2.5R · A ≈ 2.8R** (stop ~1.4×ATR pullback). Prefer **London full size**, overlap half/standard.
8. Do **not** auto BE at +1R — let winners run to plan TP unless news forces protect.

## Calendar (HIGH)

| When (Dublin) | Event | Approach |
| --- | --- | --- |
| **Wed 9 Dec 19:00** | FOMC decision + projections | Flat new risk ±45–60m; protect opens before |
| **Wed 9 Dec 19:30** | FOMC press | Same — trade only after M5/M1 reset post-print |
| **Thu 10 Dec 13:30** | CPI + jobless claims | Stand aside ±45m; then pullback with HTF only |

Medium: Tue ADP ~13:15 · Fri Fed speeches — size down / prefer no new risk into speeches.

## Day-by-day

### Monday 7 Dec
- London open plan: confirm daily HTF (likely short if still below EMA50/200).
- Only take **pullback** tickets in London/overlap; prefer London for full size.
- Targets 2.5R+; no Asia entries. Journal discretionary opens separately.

### Tuesday 8 Dec
- ADP medium — avoid entries 12:45–13:45 Dublin if trading small.
- Same edge gate. Build toward Wed: reduce overnight size into FOMC.

### Wednesday 9 Dec (FOMC)
- Morning London: A/B pullbacks OK if HTF clear and not within stand-aside yet.
- **By 18:00 Dublin**: protect or flatten discretionary risk before FOMC.
- **19:00–20:30**: no new official tickets (calendar stand-aside).
- After press: wait M5+M1+pullback in HTF direction — do not chase the spike.

### Thursday 10 Dec (CPI)
- **13:30 Dublin CPI**: stand aside ±45m.
- Post-CPI: only London/overlap pullbacks with HTF; expect elevated ATR → prefer A-grade or skip.

### Friday 11 Dec
- Fed speeches medium — prefer manage over add.
- No revenge trading. Week review: count official vs discretionary, R multiple.

## Risk for Jason’s small live account

- Prefer **manage** existing risk per plan over adding (honor SL; plan TP).
- Do not default BE at +1R; protect/flatten into FOMC/CPI only.
- Max one official idea at a time; no stacking into FOMC/CPI.
- Broker marks for SL — not Yahoo.
- After a stop: next Lon/OL pullback is still one of the sample — no revenge size.

## Tools

- `get_week_calendar` — board + plan text
- `get_strategy_study` — live edge grade
- `get_trade_signal` — ticket / phoneStatus
- `node scripts/backtest-edge.mjs` — re-run offline test when rules change
