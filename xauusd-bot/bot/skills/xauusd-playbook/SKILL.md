---
name: xauusd-playbook
description: How to run the XAUUSD paper-trading workflow — news, quote, signal, size, trade, and report. Use when the user asks to trade gold, check XAUUSD, or manage the paper account.
---

# XAUUSD paper playbook

## Default flow

1. Call `get_news` (Fed/USD/inflation/jobs/geopolitics drivers).
2. Call `get_quote`.
3. Call `get_signal` (hourly bars).
4. Combine:
   - If `caution` is set → warn and cut size or wait.
   - If `overallBias` conflicts with signal `side` → prefer flat / ask before opening.
   - If news and signal agree → proceed with normal size.
5. If the user wants a trade and signal side is not `flat`:
   - Suggest 0.5–2.0 oz unless they specify size (0.25–0.5 oz when caution is on).
   - Pass `stopLoss` / `takeProfit` from the signal when present.
   - Call `paper_trade` with `action: "open"`.
6. Call `get_portfolio` and summarize equity and open risk.

## News topics that matter for XAUUSD

- Fed / FOMC / rate path
- USD strength and Treasury yields
- Inflation (CPI/PCE) and employment (NFP)
- Geopolitical risk (safe-haven demand)
- Gold ETF flows and central-bank buying

## Sizing

- Default start cash is $10,000 virtual USD.
- Cap a single open at 50 oz (tool enforced). Prefer small size first.
- Do not open a second position in the same direction without the user asking.

## Flat / conflicting signal

- If side is `flat`, do not open. Offer to watch or reset.
- If RSI is extreme against the trend, warn and ask before opening.
- If news bias fights the technical side, say so explicitly.

## Close / reset

- Close with `paper_trade` `action: "close"` (include `positionId` when needed).
- Reset only when the user clearly asks to wipe the paper account.
