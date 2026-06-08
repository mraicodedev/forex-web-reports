import { Controller, Post, Param, Body, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AiService } from './ai.service';

@UseGuards(JwtAuthGuard)
@Controller('api/ai')
export class AiController {
  constructor(private aiService: AiService) {}

  @Post('analyze/:backtestId')
  analyze(@Param('backtestId') id: string, @Request() req) {
    return this.aiService.analyze(req.user.userId, id);
  }

  @Post('chat/:backtestId')
  chat(
    @Param('backtestId') id: string,
    @Body('messages') messages: { role: string; content: string }[],
    @Request() req,
  ) {
    return this.aiService.chat(req.user.userId, id, messages);
  }
}
