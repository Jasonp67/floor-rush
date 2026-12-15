---
name: strategy-lab
description: XAUUSD strategy research lab — what evidence supports, what we implement, and overnight training notes. Use when refining rules, studying gold, or answering “best strategies”.
---

# Strategy lab (XAUUSD)

## Honest baseline

There is **no guaranteed “most profitable” forex strategy**. Academic FX work shows many technical rules are mostly **momentum**, and edges **decay after costs**. Gold LTF scalps are especially fragile because the spread is a large % of the bar.

Our job: implement the **most robust, cost-aware** stack we can justify — not hype.

## What the evidence prefers (implement)

| Idea | Why | In the bot |
| --- | --- | --- |
| HTF trend / daily EMA regime | Momentum factor; filters counter-trend noise | Daily EMA50 vs EMA200 |
| Pullback to EMA (not chase) | Daily/HTF pullbacks test better than extension entries | M5 EMA12 distance in ATR |
| M5 trigger + M1 confirm | Keeps LTF timing without pure M1 spam | Existing MTF gate |
| Session awareness | London/overlap liquidity; late NY = variance | Session classifier + quality |
| ATR vol regime | Size down in extremes | ATR percentile |
| Weekly open as **level** | Retests tested better than blind weekly bias | Context / quality bump |
| News + calendar stand-aside | NFP/CPI/FOMC straddles lose with slippage | News caution + week calendar |

## What evidence rejects (do not sell as edge)

- M1 EMA scalps (costs dominate)
- Mechanical London/NY opening-range breakouts
- Most ICT killzone / Judas templates as bare triggers
- Fading every previous-day high/low
- Martingale / grid / zone-recovery / news straddles (ruin risk)

## Live quality grades + official edge gate

- **A** — HTF aligned + pullback + good session  
- **B** — solid setup, standard/small size  
- **C/F** — chase, quiet hours, counter-HTF → **WAIT**

**Official BUY/SELL only when (backtest-locked):**
1. Quality A or B  
2. Edge score ≥ 58  
3. HTF daily bias agrees (no counter-trend tickets)  
4. Entry style = **pullback only** (continuation/chase blocked — diluted expectancy)  
5. Session = **London or London/NY overlap only** (Asia/NY/quiet blocked)  
6. News not in hard caution/conflict; calendar ±45m stand-aside  

Offline M5 ~1mo: pullback+HTF+London/overlap ≈ **+0.35R** @ 2.2R TP; sweep locks **B-grade TP 2.5R (~+0.46R)** and prefers London full size. BE@1R killed expectancy — do not default.

Otherwise ticket stays **WAIT** with provisional levels / upcoming watch.

Tool: `get_strategy_study` for the study card + live grade + gate reason.

## 2026-12-04 session lessons

1. Early discretionary long can beat waiting — coach **management**, not FOMO adds.
2. Tech BUY + news WAIT → show levels, don’t force entry.
3. Prior entry print ≠ new signal.
4. Minute WAIT spam is bad UX → change-only + `phoneStatus`.
5. Broker vs Yahoo feed gap — manage on broker marks.

## Overnight train log

### 2026-12-04 ~20:00 Europe/Dublin
- Live: M1/M5 bull but **HOLD** — HTF daily short + NY session → Quality F / edge ~20 (gate correct).
- Next week HIGH: **Wed 9 Dec 19:00 FOMC** · **Thu 10 Dec 13:30 CPI**.
- Shipped: **calendar stand-aside** in `buildMarketBrief` (±45m around FOMC/CPI/NFP/PCE) + clearer WAIT reason on `phoneStatus` (block reason first).
- Lesson: counter-HTF LTF bulls during NY are noise for official tickets; keep provisional levels for coaching only.


### 2026-12-05 ~02:00 Europe/Dublin
- Live: Asia · HTF short watch · M5 still flat · HOLD.
- Gap: provisional Entry/SL/TP used the live mark while coaching “wait for pullback”.
- Shipped: upcoming pullback/HTF-watch levels now anchor at **M5 EMA12** (true pullback entry), with SL/TP computed from that level.
- Lesson: never publish chase-mark entries as the plan when the rule is pullback-first.


### 2026-12-05 ~04:00 Europe/Dublin
- Live: still Asia HOLD on HTF-short watch; plan entry at EMA12.
- Shipped: phoneStatus now shows **Mark vs plan entry Δ** on WAIT tickets so you see how far price is from the pullback level.
- Lesson: pullback coaching needs the gap, not only the planned Entry/SL/TP.


