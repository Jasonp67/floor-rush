---
name: xauusd-playbook
description: How to run the XAUUSD paper-trading workflow — market brief, size, trade, manage open risk, and weekly news calendar. Use when the user asks to trade gold, check XAUUSD, or manage the paper account.
---

# XAUUSD paper playbook

## Multi-timeframe setup (live entry)

- **M5** = trigger (must be long or short)  
- **M1** = confirm (must match M5 to send a live BUY/SELL)  
- **M15** = must not oppose (same side or flat OK)  
- **H1** = bias context (support = better; oppose = smaller scalp)  
- **Stretch filter** = no chase if M5 RSI ≥ 70 on longs or ≤ 30 on shorts  
- SL/TP from **M5 ATR** (tighter for live entries)

## Hard coaching rules (from live sessions)

- Tagging a **previous entry price is not a new signal**.
- Prefer **manage** open winners (BE / partial / trail) over adding size.
- On a small account: do not stack lots when margin is already heavy.
- Manage off the **broker quote**, not Yahoo GC=F (feeds differ).
- Into HIGH calendar prints: protect or flatten risk before the release.

## Default flow

1. Phone / broker questions: call `get_trade_signal` and lead with `phoneStatus` (short) or `copyPaste` (full ticket).
2. Weekly planning: call `get_week_calendar` (Europe/Dublin times + stand-aside plan).
3. Otherwise call `get_market_brief` (news + quote + MTF).
4. Read `action`, `mtf.stackLine`, `alignment`, size, and `caution`.
5. If `action` is `wait` or `stay_flat` (or `orderType` is `FLAT`), explain which TF / stretch / news is blocking — do not open unless the user overrides.
6. If opening a paper trade:
   - Use suggested ounces (or the user’s size).
   - Pass `stopLoss` / `takeProfit` when present.
   - Call `paper_trade` with `action: "open"`.
7. Call `get_portfolio` and summarize equity and open risk.
8. Remind: live broker entry on phone is manual — the bot does not place broker orders.

## Messaging cadence

- Change-only alerts (stack flip, BUY/SELL armed, invalidate, caution flip).
- Quiet otherwise — user asks or scheduled brief.
- Status shape: action · stack · Entry|SL|TP · Dublin time.

## Fallback (if brief fails)

1. `get_news` → `get_quote` → `get_signal`
2. Same conflict / caution rules as the brief

## News topics that matter for XAUUSD

- Fed / FOMC / rate path
- USD strength and Treasury yields
- Inflation (CPI/PCE) and employment (NFP)
- Geopolitical risk (safe-haven demand)
- Gold ETF flows and central-bank buying

## Weekly news calendar

1. Call `get_week_calendar` (default = next Mon–Sun).
2. Walk HIGH events first (FOMC, CPI, NFP, PCE).
3. Mark ±30–60m stand-aside windows.
4. Medium events: only trade if M1+M5 are clean and not stretched.

## Sizing

- Default start cash is $10,000 virtual USD.
- Prefer the brief’s suggested ounces.
- Cap a single open at 50 oz (tool enforced).
- Do not open a second position in the same direction without the user asking.
- For tiny live accounts: treat adds as forbidden unless free margin and risk are clearly comfortable.

## Close / reset

- Close with `paper_trade` `action: "close"` (include `positionId` when needed).
- Reset only when the user clearly asks to wipe the paper account.
