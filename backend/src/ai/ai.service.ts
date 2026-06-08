import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model } from 'mongoose';
import { User, UserDocument } from '../auth/schemas/user.schema';
import { AnalyticsService } from '../analytics/analytics.service';
import { IAIProvider } from './providers/ai-provider.interface';
import { GeminiProvider } from './providers/gemini.provider';
import { OpenAIProvider } from './providers/openai.provider';
import { ClaudeProvider } from './providers/claude.provider';
import { GroqProvider } from './providers/groq.provider';
import { OpenRouterProvider } from './providers/openrouter.provider';

@Injectable()
export class AiService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private analyticsService: AnalyticsService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  async analyze(userId: string, backtestId: string) {
    const cacheKey = `ai:analysis:${backtestId}:${userId}`;
    const cached = await this.cacheManager.get(cacheKey);
    if (cached) return cached;

    const provider = await this.getProvider(userId);
    const [overview, timeAnalysis, riskAnalysis] = await Promise.all([
      this.analyticsService.getOverview(backtestId),
      this.analyticsService.getTimeAnalysis(backtestId),
      this.analyticsService.getRiskAnalysis(backtestId),
    ]);

    const prompt = this.buildPrompt(overview, timeAnalysis, riskAnalysis);
    try {
      const analysis = await provider.analyze(prompt);
      const result = { analysis, generatedAt: new Date().toISOString() };
      await this.cacheManager.set(cacheKey, result, 1800000);
      return result;
    } catch (error: any) {
      throw new BadRequestException(
        `AI Analysis failed: ${error.message || 'Unknown error'}. Vui lòng kiểm tra lại API Key trong phần Cài đặt.`
      );
    }
  }

  async chat(userId: string, backtestId: string, messages: { role: string; content: string }[]) {
    const provider = await this.getProvider(userId);
    const overview = await this.analyticsService.getOverview(backtestId);
    const ctx = { role: 'user', content: `Trading analyst context: ${JSON.stringify(overview)}. Answer in user's language.` };
    const response = await provider.chat([ctx, ...messages]);
    return { response, generatedAt: new Date().toISOString() };
  }

  private async getProvider(userId: string): Promise<IAIProvider> {
    const user = await this.userModel.findById(userId);
    if (!user?.aiSettings?.apiKey) {
      throw new BadRequestException('AI API key not configured. Go to Settings.');
    }
    const { provider, apiKey, model } = user.aiSettings;
    switch (provider) {
      case 'openai': return new OpenAIProvider(apiKey, model || 'gpt-4o-mini');
      case 'claude': return new ClaudeProvider(apiKey, model || 'claude-sonnet-4-20250514');
      case 'groq': return new GroqProvider(apiKey, model || 'llama-3.3-70b-versatile');
      case 'openrouter': return new OpenRouterProvider(apiKey, model || 'meta-llama/llama-3-8b-instruct:free');
      default: return new GeminiProvider(apiKey, model || 'gemini-2.0-flash');
    }
  }

  private buildPrompt(overview: any, time: any, risk: any): string {
    let prompt = `Analyze backtest: ${overview.totalTrades} trades, ${overview.winRate}% WR, $${overview.netProfit} profit, PF ${overview.profitFactor}, Sharpe ${overview.sharpeRatio}, DD $${risk.maxDrawdown} (${risk.maxDrawdownPercent}%), R:R ${risk.avgRiskReward}. BUY: ${risk.typeComparison?.buy?.trades} trades. SELL: ${risk.typeComparison?.sell?.trades} trades.\n`;

    if (overview.strategyBreakdown && overview.strategyBreakdown.length > 0) {
      prompt += `\nHere is the detailed performance breakdown by strategy/EMA:\n`;
      overview.strategyBreakdown.forEach((s: any) => {
        prompt += `- Strategy/EMA "${s.strategy}" (Magic ID: ${s.magic || 'N/A'}): ${s.trades} trades (${s.winningTrades} wins, ${s.losingTrades} losses), Net Profit: $${s.profit}, Win Rate: ${s.winRate}%, Profit Factor: ${s.profitFactor !== null ? s.profitFactor : 'N/A'}, Avg Profit: $${s.avgProfit}, Avg Win: $${s.avgWin}, Avg Loss: $${s.avgLoss}, BUYs: ${s.buyTrades}, SELLs: ${s.sellTrades}, Avg Duration: ${s.avgDurationFormatted}\n`;
      });
    }

    prompt += `\nRespond strictly in Vietnamese. Format your response beautifully using Markdown. Use "###" for the following headings, and use bullet points ("- ") for listing items. Ensure there is a blank line between each section for readability:
### 1. Tổng quan
### 2. Điểm mạnh
### 3. Điểm yếu
### 4. Quản lý rủi ro
### 5. Kế hoạch hành động`;

    return prompt;
  }
}
