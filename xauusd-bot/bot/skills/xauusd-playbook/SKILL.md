---
name: xauusd-playbook
description: How to run the XAUUSD paper-trading workflow — market brief, size, trade, manage open risk, and weekly news calendar. Use when the user asks to trade gold, check XAUUSD, or manage the paper account.
---

# XAUUSD paper playbook

## Multi-timeframe + study stack (live entry)

- **Daily EMA50/200** = HTF regime (prefer with-trend only)  
- **M5** = trigger · **M1** = confirm · **M15** must not oppose · **H1** = bias  
- **H1-supported pullback only** for official tickets (both long and short) — no chase / no continuation  
- **Session lock** — London / London-NY overlap only (Asia + NY blocked for official)  
- **Quality grade A/B/C/F** — A/B/C + edge≥52 with H1 pullback; else WAIT  
- SL/TP from **M5 ATR** (~1.35× pullback stop / ~1.8–2.0R target — momentum-swing)  
- Study card: `get_strategy_study`

## Hard coaching rules (from live sessions + Douglas)

- Tagging a **previous entry price is not a new signal**.
- Prefer **manage** open risk per plan over adding size (honor SL; plan TP 1.8–2.0R).
- Do **not** default BE at +1R — that killed expectancy; protect into HIGH prints only.
- Accept the full SL before SEND, or skip. After a loss: next edge still counts (sample size ≥20).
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
- **Jason live ~€80:** riskier growth mode = ~€8–12 risk / prefer **0.01 lot**; never coach 0.05+ on gold at this equity. One official idea; no adds.

## Close / reset

- Close with `paper_trade` `action: "close"` (include `positionId` when needed).
- Reset only when the user clearly asks to wipe the paper account.
