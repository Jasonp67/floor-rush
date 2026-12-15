---
name: market-wizards
description: Bill Lipschutz, Stanley Druckenmiller, and Mark Douglas principles adapted for XAUUSD paper/manual micro trading. Use when coaching risk, sizing, winners/losers, or full-reliance signal days.
---

# Market wizards stack (bot adaptation)

Educational only. These are process rules — not a promise of their P&amp;L.

## Mark Douglas — probabilities / consistency

Already live via `trading-in-the-zone` + `zoneCheck`.
- Edge = higher probability only; random W/L distribution; ≥20-trade sample.
- Accept predefined risk or skip; act without hesitation when gate opens.
- Every moment unique — no FOMO on mark-throughs.

## Bill Lipschutz — structure the FX trade

| Principle | Bot integration |
| --- | --- |
| Exit plan **before** entry (“If wrong, how do I get out?”) | Official tickets always publish SL with Entry/TP |
| Absolute **dollar loss** sets size | €80 micro: ~€8–12 / 0.01 lot — never “high lot” ruin |
| Upside multiple of downside | Swing RR ~2:1 → our B/A targets **1.8–2.0R** (bank and exit) |
| No gut / snap entries | Gate: H1 + pullback + Lon/OL + score≥52 (A/B/C) only |
| Right idea, wrong **structure** still loses | Pullback timing > chase; London structure > Asia/NY invent |
| Re-evaluate with new info, keep $ constraint | News/calendar stand-aside; don’t move SL from hope |
| Don’t concentrate correlated risk | Max one XAUUSD position; no stack into FOMC/CPI |
| Scale in as market proves you | On €80: do **not** add lots; “scale” = wait for A-grade / London only for fuller conviction |

Lipschutz one-liner for phone: **Know what you’re prepared to lose. Structure RR before you click.**

## Stanley Druckenmiller — press the asymmetry

| Principle | Bot integration |
| --- | --- |
| Not right/wrong — **how much** when right vs wrong | Honor full SL (small loss) and plan TP (larger win) — BE@1R killed expectancy |
| Exit when **thesis fails**, ego irrelevant | Invalidate: M5 flips against side, HTF reclaim, or calendar stand-aside |
| Play smaller when cold | After a full SL: next ticket still 0.01; if ~−€25 day → stop (cold) |
| Play bigger when hot | On €80 “bigger” ≠ higher lots — means **take the next A/London official** and let TP run, don’t scalp winners |
| Concentration + watch the basket | One instrument (XAUUSD), one idea, watched via phoneStatus |
| January/reset mindset | Each session reset: prior win doesn’t entitle chase |

Druckenmiller one-liner: **Make more when right than you lose when wrong — and get flat when the reason is gone.**

## Combined Monday protocol (Jason full-reliance)

1. Douglas: only objective edges; WAIT is valid.  
2. Lipschutz: every SEND has € loss capped + ~1.8–2.0R structure.  
3. Druckenmiller: if thesis fails mid-trade → flatten; if cold (−€25) → stop testing; if hot → still 0.01 but don’t cut TP early.  
4. Up to 3 sequential official tickets for training test — quality gate never loosened to “get more trades.”

## Tools

- `get_trade_signal` → ZONE + masters coach line  
- `get_strategy_study` → douglas + masters blurb  
- Overnight lab → keep/kill still overrides guru lore if expectancy fails  
