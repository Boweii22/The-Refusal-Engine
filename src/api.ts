/**
 * Calls Algolia Agent Studio Refusal Agent.
 * The agent MUST query the failure_cases index before producing a verdict.
 * No verdict is possible without Algolia retrieval.
 */

const APP_ID = import.meta.env.VITE_ALGOLIA_APP_ID;
const API_KEY = import.meta.env.VITE_ALGOLIA_API_KEY;
const AGENT_ID = import.meta.env.VITE_AGENT_ID;

const AGENT_URL = `https://${APP_ID}.algolia.net/agent-studio/1/agents/${AGENT_ID}/completions`;

export async function evaluateDecision(userInput: string): Promise<string> {
  if (!APP_ID || !API_KEY || !AGENT_ID) {
    throw new Error(
      'Missing Algolia config. Set VITE_ALGOLIA_APP_ID, VITE_ALGOLIA_API_KEY, and VITE_AGENT_ID.'
    );
  }

  const res = await fetch(
    `${AGENT_URL}?stream=false&compatibilityMode=ai-sdk-4`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-algolia-application-id': APP_ID,
        'x-algolia-api-key': API_KEY,
      },
      body: JSON.stringify({
        messages: [{ role: 'user', content: userInput }],
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Agent Studio error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    role?: string;
    content?: string | Array<{ type?: string; text?: string }>;
    messages?: Array<{ role: string; content?: string | Array<{ type?: string; text?: string }> }>;
  };

  const getContentString = (c: unknown): string | null => {
    if (typeof c === 'string') return c;
    if (Array.isArray(c)) {
      const parts = c.map((p) => (p && typeof p === 'object' && 'text' in p ? p.text : String(p)));
      return parts.filter(Boolean).join('\n');
    }
    return null;
  };

  if (data.role === 'assistant') {
    const str = getContentString(data.content);
    if (str) return str;
  }
  if (Array.isArray(data.messages)) {
    const assistant = data.messages.find(
      (m) => m.role === 'assistant' || m.role === 'ai'
    );
    const str = assistant ? getContentString(assistant.content) : null;
    if (str) return str;
  }
  throw new Error('Invalid Agent Studio response: no assistant content');
}
