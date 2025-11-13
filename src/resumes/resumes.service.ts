import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Resume, ResumeDocument } from './schemas/resume.schema';
import { AnalyzeResumeDto } from './dto/resume.dto';
import { UsersService } from '../users/users.service';
import { StorageService } from '../shared/services/storage.service';
import { AiService } from '../shared/services/ai.service';
import pdfParse from 'pdf-parse';
import * as mammoth from 'mammoth';
import puppeteer from 'puppeteer';

@Injectable()
export class ResumesService {
  private readonly logger = new Logger(ResumesService.name);

  constructor(
    @InjectModel(Resume.name) private resumeModel: Model<ResumeDocument>,
    private usersService: UsersService,
    private storage: StorageService,
    private ai: AiService,
  ) {}

  async uploadResume(
    userId: string,
    file: Express.Multer.File,
    fileUrl: string,
    fileKey: string,
  ): Promise<Resume> {
    // Check user credits
    const user = await this.usersService.findByFirebaseUid(userId);
    if (user.resumeCredits <= 0) {
      throw new ForbiddenException('Insufficient resume credits');
    }

    const resume = new this.resumeModel({
      userId: new Types.ObjectId(user._id),
      fileName: file.originalname,
      fileUrl,
      fileKey,
      fileSize: file.size,
      fileType: file.originalname.split('.').pop().toLowerCase(),
      status: 'pending',
    });

    return resume.save();
  }

  async createResume(userId: string, content?: any, fileName: string = 'New Resume'): Promise<Resume> {
    this.logger.log(`Creating new resume for user ${userId}`);

    // Check user credits
    const user = await this.usersService.findByFirebaseUid(userId);
    if (user.resumeCredits <= 0) {
      throw new ForbiddenException('Insufficient resume credits');
    }

    const resume = new this.resumeModel({
      userId: new Types.ObjectId(user._id),
      fileName,
      fileUrl: '', // No file URL for created resumes
      fileKey: '', // No file key for created resumes
      fileSize: 0,
      fileType: 'pdf', // Default to PDF
      status: 'pending',
      content: content || {},
    });

    return resume.save();
  }

  async parseResume(userId: string, file: Express.Multer.File): Promise<any> {
    this.logger.log(`Parsing resume for user ${userId}`);

    // Extract text from file
    const fileType = file.originalname.split('.').pop().toLowerCase();
    let extractedText = '';

    try {
      if (fileType === 'pdf') {
        this.logger.log('Parsing PDF file...');
        const parsed = await pdfParse(file.buffer);
        extractedText = parsed.text || '';
        this.logger.log(`PDF parsed: ${parsed.numpages} pages, ${extractedText.length} characters`);
      } else if (fileType === 'docx') {
        this.logger.log('Parsing DOCX file...');
        const result = await mammoth.extractRawText({ buffer: file.buffer } as any);
        extractedText = result.value || '';
        this.logger.log(`DOCX parsed: ${extractedText.length} characters`);
      } else {
        throw new BadRequestException('Unsupported file type. Please upload PDF or DOCX.');
      }

      if (!extractedText || extractedText.trim().length === 0) {
        throw new BadRequestException('Could not extract text from file. The file may be empty or corrupted.');
      }

      // Use AI to parse the resume into structured data
      this.logger.log('Calling AI service to parse resume...');
      const parsedData = await this.ai.parseResumeToStructuredData(extractedText);

      this.logger.log('Resume parsed successfully');
      return parsedData;
    } catch (error) {
      this.logger.error('Error parsing resume:', error);
      throw error;
    }
  }

  async scanResume(
    userId: string,
    jobDescription: string,
    file?: Express.Multer.File,
    resumeText?: string,
  ): Promise<any> {
    this.logger.log(`Scanning resume for user ${userId}`);

    // Check user credits (-1 means unlimited for premium users)
    const user = await this.usersService.findByFirebaseUid(userId);
    if (user.resumeCredits !== -1 && user.resumeCredits <= 0) {
      throw new ForbiddenException('Insufficient resume credits');
    }

    let extractedText = resumeText || '';
    let fileName = 'Resume Scan';
    let fileKey: string | undefined;

    // Extract text from file if provided
    if (file && !extractedText) {
      const fileType = file.originalname.split('.').pop().toLowerCase();
      fileName = file.originalname;

      try {
        if (fileType === 'pdf') {
          const parsed = await pdfParse(file.buffer);
          extractedText = parsed.text || '';
        } else if (fileType === 'docx') {
          const result = await mammoth.extractRawText({ buffer: file.buffer } as any);
          extractedText = result.value || '';
        } else {
          throw new BadRequestException('Unsupported file type. Please upload PDF or DOCX.');
        }

        // Upload file to S3
        const key = `resumes/${user._id}/${Date.now()}-${file.originalname}`;
        await this.storage.uploadBuffer({
          buffer: file.buffer,
          key,
          contentType: file.mimetype,
          acl: 'private'
        });
        fileKey = key;
      } catch (error) {
        this.logger.error('Error extracting text from file:', error);
        throw new BadRequestException('Failed to extract text from file');
      }
    }

    if (!extractedText || extractedText.trim().length === 0) {
      throw new BadRequestException('Resume text is empty');
    }

    if (!jobDescription || jobDescription.trim().length === 0) {
      throw new BadRequestException('Job description is required');
    }

    // Use AI to scan resume against job description
    this.logger.log('Calling AI service to scan resume...');
    const scanResult = await this.ai.scanResumeAgainstJob(extractedText, jobDescription);

    // Save scan result to database
    try {
      const resume = await this.resumeModel.create({
        userId: new Types.ObjectId(user._id),
        fileName,
        fileKey,
        fileSize: file?.size || 0,
        fileType: file ? file.originalname.split('.').pop().toLowerCase() : 'txt',
        analysisResult: {
          score: scanResult.matchRate || 0,
          strengths: scanResult.recruiterTips?.strengths || [],
          weaknesses: scanResult.recruiterTips?.improvements || [],
          suggestions: scanResult.recruiterTips?.tips || [],
          keywords: scanResult.searchability?.found || [],
          sections: {
            contact: true,
            summary: true,
            experience: true,
            education: true,
            skills: true,
          },
          atsCompatibility: scanResult.searchability?.score || 0,
          categoryScores: {
            content: scanResult.matchRate || 0,
            formatting: scanResult.formatting?.score || 0,
            keywords: scanResult.searchability?.score || 0,
            experience: scanResult.softSkills?.score || 0,
            education: 0,
            skills: scanResult.hardSkills?.score || 0,
          },
          keywordAnalysis: {
            found: scanResult.searchability?.found || [],
            missing: scanResult.searchability?.missing || [],
            suggestions: scanResult.searchability?.tips || [],
          },
        },
        status: 'completed',
        processedAt: new Date(),
      });

      this.logger.log(`Scan result saved with ID: ${resume._id}`);
    } catch (error) {
      this.logger.error('Error saving scan result:', error);
      // Don't throw error, just log it - we still want to return the scan result
    }

    // Deduct credit only if not unlimited (-1 means unlimited)
    const currentUser = await this.usersService.findByFirebaseUid(userId);
    if (currentUser.resumeCredits !== -1) {
      await this.usersService.deductResumeCredit(userId);
    }

    this.logger.log('Resume scanned successfully');
    return scanResult;
  }

