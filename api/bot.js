/**
 * Vercel Serverless Function — Telegram Webhook
 * POST /api/bot
 */
import { Telegraf } from 'telegraf';
import { registerCommands } from '../src/bot.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).send('Method Not Allowed');
  }

  const token = process.env.TELEGRAM_TOKEN;
  if (!token) {
    return res.status(500).send('TELEGRAM_TOKEN not configured');
  }

  const bot = new Telegraf(token);
  registerCommands(bot, Telegraf);

  try {
    await bot.handleUpdate(req.body);
    res.status(200).send('ok');
  } catch (err) {
    console.error('Webhook error:', err.message);
    res.status(200).send('ok'); // Telegram требует 200 для подтверждения получения
  }
}