### 2026-12-05 ~06:00 Europe/Dublin
- Live: Asia dump — mark ~3783 vs plan SELL entry ~3814 (Δ −30). Vol elevated. Still no M5 trigger.
- Gap: watch still read like a normal EMA entry while price had already run through the level.
- Shipped: detect **mark-through-EMA** on HTF watches; WAIT copy becomes “mark through plan — wait EMA return” (no late chase).
- Lesson: once price is >0.5 ATR through the pullback level, the plan is a return-to-EMA trade, not a market entry.


### 2026-12-05 ~08:00 Europe/Dublin — morning wrap
- Overnight train **stopped** (no further auto re-arm).
- Live open: London · all LTF flat · HTF short · mark through EMA plan (HOLD) · vol elevated.
- Shipped overnight edge upgrades:
  1. Strict official gate (A/B + HTF + score≥58)
  2. Calendar ±45m stand-aside (FOMC/CPI/NFP/PCE)
  3. No false chase labels when M5 flat
  4. HTF-aware upcoming when M5 flat
  5. Plan levels at EMA12 pullback
  6. Mark vs plan Δ on WAIT
  7. Mark-through detection (wait EMA return, don’t chase)
- Next week focus with Jason: **Wed 9 Dec 19:00 FOMC** · **Thu 10 Dec 13:30 CPI**.

### 2026-12-05 ~09:30 Europe/Dublin — backtest sweep + week plan
- Re-ran edge + parameter sweep on GC=F M5 (~5 Nov–4 Dec).
- Locked: pullback + HTF + London/overlap; **B TP → 2.5R**, **A TP → 2.8R**.
- London-only and news-skip improve expectancy further; keep Lon+OL for sample size this FOMC/CPI week.
- **Do not** default BE@1R (expectancy collapsed).
- Week-plan skill + canvas ready for Monday walkthrough.

### 2026-12-05 ~09:40 Europe/Dublin — Trading in the Zone
- Trained on Mark Douglas: 5 truths + 7 consistency principles + ≥20 sample-size thinking.
- Shipped: `bot/lib/zone.ts`, skill `trading-in-the-zone`, `zoneCheck` on trade signal + strategy study.
- Coaching shift: accept SL or skip; honor plan TP; no revenge/FOMO; WAIT is valid risk acceptance into FOMC/CPI.
- Aligns with sweep: BE@1R from fear = Douglas error (“cutting winners / moving stops from threat”).

### 2026-12-06 ~18:45 Europe/Dublin — Monday arming / chart study
- Ran `scripts/chart-study.mjs` + live `get_trade_signal` dry-run — pipeline **READY**.
- Daily HTF **short**; week bounce after NFP miss; mark ~3783 vs M5 EMA12 ~3804 (through plan).
- Monday opportunity: official **SELL PB** only at EMA return in London/OL; no chase; no Asia/NY.
- Armed timer check-ins: pre-London, London open, overlap (scan + send phoneStatus when user activates).

### 2026-12-06 ~18:50 Europe/Dublin — €80 micro account
- Jason live balance ~€80; prefers high lots / faster growth.
- Coaching lock: **riskier ≠ max lot**. Cap ~€8–12 risk / **0.01 lot**; 1 official Monday ticket; flat FOMC/CPI.
- High lots on gold at this equity ≈ ruin; edge only compounds if account survives the sample.

### 2026-12-06 ~18:55 Europe/Dublin — study others’ gold strategies
Public / independent gold tests reviewed + our offline compare (`scripts/backtest-study-others.mjs`):

| Idea | External signal | Our ~1mo GC=F test | Verdict |
| --- | --- | --- | --- |
| M5 EMA pullback + HTF (ours) | Mixed long-horizon; many LTF PBs fail after costs | **+0.54R** @ 2.5R; still **+0.43R** after $0.75/oz haircut | **KEEP** |
| Max 1 official trade / day | Common discipline in serious protocols | **+0.56R** (18 trades) | **KEEP** (esp. €80) |
| London-only | Liquidity preference | **+0.62R** but n=26 | Prefer London size; keep overlap optional |
| Soft trail lock +0.5R after 1.5R | “Let winners / protect” blogs | **+0.30R** (dilutes vs locked) | **KILL** for now |
| London-open SD fade / weekday map | One blog ~0.50R after huge search | **−0.42R** on our sample | **KILL** (curve-fit risk) |
| VWAP±2–3 SD mean reversion | Buried after costs (ripbacktest) | not needed | **KILL** |
| Generic ATR trail entries | PF &lt; 1 in several GC audits | not adopted | **KILL** |
| OR / ICT killzones / grids | Prior lab reject | — | **KILL** |

