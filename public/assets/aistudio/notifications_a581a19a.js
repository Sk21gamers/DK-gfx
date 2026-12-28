'use strict';

const { URL } = require('node:url');

const NOTIFICATION_SETTING_KEYS = [
  'telegram_bot_token',
  'telegram_chat_id',
  'discord_webhook_url',
  'resend_api_key',
  'resend_from_email',
  'notify_to_email',
  'custom_webhook_url',
  'custom_webhook_secret'
];

function getNotificationConfig(db) {
  const rows = db.prepare('SELECT key, value FROM app_meta WHERE key LIKE ?').all('notify_%');
  const dbMap = Object.create(null);
  for (const row of rows) {
    dbMap[row.key] = row.value;
  }

  return {
    telegramBotToken: (dbMap.notify_telegram_bot_token ?? process.env.TELEGRAM_BOT_TOKEN ?? '').trim(),
    telegramChatId: (dbMap.notify_telegram_chat_id ?? process.env.TELEGRAM_CHAT_ID ?? '').trim(),
    discordWebhookUrl: (dbMap.notify_discord_webhook_url ?? process.env.DISCORD_WEBHOOK_URL ?? '').trim(),
    resendApiKey: (dbMap.notify_resend_api_key ?? process.env.RESEND_API_KEY ?? '').trim(),
    resendFromEmail: (dbMap.notify_resend_from_email ?? process.env.RESEND_FROM_EMAIL ?? 'DK GFX Orders <onboarding@resend.dev>').trim(),
    notifyToEmail: (dbMap.notify_to_email ?? process.env.NOTIFY_TO_EMAIL ?? '').trim(),
    customWebhookUrl: (dbMap.notify_custom_webhook_url ?? process.env.CUSTOM_WEBHOOK_URL ?? '').trim(),
    customWebhookSecret: (dbMap.notify_custom_webhook_secret ?? process.env.CUSTOM_WEBHOOK_SECRET ?? '').trim()
  };
}

function maskSecret(val) {
  if (!val) return '';
  if (val.length <= 8) return '••••••••';
  return `${val.slice(0, 4)}••••${val.slice(-4)}`;
}

function getPublicNotificationSummary(db) {
  const cfg = getNotificationConfig(db);
  return {
    telegramConfigured: Boolean(cfg.telegramBotToken && cfg.telegramChatId),
    discordConfigured: Boolean(cfg.discordWebhookUrl),
    resendConfigured: Boolean(cfg.resendApiKey && cfg.notifyToEmail),
    customWebhookConfigured: Boolean(cfg.customWebhookUrl),
    masked: {
      telegramBotToken: maskSecret(cfg.telegramBotToken),
      telegramChatId: cfg.telegramChatId,
      discordWebhookUrl: maskSecret(cfg.discordWebhookUrl),
      resendApiKey: maskSecret(cfg.resendApiKey),
      resendFromEmail: cfg.resendFromEmail,
      notifyToEmail: cfg.notifyToEmail,
      customWebhookUrl: maskSecret(cfg.customWebhookUrl),
      customWebhookSecret: maskSecret(cfg.customWebhookSecret)
    }
  };
}

function validateHttpUrl(value) {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function postJsonWithTimeout(url, body, headers = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    const text = await response.text().catch(() => '');
    return { ok: response.ok, status: response.status, text: text.slice(0, 300) };
  } finally {
    clearTimeout(timer);
  }
}

