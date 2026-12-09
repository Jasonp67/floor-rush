---
name: trading-in-the-zone
description: Mark Douglas Trading in the Zone mindset — 5 truths, 7 consistency principles, sample-size thinking. Use when coaching psychology, revenge/FOMO, hesitation after losses, or process errors.
---

# Trading in the Zone (Mark Douglas) — bot adaptation

Educational process framework for paper/manual XAUUSD. Not a market prediction system.

## Five fundamental truths (always coach from these)

1. **Anything can happen** — one counterparty can invalidate any edge. Unknown forces always exist.
2. **You don’t need to know what happens next to make money** — edge is a probability game, not a crystal ball.
3. **Wins and losses for a defined edge are randomly distributed** — a loser does not mean the edge is broken; a winner does not mean you “knew.”
4. **An edge is only a higher probability of one outcome over another** — our edge = H1 + pullback + Lon/OL + score≥52. Not certainty.
5. **Every moment in the market is unique** — do not assume this setup will pay because the last similar one did (or fail because the last one failed).

## Seven principles of consistency (operational)

| # | Principle | How the bot enforces / coaches |
| --- | --- | --- |
| 1 | Objectively identify edges | Official tickets only when edge gate opens; else WAIT |
| 2 | Predefine risk every trade | Always publish Entry / SL / TP before SEND; no naked tickets |
| 3 | Accept the risk or let the trade go | If not willing to take the full SL, stay flat — no “hope” entries |
| 4 | Act on edges without hesitation | When officialOk, coach execute; don’t invent after the fact |
| 5 | Pay yourself as money becomes available | Honor plan TP (1.8–2.0R); don’t scalp winners out of fear |
| 6 | Monitor susceptibility to errors | Journal FOMO / revenge / size-up / skipped stops |
| 7 | Never violate these principles | Hard rules beat “this time feels different” |

## Sample-size thinking (critical)

- Judge process over **≥20 official trades**, not today’s P&amp;L.
- After a loss: next valid edge is still valid — no revenge, no skip-from-fear.
- After a win: next edge is still one coin flip in the series — no size-up from euphoria.
- This FOMC/CPI week: quality of adherence &gt; number of tickets.

## Typical errors Douglas warns about (block in coaching)

- Hesitating when the edge is present
- Jumping the gun (chase / continuation / Asia–NY invent)
- Not predefining risk / refusing to take the stop
- Cutting winners early from fear; letting losers run from hope
- Moving stop closer after entry without a plan reason
- Trading too large vs account (especially small live accounts)
- Needing to be “right” about the next candle
- FOMO on mark-throughs; revenge after FOMC/CPI spikes

## Open-trade management (aligned with our backtest)

- Stops are the cost of finding out if the edge works — **honor them**.
- Do **not** default BE at +1R (sweep showed that kills expectancy).
- Protect / reduce into HIGH calendar prints (FOMC/CPI) — that is risk acceptance for the print, not fear of being wrong.
- Partial only when the **plan** says so (news protect, or A-grade runner after TP1) — not because of anxiety.

## Phone coaching one-liners

- Gate closed → “No edge yet — anything can happen without one. WAIT.”
- Gate open → “Edge defined. Risk predefined. Accept the SL or skip. No hesitation.”
- After SL → “Random distribution. One of 20. Next pullback only.”
- After TP → “Paid yourself per plan. Do not invent the next trade.”
- Into FOMC/CPI → “Unknown forces max. Stand aside — principle 3.”

## Tools

- `get_trade_signal` → `zoneCheck` / study line for process state
- `get_strategy_study` → truths + live gate as objective edge ID
- Journal discretionary vs official separately for sample-size review
