---
name: trader-study
description: Ongoing study of public traders (Alex Gonzalez, TJR, MentFx, gold SMC) mapped to testable XAUUSD rules. Use when refining edge or answering trader comparisons.
---

# Trader study lab (self-development)

Signals are paused when Jason says stop — research continues. Promote **only** what beats the live baseline after cost on `scripts/backtest-trader-study.mjs`.

## Honesty rules

- Influencer win-rate claims are **not** evidence.
- Independent audits of Alex “set & forget” and mechanical TJR SMC often fail out of sample — we extract mechanics, then test on GC=F.
- Sample sizes under ~20 trades = provisional. Judge process over ≥20 official tickets.

## Studied traders → transferable ideas

| Trader | Core idea | Offline GC=F verdict (2026-12-11) | What we keep |
| --- | --- | --- | --- |
| **Alex Gonzalez** (FXAlexG) | HTF bias + multi-touch AOI + engulf + set-forget ≥1:2 · sniper not machine gun | **AOI / AOI+engulf HOLD** (E≈+0.16–0.71) | Soft AOI confluence; engulf quality bump; ~2.0R set-forget; prefer ≤2 tickets/day |
| **TJR** | Liquidity sweep → BOS/IFVG → NY open window · partials + BE | Mechanical sweep filters **0 trades / KILL** on our proxy | Process only: patience, one A-setup mindset — **not** hard sweep gate |
| **MentFx** | Context + ICI (impulse–correction–impulse) · BE@1R · 1:3 | ICI ≈ flat/KILL; **BE@1R worse** | Keep pullback-after-impulse as description of pullback; **no BE@1R** |
| **Gold SMC** (generic) | Sweep + POI + CHoCH · Lon/NY | Sweep+AOI hard combo **KILL** (too rare) | Session preference already Lon/OL; stand-aside on red-folder news |

## Live paper sample (Thu 10 Dec)

Under prior H1-pb gate: SELL −1R (SL) then SELL +~2R (TP) → **net ~+1R**. That validates “catch move → bank TP” behavior; it does **not** prove long-run edge alone.

## Current promote (`swing_h1_pb_aoiSoft_2.0R`)

1. H1 supports · M5/M1 pullback · Lon/OL  
2. Soft **AOI** (edge≥52 with AOI; ≥58 without; C needs AOI)  
3. Engulf = quality bump, not mandatory  
4. TP A≈2.2R / B≈2.0R / C≈1.8R · no BE@1R  
5. Calendar stand-aside unchanged  

## Self-dev loop

- Re-run: `node scripts/backtest-trader-study.mjs` → `artifacts/trader-study-lab.json`
- Log notes in `strategy-lab` skill after each overnight pass
- Next drills: softer sweep proxy, H4 AOI (Alex weekly/daily closer), OOS slices, cost stress $0.75/oz

## Paper self-test (Jason watches; bot papers)

Jason is **not** trading live until confidence improves. Bot runs **paper** official tickets when forex/gold is open:

1. SEND only `officialOk` under `swing_h1_pb_aoiSoft_2.0R`
2. Target **>1 trade** when real setups appear — **never force**
3. Prefer ≤2 / hard max 3 per day · 0.01 lot · no stacking
4. Every paper fill → Entry/SL/TP to Jason + journal `/cursor/stores/self/xauusd-paper-journal.json`
5. Manage set-forget to TP/SL; report running sample R
6. Circuit-break day ~−3R then stop new paper risk

## Do not promote

- Raw ICT killzones / Judas as sole trigger  
- Martingale / grids / news straddles  
- BE@1R as default  
- Hard TJR sweep requirement (starves tickets with no E gain here)
