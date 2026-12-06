# Confidence scorecard

As of 2026-12-06T21:30:50.210Z

**Overall: 8.1/10** (target ≥8: YES)
**Process: 8.7/10**

## Promoted stack
- **lonOL_2.8R_max3**: 19W / 23L (n=42)
- E=0.663R · after cost=0.618R · oosAvg=0.112R (2/3 positive)
- Promote over baseline: true

## Baseline
- lonOL_2.8R: 21W/26L E=0.648R oosAvg=-0.007R

## Pillars
- expectancy_after_costs: 9/10 — lonOL_2.8R_max3 E@0.30=0.618R · @0.75=0.552R · 19W/23L
- walk_forward_stability: 7/10 — oosPos=2/3 · oosAvgE=0.112R · trainE=1.118R
- sample_size: 7/10 — n=42 on ~1mo M5 GC=F
- process_stack: 9/10 — Douglas·Lipschutz·Druckenmiller + official gate + micro caps + calendar
- negative_controls: 9/10 — Failed alternatives remain weaker than promoted stack
- live_readiness: 8/10 — Signal path READY · full-reliance protocol · chart + timers
- unknowns_penalty: 7/10 — OOS stability improved; still Yahoo≠broker and FOMC week risk

Confidence 8.1/10 — target MET on evidence scorecard for lonOL_2.8R_max3. Still probability not certainty (FOMC week).
