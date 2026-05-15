const GEMINI_KEY = 'sheetanalyst.geminiApiKey';
const SLACK_WEBHOOK = 'sheetanalyst.slackWebhookUrl';
const TEAMS_WEBHOOK = 'sheetanalyst.teamsWebhookUrl';

export function getLocalSecret(key: 'gemini' | 'slack' | 'teams') {
  return window.localStorage.getItem(resolveKey(key)) ?? '';
}

export function setLocalSecret(key: 'gemini' | 'slack' | 'teams', value: string) {
  if (!value.trim()) {
    window.localStorage.removeItem(resolveKey(key));
    return;
  }
  window.localStorage.setItem(resolveKey(key), value.trim());
}

function resolveKey(key: 'gemini' | 'slack' | 'teams') {
  if (key === 'gemini') return GEMINI_KEY;
  if (key === 'slack') return SLACK_WEBHOOK;
  return TEAMS_WEBHOOK;
}
