---
name: week-plan
description: Monday–Friday XAUUSD trading plan for the current week (sessions, FOMC/CPI stand-aside, official entry rules). Use for weekly planning or Monday briefings.
---

# Week plan — Mon 7 Dec → Fri 11 Dec 2026 (Europe/Dublin)

## Mission

Paper/manual XAUUSD only. Official BUY/SELL only when the **edge gate** is open. Otherwise coach WAIT with HTF/EMA watch levels.

**Process (Douglas):** this week is judged on adherence over ≥20-trade sample thinking — not on “winning FOMC.” Accept risk or stand aside; no revenge after prints.

### Full-reliance protocol (Jason — Mon 7 Dec)

Jason will follow bot signals only **and wants multiple trades Monday to stress-test training** (override of default 1/day study rule for this test day).

1. **SEND only** when `officialOk` / phoneStatus is BUY or SELL — never invent discretionary entries.
2. **WAIT means flat** — no “close enough” chases or early entries at old levels.
3. Ticket always includes **Entry · SL · TP · 0.01 lot (~€8–12 risk)** — broker marks, not Yahoo.
4. **Monday test cap: up to 3 official tickets** if the edge gate re-opens after the prior trade is fully closed.
5. **No stacking** — one position at a time. No revenge re-entry in the same 15m after an SL.
6. **Daily circuit breaker:** stop new official risk if day is down ~**€25** (~3 full SLs) — training test ends; account survives.
7. Bot still does **not** place broker orders — he must tap the ticket in his app.
8. Into doubt: prefer WAIT. Do not lower the gate just to “get more trades.”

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

### Monday 7 Dec — armed watch (chart study Sun 6 Dec ~18:40 Dublin)
- **HTF short** (mark ~3783 vs daily EMA50 ~3945 / EMA200 ~4245). Week bounced hard (+~5% off week-open ~3590 after weak NFP) — still counter-trend inside HTF short.
- **Primary official idea:** SELL pullback only. Watch **M5 EMA12 ~3804.6** · provisional **SL ~3813.6 · TP ~3782** (2.5R). Need M5 short + M1 confirm in **London** (prefer) or overlap.
- **Now:** mark ~**21–3 ATR through** plan EMA → **WAIT for return** — do not chase the dump/extension (ZONE / mark-through rule).
- Structure notes: Fri spike high ~**3821.8**; London 4 Dec printed several HTF-aligned short PBs near **3660–3682** (historical sample only). H1 still bullish bounce — wait M15 not opposing the short.
- Invalidate HTF short only if daily reclaims **EMA50 ~3945** with persistent M5 longs.
- Targets 2.5R+; no Asia; journal discretionary separately. Signal path verified READY (`get_trade_signal` → phoneStatus/copyPaste).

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

## Risk for Jason’s live account (~€80 — micro)

Jason wants faster growth and is willing to be riskier. Still: **high lots on gold with €80 is ruin**, not edge. One wide stop or FOMC spike can zero the account.

**Monday micro rules (locked)**
- Equity ~**€80**. Riskier mode = risk about **€8–12 per official ticket** (~10–15%), **not** max leverage.
- Prefer **0.01 lot** (or broker minimum). Do **not** jump to 0.05/0.1 — that can wipe on one SL.
- **Default:** max 1 official/day (study). **Mon 7 test override:** up to **3** sequential official tickets (0.01 lot), circuit-break at ~−€25. No stacking / no revenge same-15m.
- Honor full SL; plan TP 2.5R. Do not default BE at +1R.
- **Flat into Wed FOMC / Thu CPI** with this balance — calendar spikes are account killers at micro size.
- Broker marks for SL — not Yahoo. Margin: if free margin &lt; ~40% after entry, size is too big — cut lot.

## Tools

- `get_week_calendar` — board + plan text
- `get_strategy_study` — live edge grade
- `get_trade_signal` — ticket / phoneStatus
- `node scripts/backtest-edge.mjs` — re-run offline test when rules change