async function sendOrderNotification(db, order, isTest = false) {
  const cfg = getNotificationConfig(db);
  const attempts = [];
  const prefix = isTest ? '[TEST] ' : '';
  const desc = order.project_description || order.video_topic || '';

  const plainMessage = [
    `${prefix}New DK GFX Order: ${order.order_code}`,
    `Client: ${order.full_name}`,
    `Contact: ${order.contact}`,
    `Service: ${order.service}`,
    `Description: ${desc}`,
    `Time: ${order.created_at}`
  ].join('\n');

  if (cfg.telegramBotToken && cfg.telegramChatId) {
    try {
      const res = await postJsonWithTimeout(
        `https://api.telegram.org/bot${encodeURIComponent(cfg.telegramBotToken)}/sendMessage`,
        { chat_id: cfg.telegramChatId, text: plainMessage }
      );
      attempts.push({ channel: 'telegram', ok: res.ok, detail: res.ok ? 'Delivered' : `HTTP ${res.status}: ${res.text}` });
    } catch (err) {
      attempts.push({ channel: 'telegram', ok: false, detail: err.message });
    }
  }

  if (cfg.discordWebhookUrl) {
    if (!validateHttpUrl(cfg.discordWebhookUrl)) {
      attempts.push({ channel: 'discord', ok: false, detail: 'Invalid Discord webhook URL' });
    } else {
      try {
        const res = await postJsonWithTimeout(cfg.discordWebhookUrl, {
          content: `${prefix}New portfolio order received (${order.order_code})`,
          embeds: [
            {
              title: `${prefix}Order ${order.order_code} — ${order.service}`,
              color: 0x16a34a,
              fields: [
                { name: 'Full Name', value: order.full_name, inline: true },
                { name: 'Contact', value: order.contact, inline: true },
                { name: 'Service', value: order.service, inline: true },
                { name: 'Project Description', value: desc }
              ],
              timestamp: new Date().toISOString()
            }
          ]
        });
        attempts.push({ channel: 'discord', ok: res.ok, detail: res.ok ? 'Delivered' : `HTTP ${res.status}: ${res.text}` });
      } catch (err) {
        attempts.push({ channel: 'discord', ok: false, detail: err.message });
      }
    }
  }

  if (cfg.resendApiKey && cfg.notifyToEmail) {
    try {
      const res = await postJsonWithTimeout(
        'https://api.resend.com/emails',
        {
          from: cfg.resendFromEmail,
          to: [cfg.notifyToEmail],
          subject: `${prefix}New DK GFX Order (${order.order_code}) — ${order.service}`,
          text: plainMessage
        },
        { Authorization: `Bearer ${cfg.resendApiKey}` }
      );
      attempts.push({ channel: 'email', ok: res.ok, detail: res.ok ? 'Delivered' : `HTTP ${res.status}: ${res.text}` });
    } catch (err) {
      attempts.push({ channel: 'email', ok: false, detail: err.message });
    }
  }

  if (cfg.customWebhookUrl) {
    if (!validateHttpUrl(cfg.customWebhookUrl)) {
      attempts.push({ channel: 'webhook', ok: false, detail: 'Invalid custom webhook URL' });
    } else {
      try {
        const headers = cfg.customWebhookSecret ? { 'X-DKGFX-Secret': cfg.customWebhookSecret } : {};
        const res = await postJsonWithTimeout(
          cfg.customWebhookUrl,
          { event: isTest ? 'order.test' : 'order.created', order },
          headers
        );
        attempts.push({ channel: 'webhook', ok: res.ok, detail: res.ok ? 'Delivered' : `HTTP ${res.status}: ${res.text}` });
      } catch (err) {
        attempts.push({ channel: 'webhook', ok: false, detail: err.message });
      }
    }
  }

  if (attempts.length === 0) {
    return {
      status: 'not_configured',
      channels: [],
      detail: 'No external notification channel (Telegram, Discord, Resend Email, or Webhook) is configured yet.'
    };
  }

  const succeeded = attempts.filter((a) => a.ok);
  if (succeeded.length > 0) {
    return {
      status: 'sent',
      channels: attempts,
      detail: `Delivered via ${succeeded.map((a) => a.channel).join(', ')}`
    };
  }

  return {
    status: 'failed',
    channels: attempts,
    detail: attempts.map((a) => `${a.channel}: ${a.detail}`).join('; ')
  };
}

module.exports = {
  NOTIFICATION_SETTING_KEYS,
  getNotificationConfig,
  getPublicNotificationSummary,
  sendOrderNotification,
  validateHttpUrl
};