  async analyzeResume(
    userId: string,
    analyzeResumeDto: AnalyzeResumeDto,
  ): Promise<Resume> {
    this.logger.log(`Starting analysis for resume: ${analyzeResumeDto.resumeId}`);

    const user = await this.usersService.findByFirebaseUid(userId);
    const resume = await this.resumeModel.findOne({
      _id: analyzeResumeDto.resumeId,
      userId: new Types.ObjectId(user._id),
    });

    if (!resume) {
      throw new NotFoundException('Resume not found');
    }

    this.logger.log(`Resume found: ${resume.fileName}, status: ${resume.status}`);

    if (resume.status === 'processing') {
      throw new BadRequestException('Resume is already being processed');
    }

    // Check if re-analysis is requested (has job description or target role)
    const isReanalysis = !!(analyzeResumeDto.jobDescription || analyzeResumeDto.targetRole);

    this.logger.log(`Is re-analysis: ${isReanalysis}`);
    if (isReanalysis) {
      this.logger.log(`Job description provided: ${!!analyzeResumeDto.jobDescription}`);
      this.logger.log(`Target role provided: ${!!analyzeResumeDto.targetRole}`);
    }

    // If already completed and no re-analysis requested, return cached result
    if (resume.status === 'completed' && !isReanalysis) {
      this.logger.log('Returning cached analysis result');
      return resume;
    }

    // Update status to processing
    resume.status = 'processing';
    await resume.save();
    this.logger.log('Status updated to processing');

    try {
      this.logger.log('Extracting resume text...');
      const resumeText = await this.extractResumeText(resume);
      this.logger.log(`Extracted ${resumeText.length} characters from resume`);

      if (!resumeText || resumeText.trim().length === 0) {
        throw new BadRequestException('Could not extract text from resume file');
      }

      this.logger.log('Calling AI service for analysis...');
      const analysisResult = await this.ai.generateResumeAnalysis({
        resumeText,
        jobDescription: analyzeResumeDto.jobDescription,
        targetRole: analyzeResumeDto.targetRole,
      });

      this.logger.log(`Analysis completed: score=${analysisResult.score}`);

      // Update resume with analysis results
      resume.analysisResult = analysisResult as any;
      resume.status = 'completed';
      resume.processedAt = new Date();
      await resume.save();

      this.logger.log('Resume updated with analysis results');

      // Deduct credit from user only on first analysis
      if (!isReanalysis) {
        await this.usersService.updateCredits(userId, -1);
        this.logger.log('Credit deducted from user');
      }

      return resume;
    } catch (error: any) {
      this.logger.error(`Analysis failed: ${error.message}`, error.stack);
      // Update status to failed
      resume.status = 'failed';
      resume.errorMessage = error.message;
      await resume.save();
      throw error;
    }
  }

  async getResumeHistory(
    userId: string,
    page: number = 1,
    limit: number = 10,
    status?: string,
    search?: string,
  ): Promise<{ resumes: Resume[], total: number }> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const skip = (page - 1) * limit;

    const filter: any = { userId: new Types.ObjectId(user._id) };
    
    if (status) {
      filter.status = status;
    }

    if (search) {
      filter.fileName = { $regex: search, $options: 'i' };
    }

    const [resumes, total] = await Promise.all([
      this.resumeModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.resumeModel.countDocuments(filter).exec(),
    ]);

