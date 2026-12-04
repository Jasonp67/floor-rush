import {
  defineChannel,
  POST,
  sharedSecretAuth,
} from "@grok/agent-sdk/channels";
import * as z from "zod/v4";
import { pushTradingCallback } from "../lib/callback.js";

type TradingState = {
  lastAction: string;
};

/**
 * Mobile / automation webhook for trading workflows.
 *
 * Hosted path (after deploy), alias-authenticated + shared secret:
 *   POST /<slug>/v1/channels/trading/signal
 *   Headers:
 *     X-Agent-Alias-Token: <alias>
 *     X-Trading-Webhook-Secret: <TRADING_WEBHOOK_SECRET>
 *   Body: { "callbackUrl"?: "https://...", "newsLimit"?: 6 }
 *
 * Hosting always returns empty 202; the signal is pushed to
 * `callbackUrl` or env `TRADING_SIGNAL_CALLBACK_URL` (Make.com, IFTTT,
 * Telegram bot webhook, iOS Shortcut cloud relay, etc.).
 *
 * Also starts a short agent turn so Slack/playground sessions can mirror it.
 */
export default defineChannel<TradingState>({
  state: { lastAction: "" },
  auth: [
    sharedSecretAuth({
      header: "x-trading-webhook-secret",
      secret: "TRADING_WEBHOOK_SECRET",
    }),
  ],
  routes: [
    POST("/signal", {
      description: "Push a phone/broker trade ticket to the configured callback URL.",
      bodySchema: z.object({
        newsLimit: z.number().int().min(3).max(12).optional(),
        callbackUrl: z.string().url().optional(),
        note: z.string().max(200).optional(),
      }),
      handler: async (_request, { callTool, send, waitUntil, body, auth }) => {
        const tool = await callTool("get_trade_signal", {
          newsLimit: body.newsLimit ?? 6,
        });
        const ticket = tool.isError ? null : tool.result;
        waitUntil(
          (async () => {
            const push = await pushTradingCallback(
              {
                source: "xauusd-bot.trading.signal",
                note: body.note ?? null,
                ok: !tool.isError,
                ticket,
                error: tool.isError ? tool.result : null,
              },
              body.callbackUrl,
            );
            const text = ticket
              ? `Trade webhook fired.\n\n${(ticket as { copyPaste?: string }).copyPaste ?? JSON.stringify(ticket)}\n\nCallback: ${push.pushed ? "ok" : push.error}`
              : `Trade webhook failed to build a ticket: ${JSON.stringify(tool.result)}`;
            await send(text, {
              auth: auth ?? null,
              continuationToken: "trading:phone",
              state: { lastAction: "signal" },
              title: "XAUUSD phone signal",
            });
          })(),
        );
        return new Response(null, { status: 202 });
      },
    }),
    POST("/brief", {
      description: "Push a full market brief JSON to the callback URL.",
      bodySchema: z.object({
        newsLimit: z.number().int().min(3).max(12).optional(),
        callbackUrl: z.string().url().optional(),
      }),
      handler: async (_request, { callTool, send, waitUntil, body, auth }) => {
        const tool = await callTool("get_market_brief", {
          newsLimit: body.newsLimit ?? 6,
        });
        waitUntil(
          (async () => {
            const push = await pushTradingCallback(
              {
                source: "xauusd-bot.trading.brief",
                ok: !tool.isError,
                brief: tool.isError ? null : tool.result,
                error: tool.isError ? tool.result : null,
              },
              body.callbackUrl,
            );
            const summary =
              !tool.isError && tool.result && typeof tool.result === "object"
                ? String((tool.result as { summary?: string }).summary ?? "brief ready")
                : `brief error: ${JSON.stringify(tool.result)}`;
            await send(
              `Market brief webhook.\n${summary}\nCallback: ${push.pushed ? "ok" : push.error}`,
              {
                auth: auth ?? null,
                continuationToken: "trading:phone",
                state: { lastAction: "brief" },
                title: "XAUUSD phone brief",
              },
            );
          })(),
        );
        return new Response(null, { status: 202 });
      },
    }),
  ],
});
