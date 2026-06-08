import { IsString, IsOptional, IsNumber } from 'class-validator';

export class CreateBacktestDto {
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsString()
  fileName: string;

  @IsOptional()
  @IsString()
  sourceFormat?: string;

  @IsOptional()
  @IsNumber()
  initialBalance?: number;
}
