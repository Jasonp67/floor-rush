/** Push JSON to an optional mobile/automation callback URL. */

export async function pushTradingCallback(
  payload: unknown,
  overrideUrl?: string | null,
): Promise<{ pushed: boolean; status: number | null; error: string | null }> {
  const url = (overrideUrl || process.env.TRADING_SIGNAL_CALLBACK_URL || "").trim();
  if (!url) {
    return { pushed: false, status: null, error: "No callback URL configured." };
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "xauusd-bot/1.0",
      },
      body: JSON.stringify(payload),
    });
    return {
      pushed: res.ok,
      status: res.status,
      error: res.ok ? null : `Callback HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      pushed: false,
      status: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