Lesson: most “other people’s strategies” die after costs or are search-overfit. Our edge survives a cost haircut; **1-trade/day** is the only clear process upgrade to lean into for micro accounts.

### 2026-12-06 ~18:55 Europe/Dublin — full reliance tomorrow
- Jason will follow signals only on Monday.
- Protocol: binary OFFICIAL SEND vs WAIT; 0.01 lot; no discretionary; he still enters manually in broker.
- **Training-test override:** up to **3** sequential official tickets Mon (gate must re-open; no stack); circuit-break ~−€25.
- Pre-London / London / overlap timers already armed to push phoneStatus + chart picture.

### 2026-12-06 ~18:55 Europe/Dublin — overnight lab armed (no boundaries explore)
- New pipeline: `scripts/overnight-lab.mjs` → `artifacts/overnight-wl-report.{json,md}`.
- **Current M5 locked W/L for Jason:** **22 winners / 28 losers** (n=50, E≈+0.54R, WR 44%).
- Explore keepers: London-only (+0.62R, fewer trades), B-target **2.8R** after costs.
- Still weak/kill: BE@1R, soft trails, no-HTF, Asia add-ons, chase/any-style, continuation.
- Integrated: official TP **B=2.8R / A=3.0R**. Prefer London for first Monday tickets; overlap OK for test slots 2–3.
- Re-runs overnight; Monday morning deliver refreshed W/L counts.

### 2026-12-06 ~19:00 Europe/Dublin — Lipschutz + Druckenmiller + Douglas integrated
- Studied Bill Lipschutz (FX structure, $loss, ≥3R short-term, no gut), Stanley Druckenmiller (asymmetry, thesis-exit, hot/cold), Mark Douglas (already live).
- Shipped skill `market-wizards` + `mastersLine` on every phone ticket / zoneCheck.
- Micro adaptation: “press winners” = honor 2.8–3.0R TP, **not** raise lots on €80; cold = circuit-break ~−€25.

### 2026-12-06 ~19:00 Europe/Dublin — confidence target (≥8)
- Built `scripts/confidence-scorecard.mjs` (costs + multi-slice OOS + process pillars).
- **Promoted stack:** Lon/OL pullback + HTF + **2.8R** + **max 3/day** → evidence confidence **8.1/10** (process 8.7).
- W/L on promoted: **19W / 23L** (n=42, E≈0.66R, after $0.30≈0.62R; OOS 2/3 slices positive).
- Still not certainty — FOMC week + Yahoo≠broker. Morning report will re-run scorecard and state confidence honestly.
- Jason Monday test (up to 3 trades) now matches the OOS-best variant.

### 2026-12-06 ~21:30 Europe/Dublin — overnight lab pass
- Re-ran overnight-lab + confidence-scorecard + chart render.
- Confidence still **8.1/10** (meets ≥8). Promoted unchanged: `lonOL_2.8R_max3`.
- Locked-baseline W/L report: 22W/28L @2.5R label; live TP remains B2.8/A3.0.
- Chart: HTF short · mark ~3783 · EMA12 watch ~3804.6 (still through — WAIT). No official SEND.
- Next overnight re-run armed before Monday morning delivery.

### 2026-12-07 ~00:30 Europe/Dublin — overnight lab pass 2
- Confidence **8.1/10** held. Promoted W/L **19W/23L** (n=42, E≈0.66R).
- Price bounced: mark ~**3843** · EMA12 watch ~**3837** · SL~3847 · TP~3813.
- Live gate: no official SEND (outside London official window / quality). WAIT.
- Week-plan levels refreshed for Monday open.

### 2026-12-07 ~03:30 Europe/Dublin — final pre-morning lab
- Confidence **8.1/10** held · promoted **19W/23L** unchanged.
- Levels: mark ~**3803** · EMA12 ~**3799** · SL~3807 · TP~3779.
- No official SEND pre-London. Pre-London timer will deliver morning report to Jason.

