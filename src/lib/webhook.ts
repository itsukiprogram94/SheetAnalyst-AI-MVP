export type WebhookTarget = 'slack' | 'teams';

export type WebhookPayload = {
  target: WebhookTarget;
  webhookUrl: string;
  title: string;
  summary: string;
  insights: string[];
  actions: string[];
};

export async function sendReportToWebhook(payload: WebhookPayload) {
  const response = await fetch('/api/webhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(body?.error ?? 'Webhook delivery failed.');
  }

  return body as { ok: true };
}
