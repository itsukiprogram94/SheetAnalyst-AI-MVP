type WebhookTarget = 'slack' | 'teams';

type WebhookPayload = {
  target: WebhookTarget;
  webhookUrl: string;
  title: string;
  summary: string;
  insights?: string[];
  actions?: string[];
};

const MAX_TEXT_LENGTH = 6000;

export async function onRequestPost(context: { request: Request }) {
  let payload: WebhookPayload;

  try {
    payload = await context.request.json();
  } catch {
    return jsonError('Invalid JSON body.', 400);
  }

  const validationError = validatePayload(payload);
  if (validationError) return jsonError(validationError, 400);

  const upstreamPayload =
    payload.target === 'slack'
      ? buildSlackPayload(payload)
      : buildTeamsPayload(payload);

  const response = await fetch(payload.webhookUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(upstreamPayload)
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    return jsonError(`Webhook provider returned ${response.status}: ${body.slice(0, 200)}`, 502);
  }

  return Response.json({ ok: true });
}

function validatePayload(payload: WebhookPayload) {
  if (!payload || typeof payload !== 'object') return 'Payload is required.';
  if (payload.target !== 'slack' && payload.target !== 'teams') return 'target must be slack or teams.';
  if (!payload.webhookUrl || typeof payload.webhookUrl !== 'string') return 'webhookUrl is required.';
  if (!payload.title || typeof payload.title !== 'string') return 'title is required.';
  if (!payload.summary || typeof payload.summary !== 'string') return 'summary is required.';
  if (payload.title.length > 200) return 'title is too long.';
  if (payload.summary.length > MAX_TEXT_LENGTH) return 'summary is too long.';

  let url: URL;
  try {
    url = new URL(payload.webhookUrl);
  } catch {
    return 'webhookUrl is invalid.';
  }

  if (url.protocol !== 'https:') return 'webhookUrl must use https.';

  const host = url.hostname.toLowerCase();
  if (payload.target === 'slack' && !host.endsWith('hooks.slack.com')) {
    return 'Slack webhookUrl must be hosted on hooks.slack.com.';
  }

  const isTeamsHost =
    host.endsWith('webhook.office.com') ||
    host.endsWith('logic.azure.com') ||
    host.endsWith('powerautomate.com') ||
    host.endsWith('prod-00.japaneast.logic.azure.com') ||
    host.includes('.logic.azure.com');

  if (payload.target === 'teams' && !isTeamsHost) {
    return 'Teams webhookUrl must be a Microsoft Workflows webhook URL.';
  }

  return null;
}

function buildSlackPayload(payload: WebhookPayload) {
  const lines = [
    `*${payload.title}*`,
    payload.summary,
    formatList('主なインサイト', payload.insights ?? []),
    formatList('次のアクション', payload.actions ?? [])
  ].filter(Boolean);

  return { text: lines.join('\n\n') };
}

function buildTeamsPayload(payload: WebhookPayload) {
  return {
    type: 'message',
    attachments: [
      {
        contentType: 'application/vnd.microsoft.card.adaptive',
        content: {
          $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
          type: 'AdaptiveCard',
          version: '1.4',
          body: [
            {
              type: 'TextBlock',
              text: payload.title,
              weight: 'Bolder',
              size: 'Medium',
              wrap: true
            },
            {
              type: 'TextBlock',
              text: payload.summary,
              wrap: true
            },
            ...buildTeamsListBlocks('主なインサイト', payload.insights ?? []),
            ...buildTeamsListBlocks('次のアクション', payload.actions ?? [])
          ]
        }
      }
    ]
  };
}

function formatList(title: string, items: string[]) {
  if (!items.length) return '';
  return [`*${title}*`, ...items.map((item) => `- ${item}`)].join('\n');
}

function buildTeamsListBlocks(title: string, items: string[]) {
  if (!items.length) return [];

  return [
    {
      type: 'TextBlock',
      text: title,
      weight: 'Bolder',
      wrap: true,
      spacing: 'Medium'
    },
    {
      type: 'TextBlock',
      text: items.map((item) => `- ${item}`).join('\n'),
      wrap: true
    }
  ];
}

function jsonError(error: string, status: number) {
  return Response.json({ ok: false, error }, { status });
}
