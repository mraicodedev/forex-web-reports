export interface IAIProvider {
  analyze(prompt: string): Promise<string>;
  chat(messages: { role: string; content: string }[]): Promise<string>;
}
