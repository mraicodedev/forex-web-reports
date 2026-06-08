import {
  Controller, Post, Body, UseGuards, Request,
  UseInterceptors, UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ImportService } from './import.service';

@UseGuards(JwtAuthGuard)
@Controller('api/import')
export class ImportController {
  constructor(private importService: ImportService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadAndParseHeaders(@UploadedFile() file: Express.Multer.File) {
    const csvContent = file.buffer.toString('utf-8');
    return this.importService.parseHeaders(csvContent);
  }

  @Post('execute')
  @UseInterceptors(FileInterceptor('file'))
  async executeImport(
    @UploadedFile() file: Express.Multer.File,
    @Body('fieldMapping') fieldMappingStr: string,
    @Body('name') name: string,
    @Body('sourceFormat') sourceFormat: string,
    @Body('initialBalance') initialBalance: string,
    @Request() req,
  ) {
    const csvContent = file.buffer.toString('utf-8');
    const fieldMapping = JSON.parse(fieldMappingStr);

    return this.importService.executeImport(
      req.user.userId,
      csvContent,
      fieldMapping,
      name,
      file.originalname,
      sourceFormat || 'custom',
      parseFloat(initialBalance) || 10000,
    );
  }
}
