---
name: xauusd-playbook
description: How to run the XAUUSD paper-trading workflow — quote, signal, size, trade, and report. Use when the user asks to trade gold, check XAUUSD, or manage the paper account.
---

# XAUUSD paper playbook

## Default flow

1. Call `get_quote`.
2. Call `get_signal` (hourly bars).
3. If the user wants a trade and signal side is not `flat`:
   - Suggest 0.5–2.0 oz unless they specify size.
   - Pass `stopLoss` / `takeProfit` from the signal when present.
   - Call `paper_trade` with `action: "open"`.
4. Call `get_portfolio` and summarize equity and open risk.

## Sizing

- Default start cash is $10,000 virtual USD.
- Cap a single open at 50 oz (tool enforced). Prefer small size first.
- Do not open a second position in the same direction without the user asking.

## Flat / conflicting signal

- If side is `flat`, do not open. Offer to watch or reset.
- If RSI is extreme against the trend, warn and ask before opening.

## Close / reset

- Close with `paper_trade` `action: "close"` (include `positionId` when needed).
- Reset only when the user clearly asks to wipe the paper account.
