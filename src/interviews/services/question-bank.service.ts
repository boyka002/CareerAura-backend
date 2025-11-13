import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { ConfigService } from '@nestjs/config';
import {
  UserQuestionBank,
  UserQuestionBankDocument,
  QuestionType,
  QuestionFormat,
  BankQuestion,
} from '../schemas/user-question-bank.schema';
import {
  CreateQuestionBankDto,
  UpdateQuestionBankDto,
  UpdateQuestionDto,
  QuestionNoteDto,
  GetQuestionBanksQueryDto,
  QuestionBankResponseDto,
  QuestionBankDetailResponseDto,
  AllNotesResponseDto,
} from '../dto/question-bank.dto';

@Injectable()
export class QuestionBankService {
  private genAI: GoogleGenerativeAI;

  constructor(
    @InjectModel(UserQuestionBank.name)
    private questionBankModel: Model<UserQuestionBankDocument>,
    private configService: ConfigService,
  ) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    this.genAI = new GoogleGenerativeAI(apiKey);
  }

  /**
   * Fix malformed JSON from AI response
   */
  private fixJsonString(jsonString: string): string {
    // Step 1: Remove any leading/trailing whitespace
    jsonString = jsonString.trim();

    // Step 2: Fix unescaped newlines within string values
    // This regex finds strings and replaces actual newlines with \n
    let fixed = '';
    let inString = false;
    let escapeNext = false;

    for (let i = 0; i < jsonString.length; i++) {
      const char = jsonString[i];
      const prevChar = i > 0 ? jsonString[i - 1] : '';

      // Check if we're entering/exiting a string
      if (char === '"' && !escapeNext) {
        inString = !inString;
        fixed += char;
      } else if (char === '\\' && !escapeNext) {
        escapeNext = true;
        fixed += char;
      } else if (inString && (char === '\n' || char === '\r')) {
        // Replace actual newlines with escaped newlines when inside strings
        if (char === '\r' && jsonString[i + 1] === '\n') {
          // Skip \r in \r\n
          continue;
        }
        fixed += '\\n';
        escapeNext = false;
      } else if (inString && char === '\t') {
        // Replace actual tabs with escaped tabs when inside strings
        fixed += '\\t';
        escapeNext = false;
      } else {
        fixed += char;
        escapeNext = false;
      }
    }

    return fixed;
  }

  /**
   * Generate questions using Gemini AI
   */
  private async generateQuestionsWithAI(dto: CreateQuestionBankDto): Promise<BankQuestion[]> {
    const model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

    let prompt = '';

    if (dto.questionType === QuestionType.TECHNICAL) {
      const formatType = dto.questionFormat === QuestionFormat.TEXT ? 'text-based theoretical' :
                         dto.questionFormat === QuestionFormat.PROGRAMMING ? 'programming/coding' :
                         'both theoretical and programming';

      prompt = `Generate ${dto.questionCount} ${formatType} technical interview questions for a ${dto.experienceLevel || 'mid-level'} ${dto.jobRole || 'Software Engineer'}.

CRITICAL: Return ONLY a valid JSON array. No markdown code blocks, no explanations before or after. Just the raw JSON.

For each question, provide:
1. Question text
2. Detailed answer/explanation
${dto.questionFormat !== QuestionFormat.TEXT ? '3. Code snippet (if applicable) with language specified' : ''}
${dto.questionFormat !== QuestionFormat.TEXT ? '4. Code explanation/walkthrough' : ''}

Use this exact JSON structure:
[
  {
    "question": "question text",
    "answer": "detailed answer",
    "explanation": "additional explanation",
    "codeSnippet": "code here or empty string",
    "codeLanguage": "javascript/python/java or empty string"
  }
]

IMPORTANT JSON FORMATTING RULES:
- All text must be on a single line within each field
- Use \\n for line breaks in text (not actual newlines)
- Use \\t for tabs (not actual tabs)
- Escape all quotes with \\"
- Do not include any actual newline characters in the JSON

Make questions progressively challenging and relevant to ${dto.jobRole || 'software engineering'}.`;

    } else if (dto.questionType === QuestionType.BEHAVIORAL) {
      prompt = `Generate ${dto.questionCount} behavioral interview questions for a ${dto.experienceLevel || 'mid-level'} ${dto.jobRole || 'professional'}.

CRITICAL: Return ONLY a valid JSON array. No markdown code blocks, no explanations before or after. Just the raw JSON.

For each question, provide:
1. Question text
2. Answer strategy/framework (e.g., STAR method)
3. Example answer
4. Key points to cover

Use this exact JSON structure:
[
  {
    "question": "question text",
    "answer": "answer strategy and framework",
    "explanation": "example answer with key points",
    "codeSnippet": "",
    "codeLanguage": ""
  }
]

IMPORTANT JSON FORMATTING RULES:
- All text must be on a single line within each field
- Use \\n for line breaks in text (not actual newlines)
- Do not include any actual newline characters in the JSON

Focus on: leadership, teamwork, conflict resolution, problem-solving, communication, and adaptability.`;

    } else if (dto.questionType === QuestionType.CUSTOM_TOPIC) {
      const formatType = dto.questionFormat === QuestionFormat.TEXT ? 'text-based theoretical' :
                         dto.questionFormat === QuestionFormat.PROGRAMMING ? 'programming/coding' :
                         'both theoretical and programming';

      prompt = `Generate ${dto.questionCount} ${formatType} questions about "${dto.customTopic}".

CRITICAL: Return ONLY a valid JSON array. No markdown code blocks, no explanations before or after. Just the raw JSON.

For each question, provide:
1. Question text
2. Detailed answer/explanation
${dto.questionFormat !== QuestionFormat.TEXT ? '3. Code snippet (if applicable) with language specified' : ''}
${dto.questionFormat !== QuestionFormat.TEXT ? '4. Code explanation/walkthrough' : ''}

Use this exact JSON structure:
[
  {
    "question": "question text",
    "answer": "detailed answer",
    "explanation": "additional explanation",
    "codeSnippet": "code here or empty string",
    "codeLanguage": "javascript/python/java or empty string"
  }
]

IMPORTANT JSON FORMATTING RULES:
- All text must be on a single line within each field
- Use \\n for line breaks in text (not actual newlines)
- Use \\t for tabs (not actual tabs)
- Escape all quotes with \\"
- Do not include any actual newline characters in the JSON

Make questions educational and progressively challenging.`;
    }

    try {
      const result = await model.generateContent(prompt);
      const response = await result.response;
      let text = response.text();

      // Remove markdown code blocks if present
      text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

      // Extract JSON from response
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        console.error('AI Response (no JSON found):', text.substring(0, 500));
        throw new Error('Failed to extract JSON array from AI response');
      }

      // Fix the JSON string using our custom fixer
      let jsonString = this.fixJsonString(jsonMatch[0]);

      let questions;
      try {
        questions = JSON.parse(jsonString);
      } catch (parseError) {
        console.error('JSON Parse Error:', parseError.message);
        console.error('Problematic JSON (first 1000 chars):', jsonString.substring(0, 1000));

        // Try one more time with additional cleanup
        try {
          // Remove any remaining control characters
          jsonString = jsonString.replace(/[\x00-\x1F\x7F]/g, '');
          questions = JSON.parse(jsonString);
          console.log('Successfully parsed JSON after additional cleanup');
        } catch (secondError) {
          console.error('Second parse attempt failed:', secondError.message);
          throw new Error(`Failed to parse AI response as JSON: ${parseError.message}`);
        }
      }

      // Transform to BankQuestion format
      return questions.map((q: any, index: number) => ({
        id: `q_${Date.now()}_${index}`,
        question: q.question,
        answer: q.answer,
        explanation: q.explanation || '',
        codeSnippet: q.codeSnippet || '',
        codeLanguage: q.codeLanguage || '',
        type: dto.questionType,
        isLearned: false,
        isImportant: false,
        tags: [],
      }));
    } catch (error) {
      console.error('AI generation error:', error);
      throw new BadRequestException('Failed to generate questions with AI');
    }
  }

  /**
   * Create a new question bank
   */
  async create(userId: string, dto: CreateQuestionBankDto): Promise<UserQuestionBankDocument> {
    // Generate questions using AI
    const questions = await this.generateQuestionsWithAI(dto);

    // Generate title
    let title = '';
    if (dto.questionType === QuestionType.CUSTOM_TOPIC) {
      title = `${dto.customTopic} - ${dto.questionCount} Questions`;
    } else {
      title = `${dto.jobRole || 'General'} - ${dto.questionType} (${dto.experienceLevel || 'Mid'})`;
    }

    const questionBank = new this.questionBankModel({
      userId,
      title,
      jobRole: dto.jobRole,
      experienceLevel: dto.experienceLevel,
      questionType: dto.questionType,
      customTopic: dto.customTopic,
      questionFormat: dto.questionFormat,
      questions,
      totalQuestions: questions.length,
      learnedCount: 0,
      importantCount: 0,
    });

    return questionBank.save();
  }

  /**
   * Get all question banks for a user
   */
  async findAll(userId: string, query: GetQuestionBanksQueryDto) {
    const { questionType, page = 1, limit = 10, search } = query;

    const filter: any = { userId, isDeleted: false };

    if (questionType) {
      filter.questionType = questionType;
    }

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { jobRole: { $regex: search, $options: 'i' } },
        { customTopic: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;

    const [banks, total] = await Promise.all([
      this.questionBankModel
        .find(filter)
        .select('-questions') // Exclude questions array for list view
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.questionBankModel.countDocuments(filter),
    ]);

    return {
      banks,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Get a single question bank with all questions
   */
  async findOne(userId: string, bankId: string): Promise<UserQuestionBankDocument> {
    const bank = await this.questionBankModel
      .findOne({ _id: bankId, userId, isDeleted: false })
      .lean()
      .exec();

    if (!bank) {
      throw new NotFoundException('Question bank not found');
    }

    return bank as any;
  }

  /**
   * Update question bank metadata
   */
  async update(
    userId: string,
    bankId: string,
    dto: UpdateQuestionBankDto,
  ): Promise<UserQuestionBankDocument> {
    const bank = await this.questionBankModel.findOneAndUpdate(
      { _id: bankId, userId, isDeleted: false },
      { $set: dto },
      { new: true },
    );

    if (!bank) {
      throw new NotFoundException('Question bank not found');
    }

    return bank;
  }

  /**
   * Delete question bank (soft delete)
   */
  async delete(userId: string, bankId: string): Promise<void> {
    const result = await this.questionBankModel.updateOne(
      { _id: bankId, userId, isDeleted: false },
      { $set: { isDeleted: true, deletedAt: new Date() } },
    );

    if (result.matchedCount === 0) {
      throw new NotFoundException('Question bank not found');
    }
  }

  /**
   * Update a specific question (mark as learned/important, add note, etc.)
   */
  async updateQuestion(
    userId: string,
    bankId: string,
    dto: UpdateQuestionDto,
  ): Promise<UserQuestionBankDocument> {
    const bank = await this.questionBankModel.findOne({
      _id: bankId,
      userId,
      isDeleted: false,
    });

    if (!bank) {
      throw new NotFoundException('Question bank not found');
    }

    const question = bank.questions.find((q) => q.id === dto.questionId);
    if (!question) {
      throw new NotFoundException('Question not found');
    }

    // Update question properties
    if (dto.isLearned !== undefined) {
      const wasLearned = question.isLearned;
      question.isLearned = dto.isLearned;
      
      // Update learned count
      if (dto.isLearned && !wasLearned) {
        bank.learnedCount += 1;
      } else if (!dto.isLearned && wasLearned) {
        bank.learnedCount -= 1;
      }
    }

    if (dto.isImportant !== undefined) {
      const wasImportant = question.isImportant;
      question.isImportant = dto.isImportant;
      
      // Update important count
      if (dto.isImportant && !wasImportant) {
        bank.importantCount += 1;
      } else if (!dto.isImportant && wasImportant) {
        bank.importantCount -= 1;
      }
    }

    if (dto.note !== undefined) {
      if (dto.note.trim() === '') {
        question.note = undefined;
      } else {
        question.note = {
          content: dto.note,
          createdAt: question.note?.createdAt || new Date(),
          updatedAt: new Date(),
        };
      }
    }

    if (dto.tags) {
      question.tags = dto.tags;
    }

    await bank.save();
    return bank;
  }

  /**
   * Get all notes from all question banks
   */
  async getAllNotes(userId: string): Promise<AllNotesResponseDto[]> {
    const banks = await this.questionBankModel
      .find({ userId, isDeleted: false })
      .lean()
      .exec();

    const notes: AllNotesResponseDto[] = [];

    for (const bank of banks) {
      for (const question of bank.questions) {
        if (question.note && question.note.content) {
          notes.push({
            bankId: bank._id.toString(),
            bankTitle: bank.title,
            questionId: question.id,
            question: question.question,
            note: question.note,
          });
        }
      }
    }

    // Sort by most recent note first
    notes.sort((a, b) => b.note.updatedAt.getTime() - a.note.updatedAt.getTime());

    return notes;
  }
}