    return { resumes, total };
  }

  async getResumeById(userId: string, resumeId: string): Promise<Resume> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const resume = await this.resumeModel.findOne({
      _id: resumeId,
      userId: new Types.ObjectId(user._id),
    });

    if (!resume) {
      throw new NotFoundException('Resume not found');
    }

    return resume;
  }

  async deleteResume(userId: string, resumeId: string): Promise<void> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const result = await this.resumeModel.deleteOne({
      _id: resumeId,
      userId: new Types.ObjectId(user._id),
    });

    if (result.deletedCount === 0) {
      throw new NotFoundException('Resume not found');
    }
  }

  private async extractResumeText(resume: Resume): Promise<string> {
    if (!resume.fileKey) {
      throw new BadRequestException('File not available for analysis');
    }

    this.logger.log(`Extracting text from ${resume.fileType} file: ${resume.fileKey}`);

    try {
      const buffer = await this.storage.getObjectBuffer(resume.fileKey);
      this.logger.log(`Retrieved file buffer: ${buffer.length} bytes`);

      const type = (resume.fileType || '').toLowerCase();
      let extractedText = '';

      if (type === 'pdf') {
        this.logger.log('Parsing PDF file...');
        const parsed = await pdfParse(buffer);
        extractedText = parsed.text || '';
        this.logger.log(`PDF parsed: ${parsed.numpages} pages, ${extractedText.length} characters`);
      } else if (type === 'docx') {
        this.logger.log('Parsing DOCX file...');
        const result = await mammoth.extractRawText({ buffer } as any);
        extractedText = result.value || '';
        this.logger.log(`DOCX parsed: ${extractedText.length} characters`);
      } else if (type === 'doc') {
        throw new BadRequestException('Legacy .doc files are not supported. Please upload PDF or DOCX.');
      } else {
        throw new BadRequestException(`Unsupported file type: ${type}`);
      }

      if (!extractedText || extractedText.trim().length === 0) {
        this.logger.warn('Extracted text is empty!');
        throw new BadRequestException('Could not extract text from file. The file may be empty or corrupted.');
      }

      this.logger.log(`Text extraction successful: ${extractedText.length} characters`);
      return extractedText;
    } catch (error: any) {
      this.logger.error(`Text extraction failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  async updateContent(userId: string, resumeId: string, content: any): Promise<Resume> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const resume = await this.resumeModel.findOne({ _id: resumeId, userId: new Types.ObjectId(user._id) });
    if (!resume) throw new NotFoundException('Resume not found');
    resume.content = content;
    return resume.save();
  }

  listTemplates(): Array<{ id: string; name: string; preview?: string }> {
    return [
      { id: 'classic-professional', name: 'Classic Professional' },
      { id: 'modern-professional', name: 'Modern Professional' },
      { id: 'minimal-clean', name: 'Minimal Clean' },
    ];
  }

  async updateTemplate(userId: string, resumeId: string, tpl: { id: string; options?: Record<string, any> }): Promise<Resume> {
    const user = await this.usersService.findByFirebaseUid(userId);
    const resume = await this.resumeModel.findOne({ _id: resumeId, userId: new Types.ObjectId(user._id) });
    if (!resume) throw new NotFoundException('Resume not found');
    resume.template = { id: tpl.id, options: tpl.options || {} } as any;
    return resume.save();
  }

  private buildHtml(resume: Resume): string {
    const c = (resume.content as any) || {};
    const t = (resume.template as any) || { id: 'modern-professional' };

    this.logger.log(`Building HTML for template: ${t.id}`);

    // Route to the appropriate template builder
    switch (t.id) {
      case 'classic-professional':
        return this.buildClassicTemplate(c);
      case 'modern-professional':
        return this.buildModernTemplate(c);
      case 'minimal-clean':
        return this.buildMinimalTemplate(c);
      default:
        return this.buildModernTemplate(c);
    }
  }

  private buildModernTemplate(c: any): string {
    // Get template colors
    const colors = {
      primary: '#1f2937',
      secondary: '#4b5563',
      accent: '#6b7280'
    };

    // Extract personal info
    const personalInfo = c.personalInfo || {};
    const fullName = personalInfo.fullName || 'Resume';
    const email = personalInfo.email || '';
    const phone = personalInfo.phone || '';
    const location = personalInfo.location || '';
    const linkedin = personalInfo.linkedin || '';
    const website = personalInfo.website || '';
    const summary = personalInfo.summary || '';

    // Build experience HTML
    const expHtml = (c.experience || [])
      .map((e: any) => `
        <div class="experience-item">
          <div class="exp-header">
            <h3>${e.position || 'Position'}</h3>
            <span class="date">${e.startDate || ''} - ${e.current ? 'Present' : (e.endDate || 'Present')}</span>
          </div>
          <p class="company">${e.company || ''}</p>
          <p class="description">${e.description || ''}</p>
          ${e.achievements && e.achievements.length ? `<ul class="achievements">${e.achievements.map((a: string) => `<li>${a}</li>`).join('')}</ul>` : ''}
        </div>
      `)
      .join('');

    // Build education HTML
    const eduHtml = (c.education || [])
      .map((e: any) => `
        <div class="education-item">
          <div class="edu-header">
            <h3>${e.degree || ''} in ${e.field || ''}</h3>
            <span class="date">${e.startDate || ''} - ${e.endDate || 'Present'}</span>
          </div>
          <p class="institution">${e.institution || ''}</p>
          ${e.gpa ? `<p class="gpa">GPA: ${e.gpa}</p>` : ''}
          ${e.honors ? `<p class="honors">${e.honors}</p>` : ''}
        </div>
      `)
      .join('');

    // Build skills HTML
    const skillsHtml = (c.skills || [])
      .map((s: any) => `
        <div class="skill-group">
          <span class="skill-category">${s.category || 'Skills'}:</span>
          <span class="skill-items">${Array.isArray(s.items) ? s.items.join(', ') : s.items || ''}</span>
        </div>
      `)
      .join('');

    // Build projects HTML
    const projHtml = (c.projects || [])
      .map((p: any) => `
        <div class="project-item">
          <h3>${p.name || ''}</h3>
          ${p.url ? `<a href="${p.url}" class="project-link">${p.url}</a>` : ''}
          <p class="description">${p.description || ''}</p>
          ${p.technologies && p.technologies.length ? `<p class="technologies"><strong>Technologies:</strong> ${p.technologies.join(', ')}</p>` : ''}
        </div>
      `)
      .join('');

    // Build certifications HTML
    const certHtml = (c.certifications || [])
      .map((cert: any) => `
        <div class="cert-item">
          <div class="cert-header">
            <div>
              <h3>${cert.name || ''}</h3>
              <p class="issuer">${cert.issuer || ''}</p>
            </div>
            <span class="date">${cert.date || ''}</span>
          </div>
          ${cert.url ? `<a href="${cert.url}" class="cert-link">View Credential</a>` : ''}
        </div>
      `)
      .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${fullName} - Resume</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Inter', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      line-height: 1.4;
      color: #1f2937;
      background: white;
      font-size: 10pt;
    }
    .container { max-width: 8.5in; margin: 0 auto; }

    /* Header */
    .header {
      background: ${colors.primary};
      color: white;
      padding: 1.25rem 1.5rem;
    }
    .header h1 {
      font-size: 1.75rem;
      font-weight: 700;
      margin-bottom: 0.35rem;
    }
    .contact-info {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      font-size: 0.8rem;
      margin-top: 0.35rem;
    }
    .contact-info a { color: white; text-decoration: none; }
    .contact-info a:hover { text-decoration: underline; }

    /* Content */
    .content { padding: 1.25rem 1.5rem; }
    .section { margin-bottom: 1.25rem; }
    .section h2 {
      font-size: 1.1rem;
      font-weight: 700;
      color: ${colors.primary};
      margin-bottom: 0.6rem;
      padding-bottom: 0.3rem;
      border-bottom: 2px solid ${colors.primary};
    }

    /* Summary */
    .summary {
      font-size: 0.9rem;
      line-height: 1.5;
      color: #374151;
    }

    /* Experience */
    .experience-item { margin-bottom: 1rem; }
    .exp-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 0.2rem;
    }
    .exp-header h3 {
      font-size: 1rem;
      font-weight: 600;
      color: #111827;
    }
    .date {
      font-size: 0.8rem;
      color: #6b7280;
      white-space: nowrap;
    }
    .company {
      font-size: 0.9rem;
      font-weight: 500;
      color: ${colors.secondary};
      margin-bottom: 0.3rem;
    }
    .description {
      color: #374151;
      margin-bottom: 0.3rem;
      font-size: 0.9rem;
    }
    .achievements {
      margin-left: 1.25rem;
      color: #374151;
      font-size: 0.9rem;
    }
    .achievements li { margin-bottom: 0.15rem; }

    /* Education */
    .education-item { margin-bottom: 0.85rem; }
    .edu-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 0.2rem;
    }
    .edu-header h3 {
      font-size: 1rem;
      font-weight: 600;
      color: #111827;
    }
    .institution {
      font-size: 0.9rem;
      font-weight: 500;
      color: ${colors.secondary};
    }
    .gpa, .honors {
      font-size: 0.8rem;
      color: #6b7280;
      margin-top: 0.2rem;
    }

    /* Skills */
    .skill-group { margin-bottom: 0.4rem; }
    .skill-category {
      font-weight: 600;
      color: #111827;
      font-size: 0.9rem;
    }
    .skill-items {
      color: #374151;
      font-size: 0.9rem;
    }

    /* Projects */
    .project-item { margin-bottom: 0.85rem; }
    .project-item h3 {
      font-size: 1rem;
      font-weight: 600;
      color: #111827;
      margin-bottom: 0.2rem;
    }
    .project-link {
      font-size: 0.8rem;
      color: ${colors.accent};
      text-decoration: none;
      display: block;
      margin-bottom: 0.3rem;
    }
    .project-link:hover { text-decoration: underline; }
    .technologies {
      font-size: 0.8rem;
      color: #6b7280;
      margin-top: 0.3rem;
    }

    /* Certifications */
    .cert-item { margin-bottom: 0.85rem; }
    .cert-header {
      display: flex;
      justify-content: space-between;
      align-items: start;
    }
    .cert-item h3 {
      font-size: 0.95rem;
      font-weight: 600;
      color: #111827;
    }
    .issuer {
      font-size: 0.8rem;
      color: #6b7280;
    }
    .cert-link {
      font-size: 0.8rem;
      color: ${colors.accent};
      text-decoration: none;
    }
    .cert-link:hover { text-decoration: underline; }

    @media print {
      body { background: white; }
      .container { max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <h1>${fullName}</h1>
      <div class="contact-info">
        ${email ? `<span>📧 ${email}</span>` : ''}
        ${phone ? `<span>📱 ${phone}</span>` : ''}
        ${location ? `<span>📍 ${location}</span>` : ''}
        ${linkedin ? `<a href="${linkedin}">🔗 LinkedIn</a>` : ''}
        ${website ? `<a href="${website}">🌐 Website</a>` : ''}
      </div>
    </div>

    <!-- Content -->
    <div class="content">
      ${summary ? `
        <div class="section">
          <h2>Professional Summary</h2>
          <p class="summary">${summary}</p>
        </div>
      ` : ''}

      ${expHtml ? `
        <div class="section">
          <h2>Work Experience</h2>
          ${expHtml}
        </div>
      ` : ''}

      ${eduHtml ? `
        <div class="section">
          <h2>Education</h2>
          ${eduHtml}
        </div>
      ` : ''}

      ${skillsHtml ? `
        <div class="section">
          <h2>Skills</h2>
          ${skillsHtml}
        </div>
      ` : ''}

      ${projHtml ? `
        <div class="section">
          <h2>Projects</h2>
          ${projHtml}
        </div>
      ` : ''}

      ${certHtml ? `
        <div class="section">
          <h2>Certifications</h2>
          ${certHtml}
        </div>
      ` : ''}
    </div>
  </div>
</body>
</html>`;
  }

  private buildClassicTemplate(c: any): string {
    // Extract personal info
    const personalInfo = c.personalInfo || {};
    const fullName = personalInfo.fullName || 'Resume';
    const email = personalInfo.email || '';
    const phone = personalInfo.phone || '';
    const location = personalInfo.location || '';
    const linkedin = personalInfo.linkedin || '';
    const website = personalInfo.website || '';
    const summary = personalInfo.summary || '';

    // Build experience HTML
    const expHtml = (c.experience || [])
      .map((e: any) => `
        <div class="experience-item">
          <div class="exp-header">
            <h3>${e.position || 'Position'}</h3>
            <span class="date">${e.startDate || ''} - ${e.current ? 'Present' : (e.endDate || 'Present')}</span>
          </div>
          <p class="company">${e.company || ''}</p>
          <p class="description">${e.description || ''}</p>
          ${e.achievements && e.achievements.length ? `<ul class="achievements">${e.achievements.map((a: string) => `<li>${a}</li>`).join('')}</ul>` : ''}
        </div>
      `)
      .join('');

    // Build education HTML
    const eduHtml = (c.education || [])
      .map((e: any) => `
        <div class="education-item">
          <div class="edu-header">
            <h3>${e.degree || ''} in ${e.field || ''}</h3>
            <span class="date">${e.startDate || ''} - ${e.endDate || 'Present'}</span>
          </div>
          <p class="institution">${e.institution || ''}</p>
          ${e.gpa ? `<p class="gpa">GPA: ${e.gpa}</p>` : ''}
          ${e.honors ? `<p class="honors">${e.honors}</p>` : ''}
        </div>
      `)
      .join('');

    // Build skills HTML
    const skillsHtml = (c.skills || [])
      .map((s: any) => `
        <div class="skill-group">
          <span class="skill-category">${s.category || 'Skills'}:</span>
          <span class="skill-items">${Array.isArray(s.items) ? s.items.join(', ') : s.items || ''}</span>
        </div>
      `)
      .join('');

    // Build projects HTML
    const projHtml = (c.projects || [])
      .map((p: any) => `
        <div class="project-item">
          <h3>${p.name || ''}</h3>
          ${p.url ? `<a href="${p.url}" class="project-link">${p.url}</a>` : ''}
          <p class="description">${p.description || ''}</p>
          ${p.technologies && p.technologies.length ? `<p class="technologies"><strong>Technologies:</strong> ${p.technologies.join(', ')}</p>` : ''}
        </div>
      `)
      .join('');

    // Build certifications HTML
    const certHtml = (c.certifications || [])
      .map((cert: any) => `
        <div class="cert-item">
          <div class="cert-header">
            <div>
              <h3>${cert.name || ''}</h3>
              <p class="issuer">${cert.issuer || ''}</p>
            </div>
            <span class="date">${cert.date || ''}</span>
          </div>
          ${cert.url ? `<a href="${cert.url}" class="cert-link">View Credential</a>` : ''}
        </div>
      `)
      .join('');

    const contactInfo = [email, phone, location].filter(Boolean).join(' • ');
    const linksInfo = [linkedin, website].filter(Boolean).join(' • ');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${fullName} - Resume</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: Georgia, serif;
      line-height: 1.4;
      color: #1f2937;
      background: white;
      padding: 1.25rem 1.5rem;
      font-size: 10pt;
    }
    .container { max-width: 8.5in; margin: 0 auto; }

    /* Header - Centered with underline */
    .header {
      text-align: center;
      border-bottom: 2px solid #1f2937;
      padding-bottom: 0.6rem;
      margin-bottom: 1rem;
    }
    .header h1 {
      font-size: 1.75rem;
      font-weight: 700;
      margin-bottom: 0.35rem;
      color: #1f2937;
    }
    .contact-info {
      font-size: 0.8rem;
      color: #4b5563;
    }
    .links-info {
      font-size: 0.8rem;
      color: #4b5563;
      margin-top: 0.2rem;
    }

    /* Sections */
    .section {
      margin-bottom: 1.1rem;
    }
    .section h2 {
      font-size: 1.05rem;
      font-weight: 700;
      text-transform: uppercase;
      border-bottom: 1px solid #d1d5db;
      padding-bottom: 0.2rem;
      margin-bottom: 0.55rem;
      color: #1f2937;
    }

    .summary {
      color: #374151;
      margin-bottom: 0.75rem;
      font-size: 0.9rem;
    }

    /* Experience */
    .experience-item, .education-item, .project-item, .cert-item {
      margin-bottom: 0.85rem;
    }
    .exp-header, .edu-header, .cert-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 0.2rem;
    }
    .exp-header h3, .edu-header h3 {
      font-size: 1rem;
      font-weight: 600;
      color: #1f2937;
    }
    .date {
      font-size: 0.8rem;
      color: #6b7280;
    }
    .company, .institution {
      font-size: 0.9rem;
      color: #4b5563;
      margin-bottom: 0.3rem;
    }
    .description {
      color: #374151;
      margin-bottom: 0.3rem;
      font-size: 0.9rem;
    }
    .achievements {
      list-style-position: inside;
      color: #374151;
      margin-left: 1rem;
      font-size: 0.9rem;
    }
    .gpa, .honors {
      font-size: 0.8rem;
      color: #6b7280;
      margin-top: 0.2rem;
    }

    /* Skills */
    .skill-group {
      margin-bottom: 0.4rem;
    }
    .skill-category {
      font-weight: 600;
      color: #1f2937;
      font-size: 0.9rem;
    }
    .skill-items {
      color: #374151;
      font-size: 0.9rem;
    }

    /* Projects */
    .project-item h3 {
      font-size: 1rem;
      font-weight: 600;
      color: #1f2937;
    }
    .project-link {
      font-size: 0.8rem;
      color: #6b7280;
      text-decoration: none;
    }
    .technologies {
      font-size: 0.8rem;
      color: #6b7280;
      margin-top: 0.2rem;
    }

    /* Certifications */
    .cert-item h3 {
      font-weight: 600;
      color: #1f2937;
      font-size: 0.95rem;
    }
    .issuer {
      font-size: 0.8rem;
      color: #6b7280;
    }
    .cert-link {
      font-size: 0.8rem;
      color: #6b7280;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <h1>${fullName}</h1>
      ${contactInfo ? `<div class="contact-info">${contactInfo}</div>` : ''}
      ${linksInfo ? `<div class="links-info">${linksInfo}</div>` : ''}
    </div>

    <!-- Content -->
    ${summary ? `
      <div class="section">
        <h2>Professional Summary</h2>
        <p class="summary">${summary}</p>
      </div>
    ` : ''}

    ${expHtml ? `
      <div class="section">
        <h2>Work Experience</h2>
        ${expHtml}
      </div>
    ` : ''}

    ${eduHtml ? `
      <div class="section">
        <h2>Education</h2>
        ${eduHtml}
      </div>
    ` : ''}

    ${skillsHtml ? `
      <div class="section">
        <h2>Skills</h2>
        ${skillsHtml}
      </div>
    ` : ''}

    ${projHtml ? `
      <div class="section">
        <h2>Projects</h2>
        ${projHtml}
      </div>
    ` : ''}

    ${certHtml ? `
      <div class="section">
        <h2>Certifications</h2>
        ${certHtml}
      </div>
    ` : ''}
  </div>
</body>
</html>`;
  }

  private buildMinimalTemplate(c: any): string {
    // Extract personal info
    const personalInfo = c.personalInfo || {};
    const fullName = personalInfo.fullName || 'Resume';
    const email = personalInfo.email || '';
    const phone = personalInfo.phone || '';
    const location = personalInfo.location || '';
    const linkedin = personalInfo.linkedin || '';
    const website = personalInfo.website || '';
    const summary = personalInfo.summary || '';

    // Build experience HTML
    const expHtml = (c.experience || [])
      .map((e: any) => `
        <div class="experience-item">
          <div class="exp-header">
            <h3>${e.position || 'Position'}</h3>
            <span class="date">${e.startDate || ''} - ${e.current ? 'Present' : (e.endDate || 'Present')}</span>
          </div>
          <p class="company">${e.company || ''}</p>
          <p class="description">${e.description || ''}</p>
          ${e.achievements && e.achievements.length ? `<ul class="achievements">${e.achievements.map((a: string) => `<li>${a}</li>`).join('')}</ul>` : ''}
        </div>
      `)
      .join('');

    // Build education HTML
    const eduHtml = (c.education || [])
      .map((e: any) => `
        <div class="education-item">
          <div class="edu-header">
            <h3>${e.degree || ''} in ${e.field || ''}</h3>
            <span class="date">${e.startDate || ''} - ${e.endDate || 'Present'}</span>
          </div>
          <p class="institution">${e.institution || ''}</p>
          ${e.gpa ? `<p class="gpa">GPA: ${e.gpa}</p>` : ''}
          ${e.honors ? `<p class="honors">${e.honors}</p>` : ''}
        </div>
      `)
      .join('');

    // Build skills HTML
    const skillsHtml = (c.skills || [])
      .map((s: any) => `
        <div class="skill-group">
          <span class="skill-category">${s.category || 'Skills'}:</span>
          <span class="skill-items">${Array.isArray(s.items) ? s.items.join(', ') : s.items || ''}</span>
        </div>
      `)
      .join('');

    // Build projects HTML
    const projHtml = (c.projects || [])
      .map((p: any) => `
        <div class="project-item">
          <h3>${p.name || ''}</h3>
          ${p.url ? `<a href="${p.url}" class="project-link">${p.url}</a>` : ''}
          <p class="description">${p.description || ''}</p>
          ${p.technologies && p.technologies.length ? `<p class="technologies"><strong>Technologies:</strong> ${p.technologies.join(', ')}</p>` : ''}
        </div>
      `)
      .join('');

    // Build certifications HTML
    const certHtml = (c.certifications || [])
      .map((cert: any) => `
        <div class="cert-item">
          <div class="cert-header">
            <div>
              <h3>${cert.name || ''}</h3>
              <p class="issuer">${cert.issuer || ''}</p>
            </div>
            <span class="date">${cert.date || ''}</span>
          </div>
          ${cert.url ? `<a href="${cert.url}" class="cert-link">View Credential</a>` : ''}
        </div>
      `)
      .join('');

    const contactInfo = [email, phone, location].filter(Boolean).join(' • ');
    const linksInfo = [linkedin, website].filter(Boolean).join(' • ');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${fullName} - Resume</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: Arial, sans-serif;
      line-height: 1.4;
      color: #000000;
      background: white;
      padding: 1.25rem 1.5rem;
      font-size: 10pt;
    }
    .container { max-width: 8.5in; margin: 0 auto; }

    /* Header - Left-aligned, minimal */
    .header {
      margin-bottom: 1.1rem;
    }
    .header h1 {
      font-size: 1.85rem;
      font-weight: 700;
      margin-bottom: 0.4rem;
      color: #000000;
    }
    .contact-info {
      font-size: 0.8rem;
      color: #4b5563;
    }
    .links-info {
      font-size: 0.8rem;
      color: #4b5563;
      margin-top: 0.2rem;
    }

    /* Sections */
    .section {
      margin-bottom: 1.1rem;
    }
    .section h2 {
      font-size: 1rem;
      font-weight: 700;
      margin-bottom: 0.6rem;
      color: #000000;
    }

    .summary {
      color: #374151;
      margin-bottom: 0.75rem;
      font-size: 0.9rem;
    }

    /* Experience */
    .experience-item, .education-item, .project-item, .cert-item {
      margin-bottom: 0.9rem;
    }
    .exp-header, .edu-header, .cert-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 0.2rem;
    }
    .exp-header h3, .edu-header h3 {
      font-size: 1rem;
      font-weight: 600;
      color: #000000;
    }
    .date {
      font-size: 0.8rem;
      color: #6b7280;
    }
    .company, .institution {
      font-size: 0.9rem;
      color: #4b5563;
      margin-bottom: 0.3rem;
    }
    .description {
      color: #374151;
      margin-bottom: 0.3rem;
      font-size: 0.9rem;
    }
    .achievements {
      list-style-position: inside;
      color: #374151;
      margin-left: 1rem;
      font-size: 0.9rem;
    }
    .gpa, .honors {
      font-size: 0.8rem;
      color: #6b7280;
      margin-top: 0.2rem;
    }

    /* Skills */
    .skill-group {
      margin-bottom: 0.4rem;
    }
    .skill-category {
      font-weight: 600;
      color: #000000;
      font-size: 0.9rem;
    }
    .skill-items {
      color: #374151;
      font-size: 0.9rem;
    }

    /* Projects */
    .project-item h3 {
      font-size: 1rem;
      font-weight: 600;
      color: #000000;
    }
    .project-link {
      font-size: 0.8rem;
      color: #6b7280;
      text-decoration: none;
    }
    .technologies {
      font-size: 0.8rem;
      color: #6b7280;
      margin-top: 0.2rem;
    }

    /* Certifications */
    .cert-item h3 {
      font-weight: 600;
      color: #000000;
      font-size: 0.95rem;
    }
    .issuer {
      font-size: 0.8rem;
      color: #6b7280;
    }
    .cert-link {
      font-size: 0.8rem;
      color: #6b7280;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <h1>${fullName}</h1>
      ${contactInfo ? `<div class="contact-info">${contactInfo}</div>` : ''}
      ${linksInfo ? `<div class="links-info">${linksInfo}</div>` : ''}
    </div>

    <!-- Content -->
    ${summary ? `
      <div class="section">
        <h2>Summary</h2>
        <p class="summary">${summary}</p>
      </div>
    ` : ''}

    ${expHtml ? `
      <div class="section">
        <h2>Experience</h2>
        ${expHtml}
      </div>
    ` : ''}

    ${eduHtml ? `
      <div class="section">
        <h2>Education</h2>
        ${eduHtml}
      </div>
    ` : ''}

    ${skillsHtml ? `
      <div class="section">
        <h2>Skills</h2>
        ${skillsHtml}
      </div>
    ` : ''}

    ${projHtml ? `
      <div class="section">
        <h2>Projects</h2>
        ${projHtml}
      </div>
    ` : ''}

    ${certHtml ? `
      <div class="section">
        <h2>Certifications</h2>
        ${certHtml}
      </div>
    ` : ''}
  </div>
</body>
</html>`;
  }

  async exportResume(userId: string, resumeId: string): Promise<Resume> {
    console.log('=== EXPORT RESUME SERVICE STARTED ===');
    console.log('User ID:', userId);
    console.log('Resume ID:', resumeId);

    const user = await this.usersService.findByFirebaseUid(userId);
    console.log('User found:', user._id);

    const resume = await this.resumeModel.findOne({ _id: resumeId, userId: new Types.ObjectId(user._id) });
    if (!resume) {
      console.error('Resume not found');
      throw new NotFoundException('Resume not found');
    }
    console.log('Resume found:', resume._id);

    console.log('Building HTML...');
    const html = this.buildHtml(resume);
    console.log('HTML built, length:', html.length);

    console.log('Launching Puppeteer...');
    const browser = await puppeteer.launch({
      headless: 'new' as any,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
    });

    try {
      console.log('Creating new page...');
      const page = await browser.newPage();

      console.log('Setting content...');
      await page.setContent(html, { waitUntil: 'networkidle0' });

      console.log('Generating PDF...');
      const pdfData = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '0.5in', right: '0.5in', bottom: '0.5in', left: '0.5in' }
      });

      const pdfBuffer = Buffer.isBuffer(pdfData) ? pdfData : Buffer.from(pdfData);
      console.log('PDF generated, size:', pdfBuffer.length, 'bytes');

      const key = `exports/${userId}/${resume._id}-${Date.now()}.pdf`;
      console.log('Uploading to S3, key:', key);

      await this.storage.uploadBuffer({ buffer: pdfBuffer, key, contentType: 'application/pdf', acl: 'private' });
      console.log('Upload complete');

      resume.exportFileKey = key;
      resume.lastExportedAt = new Date();
      await resume.save();

      console.log('=== EXPORT RESUME SERVICE COMPLETED ===');
      return resume;
    } catch (error) {
      console.error('=== EXPORT RESUME SERVICE FAILED ===');
      console.error('Error:', error);
      throw error;
    } finally {
      await browser.close();
      console.log('Browser closed');
    }
  }

  async getExportStream(userId: string, resumeId: string): Promise<{ stream: NodeJS.ReadableStream; fileName: string }> {
    console.log('=== GET EXPORT STREAM STARTED ===');
    console.log('User ID:', userId);
    console.log('Resume ID:', resumeId);

    const user = await this.usersService.findByFirebaseUid(userId);
    console.log('User found:', user._id);

    const resume = await this.resumeModel.findOne({ _id: resumeId, userId: new Types.ObjectId(user._id) });
    if (!resume) {
      console.error('Resume not found');
      throw new NotFoundException('Resume not found');
    }
    console.log('Resume found:', resume._id);
    console.log('Export file key:', resume.exportFileKey);

    if (!resume.exportFileKey) {
      console.log('No export file key, generating on demand...');
      await this.exportResume(userId, resumeId);
    }

    const refreshed = await this.resumeModel.findById(resumeId).exec();
    const key = refreshed?.exportFileKey || resume.exportFileKey!;
    console.log('Using S3 key:', key);

    const stream = this.storage.getObjectStream(key);
    const name = (resume.fileName || `resume-${resume._id}.pdf`).replace(/\.(pdf|docx?|txt)$/i, '') + '.pdf';
    console.log('File name:', name);
    console.log('=== GET EXPORT STREAM COMPLETED ===');

    return { stream, fileName: name };
  }

  /**
   * Enhance resume with AI and create a new AI-enhanced version
   */
  async enhanceResumeWithAI(userId: string, resumeId: string): Promise<Resume> {
    this.logger.log(`=== ENHANCE RESUME WITH AI STARTED ===`);
    this.logger.log(`User ID: ${userId}, Resume ID: ${resumeId}`);

    // Get user and check limits
    const user = await this.usersService.findByFirebaseUid(userId);
    this.logger.log(`User found: ${user._id}`);

    // Determine AI resume limit based on subscription plan
    let aiResumeLimit = 3; // Free plan default
    if (user.subscriptionPlan === 'basic') {
      aiResumeLimit = 10;
    } else if (user.subscriptionPlan === 'pro' || user.subscriptionPlan === 'premium') {
      aiResumeLimit = 999; // Unlimited for pro/premium
    }

    this.logger.log(`AI Resume Limit: ${aiResumeLimit}, Used: ${user.aiResumesUsed || 0}`);

    // Check if user has reached limit
    if ((user.aiResumesUsed || 0) >= aiResumeLimit) {
      throw new ForbiddenException(`You have reached your AI resume limit (${aiResumeLimit}). Please upgrade your plan.`);
    }

    // Get original resume
    const originalResume = await this.resumeModel.findOne({
      _id: resumeId,
      userId: new Types.ObjectId(user._id)
    });

    if (!originalResume) {
      throw new NotFoundException('Resume not found');
    }

    this.logger.log(`Original resume found: ${originalResume.fileName}`);

    if (!originalResume.content) {
      throw new BadRequestException('Resume has no content to enhance');
    }

    // Enhance content with AI
    this.logger.log('Calling AI service to enhance content...');
    const enhancedContent = await this.ai.enhanceResumeContent(originalResume.content);
    this.logger.log('Content enhanced successfully');

    // Create new AI-enhanced resume
    const aiEnhancedResume = new this.resumeModel({
      userId: new Types.ObjectId(user._id),
      fileName: `${originalResume.fileName} (AI Enhanced)`,
      fileType: 'pdf',
      content: enhancedContent,
      template: originalResume.template,
      status: 'completed',
      isAiEnhanced: true,
      originalResumeId: originalResume._id,
      version: 'ai-enhanced',
    });

    await aiEnhancedResume.save();
    this.logger.log(`AI-enhanced resume created: ${aiEnhancedResume._id}`);

    // Update original resume with reference to AI version
    originalResume.aiEnhancedResumeId = aiEnhancedResume._id as any;
    await originalResume.save();

    // Increment user's AI resume count
    await this.usersService.incrementAiResumesUsed(user.firebaseUid);
    this.logger.log('User AI resume count incremented');

    this.logger.log('=== ENHANCE RESUME WITH AI COMPLETED ===');
    return aiEnhancedResume;
  }

  /**
   * Get AI resume usage stats for a user
   */
  async getAiResumeStats(userId: string): Promise<{ used: number; limit: number; remaining: number }> {
    const user = await this.usersService.findByFirebaseUid(userId);

    let limit = 3; // Free plan default
    if (user.subscriptionPlan === 'basic') {
      limit = 10;
    } else if (user.subscriptionPlan === 'pro' || user.subscriptionPlan === 'premium') {
      limit = 999; // Unlimited
    }

    const used = user.aiResumesUsed || 0;
    const remaining = Math.max(0, limit - used);

    return { used, limit, remaining };
  }
}
