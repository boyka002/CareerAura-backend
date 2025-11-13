import {
  Controller,
  Post,
  Get,
  Delete,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ClassSerializerInterceptor,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { ResumesService } from './resumes.service';
import { AnalyzeResumeDto, ResumeResponseDto, ResumeHistoryDto, UpdateResumeContentDto, UpdateResumeTemplateDto } from './dto/resume.dto';
import { FirebaseAuthGuard } from '../shared/guards/firebase-auth.guard';
import { User, type AuthenticatedUser } from '../shared/decorators/user.decorator';
import { ApiResponseDto } from '../shared/dto/common.dto';
import { StorageService } from '../shared/services/storage.service';
import { memoryStorage } from 'multer';
import type { Response } from 'express';

@ApiTags('Resumes')
@Controller('resumes')
@UseGuards(FirebaseAuthGuard)
@ApiBearerAuth('firebase-auth')
@UseInterceptors(ClassSerializerInterceptor)
export class ResumesController {
  constructor(private readonly resumesService: ResumesService, private readonly storage: StorageService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  @ApiOperation({ summary: 'Upload a resume file' })
  @ApiConsumes('multipart/form-data')
  @ApiResponse({
    status: 201,
    description: 'Resume uploaded successfully',
    type: ResumeResponseDto,
  })
  async uploadResume(
    @User() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<ApiResponseDto<ResumeResponseDto>> {
    const original = file.originalname || 'resume.pdf';
    const safeName = original.replace(/[^a-zA-Z0-9._-]/g, '_');
    const ext = (safeName.split('.').pop() || 'pdf').toLowerCase();
    const key = `resumes/${user.uid}/${Date.now()}-${safeName}`;

    const { url } = await this.storage.uploadBuffer({
      buffer: file.buffer,
      key,
      contentType: file.mimetype || (ext === 'pdf' ? 'application/pdf' : 'application/octet-stream'),
      acl: 'private',
    });

    const resume = await this.resumesService.uploadResume(
      user.uid,
      file,
      url,
      key,
    );

    const resumeObj = (resume as any).toObject();
    const resumeDto = {
      ...resumeObj,
      id: resumeObj._id.toString(),
      userId: resume.userId.toString(),
    };
    delete resumeDto._id;

    return {
      success: true,
      message: 'Resume uploaded successfully',
      data: resumeDto,
    };
  }

  @Post('parse')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  @ApiOperation({ summary: 'Parse resume and extract structured data' })
  @ApiConsumes('multipart/form-data')
  @ApiResponse({
    status: 200,
    description: 'Resume parsed successfully',
  })
  async parseResume(
    @User() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<ApiResponseDto<any>> {
    const parsedData = await this.resumesService.parseResume(user.uid, file);

    return {
      success: true,
      message: 'Resume parsed successfully',
      data: parsedData,
    };
  }

  @Post('scan')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  @ApiOperation({ summary: 'Scan resume against job description' })
  @ApiConsumes('multipart/form-data')
  @ApiResponse({
    status: 200,
    description: 'Resume scanned successfully',
  })
  async scanResume(
    @User() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
    @Body('jobDescription') jobDescription: string,
    @Body('resumeText') resumeText?: string,
  ): Promise<ApiResponseDto<any>> {
    const scanResult = await this.resumesService.scanResume(
      user.uid,
      jobDescription,
      file,
      resumeText,
    );
    return {
      success: true,
      message: 'Resume scanned successfully',
      data: scanResult,
    };
  }

  @Post('analyze')
  @ApiOperation({ summary: 'Analyze a resume' })
  @ApiResponse({
    status: 200,
    description: 'Resume analyzed successfully',
    type: ResumeResponseDto,
  })
  async analyzeResume(
    @User() user: AuthenticatedUser,
    @Body() analyzeResumeDto: AnalyzeResumeDto,
  ): Promise<ApiResponseDto<ResumeResponseDto>> {
    const resume = await this.resumesService.analyzeResume(
      user.uid,
      analyzeResumeDto,
    );

    const resumeObj = (resume as any).toObject();
    const resumeDto = {
      ...resumeObj,
      id: resumeObj._id.toString(),
      userId: resume.userId.toString(),
    };
    delete resumeDto._id;

    return {
      success: true,
      message: 'Resume analyzed successfully',
      data: resumeDto,
    };
  }

  @Post('create')
  @ApiOperation({ summary: 'Create a new resume entry' })
  @ApiResponse({
    status: 201,
    description: 'Resume created successfully',
    type: ResumeResponseDto,
  })
  async createResume(
    @User() user: AuthenticatedUser,
    @Body() body: { content?: any; fileName?: string },
  ): Promise<ApiResponseDto<ResumeResponseDto>> {
    const resume = await this.resumesService.createResume(
      user.uid,
      body.content,
      body.fileName || 'New Resume',
    );

    const resumeObj = (resume as any).toObject();
    const resumeDto = {
      ...resumeObj,
      id: resumeObj._id.toString(),
      userId: resume.userId.toString(),
    };
    delete resumeDto._id;

    return {
      success: true,
      message: 'Resume created successfully',
      data: resumeDto,
    };
  }

  @Put(':id/content')
  @ApiOperation({ summary: 'Save structured resume content' })
  async updateContent(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: UpdateResumeContentDto,
  ): Promise<ApiResponseDto<ResumeResponseDto>> {
    const resume = await this.resumesService.updateContent(user.uid, id, body.content);
    const resumeObj = (resume as any).toObject();
    const resumeDto = {
      ...resumeObj,
      id: resumeObj._id.toString(),
      userId: resume.userId.toString(),
    };
    delete resumeDto._id;
    return {
      success: true,
      message: 'Resume content saved',
      data: resumeDto,
    };
  }

  @Get('templates')
  @ApiOperation({ summary: 'List available resume templates' })
  async listTemplates(): Promise<ApiResponseDto<any[]>> {
    const templates = this.resumesService.listTemplates();
    return { success: true, message: 'Templates loaded', data: templates };
  }

  @Put(':id/template')
  @ApiOperation({ summary: 'Select a resume template' })
  async updateTemplate(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: UpdateResumeTemplateDto,
  ): Promise<ApiResponseDto<ResumeResponseDto>> {
    const resume = await this.resumesService.updateTemplate(user.uid, id, body);
    const resumeObj = (resume as any).toObject();
    const resumeDto = {
      ...resumeObj,
      id: resumeObj._id.toString(),
      userId: resume.userId.toString(),
    };
    delete resumeDto._id;
    return {
      success: true,
      message: 'Template updated',
      data: resumeDto,
    };
  }

  @Post(':id/export')
  @ApiOperation({ summary: 'Export resume to PDF' })
  async exportResume(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponseDto<ResumeResponseDto>> {
    const resume = await this.resumesService.exportResume(user.uid, id);
    const resumeObj = (resume as any).toObject();
    const resumeDto = {
      ...resumeObj,
      id: resumeObj._id.toString(),
      userId: resume.userId.toString(),
    };
    delete resumeDto._id;
    return {
      success: true,
      message: 'Export generated',
      data: resumeDto,
    };
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Download exported PDF' })
  async download(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { stream, fileName } = await this.resumesService.getExportStream(user.uid, id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    stream.pipe(res);
  }

  @Post(':id/enhance-ai')
  @ApiOperation({ summary: 'Enhance resume with AI and create new version' })
  async enhanceWithAI(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponseDto<ResumeResponseDto>> {
    const aiEnhancedResume = await this.resumesService.enhanceResumeWithAI(user.uid, id);
    const resumeObj = (aiEnhancedResume as any).toObject();
    const resumeDto = {
      ...resumeObj,
      id: resumeObj._id.toString(),
      userId: aiEnhancedResume.userId.toString(),
    };
    delete resumeDto._id;
    return {
      success: true,
      message: 'Resume enhanced with AI successfully',
      data: resumeDto,
    };
  }

  @Get('ai-stats')
  @ApiOperation({ summary: 'Get AI resume usage statistics' })
  async getAiStats(
    @User() user: AuthenticatedUser,
  ): Promise<ApiResponseDto<{ used: number; limit: number; remaining: number }>> {
    const stats = await this.resumesService.getAiResumeStats(user.uid);
    return {
      success: true,
      message: 'AI resume stats retrieved',
      data: stats,
    };
  }

  @Get('history')
  @ApiOperation({ summary: 'Get resume analysis history' })
  @ApiResponse({
    status: 200,
    description: 'Resume history retrieved successfully',
    type: [ResumeResponseDto],
  })
  async getHistory(
    @User() user: AuthenticatedUser,
    @Query() query: ResumeHistoryDto,
  ): Promise<ApiResponseDto<ResumeResponseDto[]>> {
    const { resumes, total } = await this.resumesService.getResumeHistory(
      user.uid,
      query.page,
      query.limit,
      query.status,
      query.search,
    );

    const totalPages = Math.ceil(total / query.getLimit());

    const resumeDtos = resumes.map(resume => {
      const resumeObj = (resume as any).toObject();
      const dto = {
        ...resumeObj,
        id: resumeObj._id.toString(),
        userId: resume.userId.toString(),
      };
      delete dto._id;
      return dto;
    });

    return {
      success: true,
      message: 'Resume history retrieved successfully',
      data: resumeDtos,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific resume by ID' })
  @ApiResponse({
    status: 200,
    description: 'Resume retrieved successfully',
    type: ResumeResponseDto,
  })
  async getResume(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponseDto<ResumeResponseDto>> {
    const resume = await this.resumesService.getResumeById(user.uid, id);

    const resumeObj = (resume as any).toObject();
    const resumeDto = {
      ...resumeObj,
      id: resumeObj._id.toString(),
      userId: resume.userId.toString(),
    };
    delete resumeDto._id;

    return {
      success: true,
      message: 'Resume retrieved successfully',
      data: resumeDto,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a resume' })
  @ApiResponse({
    status: 200,
    description: 'Resume deleted successfully',
  })
  async deleteResume(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponseDto<null>> {
    await this.resumesService.deleteResume(user.uid, id);

    return {
      success: true,
      message: 'Resume deleted successfully',
      data: null,
    };
  }
}
