#!/usr/bin/env python3
"""Render an annotated XAUUSD (GC=F) M5 chart for phone alignment with bot signals."""
from __future__ import annotations

import json
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import matplotlib.dates as mdates
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch

YAHOO = "GC=F"
OUT = Path(__file__).resolve().parents[1] / "artifacts" / "monday-chart-guide.png"


def fetch(interval: str, range_: str):
    url = (
        f"https://query1.finance.yahoo.com/v8/finance/chart/{YAHOO}"
        f"?interval={interval}&range={range_}"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "xauusd-bot-chart/1.0"})
    with urllib.request.urlopen(req, timeout=30) as res:
        data = json.loads(res.read().decode())
    r = data["chart"]["result"][0]
    ts = r["timestamp"]
    q = r["indicators"]["quote"][0]
    bars = []
    for i, t in enumerate(ts):
        o, h, l, c = q["open"][i], q["high"][i], q["low"][i], q["close"][i]
        if None in (o, h, l, c):
            continue
        bars.append(
            {
                "t": datetime.fromtimestamp(t, tz=timezone.utc),
                "o": float(o),
                "h": float(h),
                "l": float(l),
                "c": float(c),
            }
        )
    return bars


def ema(vals, period):
    k = 2 / (period + 1)
    out = []
    prev = vals[0]
    for i, v in enumerate(vals):
        prev = v if i == 0 else v * k + prev * (1 - k)
        out.append(prev)
    return out


def atr(bars, period=14):
    trs = []
    for i in range(1, len(bars)):
        cur, prev = bars[i], bars[i - 1]
        trs.append(
            max(cur["h"] - cur["l"], abs(cur["h"] - prev["c"]), abs(cur["l"] - prev["c"]))
        )
    slice_ = trs[-period:]
    return sum(slice_) / len(slice_) if slice_ else 0.0


def main():
    m5 = fetch("5m", "5d")[-220:]  # ~18h of M5
    closes = [b["c"] for b in m5]
    e12 = ema(closes, 12)
    e26 = ema(closes, 26)
    a = atr(m5, 14)
    mark = closes[-1]
    ema12 = e12[-1]
    stop = ema12 + a * 1.4
    tp = ema12 - a * 1.4 * 2.5
    times = [b["t"] for b in m5]

    OUT.parent.mkdir(parents=True, exist_ok=True)

    fig, ax = plt.subplots(figsize=(11, 7), dpi=160)
    fig.patch.set_facecolor("#0f1419")
    ax.set_facecolor("#0f1419")

    # candles (simple OHLC sticks for clarity)
    for b in m5:
        color = "#3dd68c" if b["c"] >= b["o"] else "#f07178"
        ax.plot([b["t"], b["t"]], [b["l"], b["h"]], color=color, linewidth=0.8, solid_capstyle="round")
        ax.plot([b["t"], b["t"]], [b["o"], b["c"]], color=color, linewidth=2.4, solid_capstyle="round")

    ax.plot(times, e12, color="#f2c94c", linewidth=2.0, label="M5 EMA12 (pullback line)")
    ax.plot(times, e26, color="#7aa2f7", linewidth=1.4, alpha=0.9, label="M5 EMA26")

    # horizontal plan levels
    ax.axhline(ema12, color="#f2c94c", linestyle="--", linewidth=1.2, alpha=0.85)
    ax.axhline(stop, color="#f07178", linestyle="--", linewidth=1.3, alpha=0.9)
    ax.axhline(tp, color="#3dd68c", linestyle="--", linewidth=1.3, alpha=0.9)
    ax.axhline(mark, color="#c0caf5", linestyle=":", linewidth=1.0, alpha=0.7)

    # labels on right
    x_right = times[-1]
    ax.annotate(
        f"WATCH ENTRY  {ema12:.1f}\n(return to EMA12)",
        xy=(x_right, ema12),
        xytext=(-220, 28),
        textcoords="offset points",
        color="#f2c94c",
        fontsize=9,
        fontweight="bold",
        arrowprops=dict(arrowstyle="->", color="#f2c94c", lw=1.2),
        bbox=dict(boxstyle="round,pad=0.35", fc="#1a2332", ec="#f2c94c", lw=0.8),
    )
    ax.annotate(
        f"SL  {stop:.1f}",
        xy=(x_right, stop),
        xytext=(-140, 18),
        textcoords="offset points",
        color="#f07178",
        fontsize=9,
        fontweight="bold",
        arrowprops=dict(arrowstyle="->", color="#f07178", lw=1.0),
    )
    ax.annotate(
        f"TP  {tp:.1f}  (~2.5R)",
        xy=(x_right, tp),
        xytext=(-160, -28),
        textcoords="offset points",
        color="#3dd68c",
        fontsize=9,
        fontweight="bold",
        arrowprops=dict(arrowstyle="->", color="#3dd68c", lw=1.0),
    )
    ax.annotate(
        f"MARK NOW  {mark:.1f}\n(through plan — WAIT)",
        xy=(x_right, mark),
        xytext=(-210, -55),
        textcoords="offset points",
        color="#c0caf5",
        fontsize=8,
        arrowprops=dict(arrowstyle="->", color="#c0caf5", lw=1.0),
    )

    # zone callout
    ax.text(
        0.02,
        0.98,
        "MONDAY ALIGNMENT — official SELL only\n"
        "1) Daily HTF short  2) Price returns to yellow EMA12\n"
        "3) M5 short + M1 confirm  4) London / overlap only\n"
        "Do NOT sell the dump below EMA (chase).",
        transform=ax.transAxes,
        va="top",
        ha="left",
        color="#e6e6e6",
        fontsize=9,
        linespacing=1.35,
        bbox=dict(boxstyle="round,pad=0.5", fc="#1a2332", ec="#565f89", lw=1),
    )

    ax.set_title(
        "XAUUSD (GC=F) M5 — what to look for to match bot signals",
        color="#e6e6e6",
        fontsize=13,
        pad=12,
    )
    ax.set_ylabel("Price", color="#a9b1d6")
    ax.tick_params(colors="#a9b1d6")
    for spine in ax.spines.values():
        spine.set_color("#30363d")
    ax.legend(loc="lower left", facecolor="#1a2332", edgecolor="#30363d", labelcolor="#e6e6e6", fontsize=8)
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%d %H:%M"))
    fig.autofmt_xdate(rotation=25)
    ax.grid(True, color="#21262d", linewidth=0.6)

    asof = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    ax.text(
        0.99,
        0.01,
        f"Paper/manual · Europe/Dublin plan · as of {asof}\nLevels refresh at London open",
        transform=ax.transAxes,
        ha="right",
        va="bottom",
        color="#8b949e",
        fontsize=7,
    )

    fig.tight_layout()
    fig.savefig(OUT, facecolor=fig.get_facecolor(), edgecolor="none")
    plt.close(fig)

    meta = {
        "path": str(OUT),
        "mark": round(mark, 2),
        "ema12": round(ema12, 2),
        "stop": round(stop, 2),
        "tp": round(tp, 2),
        "atr": round(a, 2),
        "asOf": asof,
    }
    print(json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
