---
name: xauusd-playbook
description: How to run the XAUUSD paper-trading workflow — market brief, size, trade, and report. Use when the user asks to trade gold, check XAUUSD, or manage the paper account.
---

# XAUUSD paper playbook

## Multi-timeframe setup (live entry)

- **M5** = trigger (must be long or short)  
- **M1** = confirm (must match M5 to send a live BUY/SELL)  
- **M15** = must not oppose (same side or flat OK)  
- **H1** = bias context (support = better; oppose = smaller scalp)  
- SL/TP from **M5 ATR** (tighter for live entries)

## Default flow

1. Phone / broker questions: call `get_trade_signal` and lead with `copyPaste` (shows M1/M5/M15/H1).
2. Otherwise call `get_market_brief` (news + quote + MTF).
3. Read `action`, `mtf.stackLine`, `alignment`, size, and `caution`.
4. If `action` is `wait` or `stay_flat` (or `orderType` is `FLAT`), explain which TF is blocking and do not open unless the user overrides.
5. If opening a paper trade:
   - Use suggested ounces (or the user’s size).
   - Pass `stopLoss` / `takeProfit` when present.
   - Call `paper_trade` with `action: "open"`.
6. Call `get_portfolio` and summarize equity and open risk.
7. Remind: live broker entry on phone is manual — the bot does not place broker orders.

## Fallback (if brief fails)

1. `get_news` → `get_quote` → `get_signal`
2. Same conflict / caution rules as the brief

## News topics that matter for XAUUSD

- Fed / FOMC / rate path
- USD strength and Treasury yields
- Inflation (CPI/PCE) and employment (NFP)
- Geopolitical risk (safe-haven demand)
- Gold ETF flows and central-bank buying

## Sizing

- Default start cash is $10,000 virtual USD.
- Prefer the brief’s suggested ounces.
- Cap a single open at 50 oz (tool enforced).
- Do not open a second position in the same direction without the user asking.

## Close / reset

- Close with `paper_trade` `action: "close"` (include `positionId` when needed).
- Reset only when the user clearly asks to wipe the paper account.
