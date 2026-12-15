import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  AKSARA_SPACE: { schema: (value) => value || 'Warisan2026/QA_Proverbs' },
  HF_TOKEN: { schema: (value) => value || '' },
  FEEDBACK_WEBHOOK_URL: { schema: (value) => value || '' },
  FEEDBACK_FILE: { schema: (value) => value || './feedback/feedback.jsonl' }
});
