---
name: xauusd-playbook
description: How to run the XAUUSD paper-trading workflow — market brief, size, trade, and report. Use when the user asks to trade gold, check XAUUSD, or manage the paper account.
---

# XAUUSD paper playbook

## Default flow

1. Call `get_market_brief` (preferred one-shot: news + quote + signal).
2. Read `action`, `alignment`, `size.suggestedOunces`, and `caution`.
3. If `action` is `wait` or `stay_flat`, explain why and do not open unless the user overrides.
4. If `action` is `open_long` or `open_short` and the user wants a trade:
   - Use `size.suggestedOunces` (or the user’s size if they name one).
   - Pass `stopLoss` / `takeProfit` from `signal` when present.
   - Call `paper_trade` with `action: "open"`.
5. Call `get_portfolio` and summarize equity and open risk.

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
