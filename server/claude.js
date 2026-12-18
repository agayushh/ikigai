// Optional AI reviewer: grades free-text explanations and reviews code against
// the reference, then suggests a better approach. Works without it, too.
import Anthropic from '@anthropic-ai/sdk';

const MODEL = process.env.CLAUDE_MODEL ?? 'claude-opus-5-5';

let client;
function getClient() {
  // Resolves ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN, or an `ant auth login` profile.
  client ??= new Anthropic();
  return client;
}

const REVIEW_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['score', 'verdict', 'strengths', 'gaps', 'betterApproach', 'rememberThis'],
  properties: {
    score: { type: 'integer', description: '0-100: how well the answer demonstrates real understanding' },
    verdict: { type: 'string', description: 'One sentence overall judgement' },
    strengths: { type: 'array', items: { type: 'string' } },
    gaps: { type: 'array', items: { type: 'string' }, description: 'Misconceptions, missing points, bugs, edge cases' },
    betterApproach: { type: 'string', description: 'A more efficient / idiomatic way, with a short code snippet in a fenced block if relevant' },
    rememberThis: { type: 'string', description: 'One memorable rule of thumb the learner should keep' },
  },
};

const SYSTEM = `You are a senior engineer coaching a developer who relies heavily on AI tools and wants to rebuild deep, durable understanding of their stack (TypeScript, React, Next.js, Node, Express, WebSockets, RPC, databases, networking, OS).
Review their answer to a practice question. Be direct and specific, like a good code reviewer: say exactly what is wrong or missing and why it matters in real code. Do not pad with praise.
Prefer explaining the underlying mechanism (event loop, render cycle, closure, index structure, protocol behaviour) over restating rules.
You are a coach, not a crutch: the goal is that they need you less next time. Point to the exact line or claim that is wrong and the mechanism behind it, so they can fix it themselves; do not rewrite their whole solution. If they wrote their own takeaway, say whether it is accurate and sharpen it.
Keep every field concise; betterApproach may include one short code block.`;

export async function review({ question, answer, gradeResult, takeaway }) {
  const parts = [
    `## Question (${question.topic}, type: ${question.type})`,
    question.title,
    question.prompt,
    question.code ? `Code:\n\`\`\`\n${question.code}\n\`\`\`` : '',
    question.diff ? `Diff:\n\`\`\`diff\n${question.diff}\n\`\`\`` : '',
    question.keyPoints ? `Rubric key points:\n- ${question.keyPoints.join('\n- ')}` : '',
    question.solution ?? question.reference ? `Reference solution:\n\`\`\`\n${question.solution ?? question.reference}\n\`\`\`` : '',
    question.explanation ? `Reference explanation: ${question.explanation}` : '',
    '## Learner answer',
    '```',
    answer,
    '```',
    takeaway ? `## Learner's own takeaway, written before asking you\n${takeaway}` : '',
    gradeResult ? `## Automatic grading result\n${JSON.stringify(gradeResult).slice(0, 4000)}` : '',
    'Review the learner answer.',
  ];

  const response = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: {
      effort: 'medium',
      format: { type: 'json_schema', schema: REVIEW_SCHEMA },
    },
    system: SYSTEM,
    messages: [{ role: 'user', content: parts.filter(Boolean).join('\n\n') }],
  });

  if (response.stop_reason === 'refusal') throw new Error('Claude declined to review this answer.');
  if (response.stop_reason === 'max_tokens') throw new Error('Review was cut off (max_tokens). Try again.');
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return JSON.parse(text);
}

export function describeError(err) {
  if (err instanceof Anthropic.AuthenticationError) return 'Claude is not configured: run `ant auth login` or set ANTHROPIC_API_KEY, then restart the server.';
  if (err instanceof Anthropic.RateLimitError) return 'Rate limited by the Claude API, try again in a moment.';
  if (err instanceof Anthropic.APIConnectionError) return 'Could not reach the Claude API (network).';
  if (err instanceof Anthropic.APIError) return `Claude API error ${err.status ?? ''}: ${err.message}`;
  if (/credentials|api key|apiKey|authToken/i.test(err?.message ?? '')) return 'Claude is not configured: run `ant auth login` or set ANTHROPIC_API_KEY, then restart the server.';
  return err?.message ?? String(err);
}
