import { getCloudflareContext } from '@opennextjs/cloudflare';

type MailEnv = { RESEND_API_KEY?: string; EMAIL_FROM?: string; APP_URL?: string };
export async function sendAccountEmail(to: string, subject: string, html: string) {
  const { env } = await getCloudflareContext();
  const cfg = env as unknown as MailEnv;
  if (!cfg.RESEND_API_KEY || !cfg.EMAIL_FROM || !cfg.APP_URL) {
    throw new Error('Email delivery is not configured. Set RESEND_API_KEY, EMAIL_FROM and APP_URL.');
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: cfg.EMAIL_FROM, to: [to], subject, html })
  });
  if (!response.ok) throw new Error('Email provider rejected the message.');
  return cfg.APP_URL.replace(/\/$/, '');
}
export async function appUrl() {
  const { env } = await getCloudflareContext();
  const url = (env as unknown as MailEnv).APP_URL;
  if (!url) throw new Error('APP_URL is not configured.');
  return url.replace(/\/$/, '');
}
export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
}
