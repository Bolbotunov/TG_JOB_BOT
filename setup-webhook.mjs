import "dotenv/config";
﻿/**
 * Скрипт для установки Webhook (запустить один раз после деплоя).
 * Использование: node setup-webhook.mjs https://твой-проект.vercel.app
 */
const webhookUrl = process.argv[2];
if (!webhookUrl) {
  console.error('Укажите URL: node setup-webhook.mjs https://твой-проект.vercel.app');
  process.exit(1);
}

const token = process.env.TELEGRAM_TOKEN;
if (!token) {
  console.error('TELEGRAM_TOKEN не указан. Убедитесь, что .env файл существует.');
  process.exit(1);
}

const fullUrl = webhookUrl.replace(/\/$/, '') + '/api/bot';
const apiUrl = `https://api.telegram.org/bot${token}/setWebhook?url=${encodeURIComponent(fullUrl)}`;

const res = await fetch(apiUrl);
const data = await res.json();
console.log('Webhook set result:', JSON.stringify(data, null, 2));