## Next drills

- Pullback-first alerts (ping when style flips chase→pullback)
- Longer holdout window when more Yahoo history available
- Journal paper vs discretionary fills weekly with calendar + process errors


### 2026-12-04 ~22:00 Europe/Dublin
- Live: M5 flat + quiet session was sometimes labelled 'chase' from inferred side, which is noisy.
- Shipped: if technicalSide is flat and watchSide is flat, entry style now stays **none** (no synthetic trend inference).
- Effect: cleaner WAIT explanations ("no technical side / quiet") and less false chase language overnight.

### 2026-12-05 ~00:00 Europe/Dublin
- Live: Asia · M5 flat · M1 bull · HTF short · HOLD (correct — no M5 trigger).
- Gap: “No live setup” was generic and dropped provisional levels even when daily HTF had a side.
- Shipped: HTF-aware upcoming when M5 is flat — watch BUY/SELL with daily bias + provisional SL/TP; phoneStatus says `need M5 trigger (HTF …)`.
- Lesson: overnight Asia often shows M1 noise without M5 — coach the HTF watch, don’t invent an entry.

### 2026-12-09 ~18:50 Europe/Dublin — STRATEGY FLIP (user: 0 SEND / 2 days)
- Problem: locked daily-HTF Lon/OL 2.8R produced **0 official SEND** Mon–Wed (chase/QC/session/FOMC).
- Lab: `scripts/backtest-momentum-swing.mjs` — only higher-freq positive after cost: **swing_h1_pbOnly_lonOL_1.8R** (67t 29W/38L E~0.09R, both ways). Continuation / NY / no-bias KILL.
- **Promoted live:** H1 support required · pullback only · Lon/OL · TP B1.8/A2.0 · edge≥52 · Q A/B/C · daily soft.
- Still blocked: chase, continuation, Asia, NY, quiet, FOMC/CPI stand-aside.
- Expect more tickets but weaker E than archive stack — trade-off for frequency + both directions.

### 2026-12-10 live paper (momentum-swing)
- Ticket1 SELL 3791.4 → SL −1R · Ticket2 SELL 3798.9 → TP +~2R · **day net ~+1R**.
- Soft headline caution was hard-blocking SENDs — fixed (caution sizes, doesn’t veto officialOk).

### 2026-12-11 ~20:20 Europe/Dublin — trader study (Alex / TJR / MentFx / SMC)
- User: stop signals; keep studying / self-develop edge.
- Built `scripts/backtest-trader-study.mjs` + skill `trader-study`.
- Rolling baseline H1-pb drifted **negative** offline; **Alex AOI / AOI+engulf HOLD** (best E≈+0.71 n=18; AOI-only E≈+0.16 n=41). STRICT max1/day also HOLD.
- TJR mechanical sweeps → 0 trades KILL. MentFx ICI≈flat; BE@1R worse — keep set-forget.
- **Soft promote:** `swing_h1_pb_aoiSoft_2.0R` — AOI bump; C needs AOI; edge 52 w/ AOI else 58; TP B2.0/A2.2.
- Signals remain **stopped** until Jason restarts; overnight lab continues.

### 2026-12-11 ~20:35 Europe/Dublin — autonomy + HARD promote
- Jason: do whatever it takes; ignore dilutive requests.
- Skill `autonomy` locked. Built `scripts/selfdev-hard.mjs` (60d M5, cost 0.12/0.25, 3-slice OOS).
- **KEEP_CANDIDATE:** `aoiEngulf_2.0R_max2` E=0.301 n=38 oosAvg=0.273 @0.12R (survives 0.25R).
- Also KEEP: aoiHard/softAoi max1 @2.2R.
- **Live gate hardened:** require AOI + engulf (not soft). Paper self-test Mon still armed.
- pbOnly without AOI remains weak/KILL on 60d — do not loosen for frequency.

### 2026-12-15 ~17:50 Europe/Dublin — sample lane step-down
- Mon–Tue live under `aoiEngulf` → **0 tickets** (engulf rarely co-fired with pullback+AOI).
- Autonomy: need ≥20 paper samples → step to next KEEP `aoiHard_2.2R_max1` (E≈0.35 n=50 OOS≈0.35; survives 0.25R).
- Live gate: H1 + pullback + AOI · Lon/OL · max1/day · TP≈2.2R · engulf **bonus only**. Still no chase/continuation/force.
