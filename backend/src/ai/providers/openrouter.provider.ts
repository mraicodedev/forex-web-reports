import { IAIProvider } from './ai-provider.interface';

export class OpenRouterProvider implements IAIProvider {
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model: string = 'meta-llama/llama-3-8b-instruct:free') {
    this.apiKey = apiKey;
    this.model = model;
  }

  async analyze(prompt: string): Promise<string> {
    return this.chat([{ role: 'user', content: prompt }]);
  }

  async chat(messages: { role: string; content: string }[]): Promise<string> {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
        'HTTP-Referer': 'http://localhost:3000', // OpenRouter requires this for rankings
        'X-Title': 'BT Analyzer', // OpenRouter optional
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: 0.7,
        max_tokens: 4096,
      }),
    });

    if (!response.ok) {
      let message = await response.text();
      try {
        const parsed = JSON.parse(message);
        if (parsed.error?.message) message = parsed.error.message;
      } catch {}
      throw new Error(`OpenRouter API error: ${response.status} - ${message}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || 'No response';
  }
}
