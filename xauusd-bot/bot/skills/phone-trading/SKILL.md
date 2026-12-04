---
name: phone-trading
description: Use XAUUSD Bot from a phone while trading — Slack DMs, trade tickets, and webhook callbacks. Use when the user mentions mobile, phone, MT5, broker app, or integrating signals into live trading.
---

# Phone trading integration

## What this bot can do on a phone

1. **Slack mobile app** — DM the bot for briefs and copy-paste trade tickets.
2. **Trade ticket** — call `get_trade_signal` and show `copyPaste` (BUY/SELL, entry, SL, TP, size).
3. **Webhook** — `POST .../v1/channels/trading/signal` pushes JSON to Make.com / IFTTT / Telegram / iOS Shortcut relay.
4. **Manual broker entry** — user copies the ticket into MT5/cTrader/etc. on their phone.

## What it does not do yet

- It does **not** place live broker orders or log into the user’s trading app.
- Paper trades stay inside `paper_trade` unless the user later adds a broker API.

## Phone flow

1. Prefer `get_trade_signal` (or `get_market_brief`) before any entry advice.
2. Always show the **MTF stack** (H1/M15/M5/M1), **bias** (tech / news / combined), and a **brief strategy explanation** before or inside the ticket.
3. Reply with the `copyPaste` block so it’s easy to paste into a broker app.
4. If `action` is `wait` / `stay_flat` / `orderType` is `FLAT`, tell them not to enter and explain the bias conflict or flat technicals.
5. Offer to record the same idea as a `paper_trade` for tracking.

## Webhook secrets (hosted)

- Header `X-Trading-Webhook-Secret` = deployment secret `TRADING_WEBHOOK_SECRET`
- Optional env `TRADING_SIGNAL_CALLBACK_URL` for push delivery (hosting returns empty 202)
