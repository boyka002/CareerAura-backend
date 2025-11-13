import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { QuestionBankService } from '../services/question-bank.service';
import { FirebaseAuthGuard } from '../../shared/guards/firebase-auth.guard';
import { User, type AuthenticatedUser } from '../../shared/decorators/user.decorator';
import { ApiResponseDto } from '../../shared/dto/common.dto';
import {
  CreateQuestionBankDto,
  UpdateQuestionBankDto,
  UpdateQuestionDto,
  GetQuestionBanksQueryDto,
} from '../dto/question-bank.dto';

@Controller('interviews/question-banks')
@UseGuards(FirebaseAuthGuard)
export class QuestionBankController {
  constructor(private readonly questionBankService: QuestionBankService) {}

  /**
   * Generate and create a new question bank
   */
  @Post()
  async create(
    @User() user: AuthenticatedUser,
    @Body() createDto: CreateQuestionBankDto,
  ): Promise<ApiResponseDto<any>> {
    const bank = await this.questionBankService.create(user.uid, createDto);

    return {
      success: true,
      message: 'Question bank created successfully',
      data: this.toPlainObject(bank),
    };
  }

  /**
   * Get all question banks for the user
   */
  @Get()
  async findAll(
    @User() user: AuthenticatedUser,
    @Query() query: GetQuestionBanksQueryDto,
  ): Promise<ApiResponseDto<any>> {
    const result = await this.questionBankService.findAll(user.uid, query);

    return {
      success: true,
      message: 'Question banks retrieved successfully',
      data: result.banks.map((bank) => this.toPlainObject(bank)),
      meta: {
        total: result.total,
        page: result.page,
        totalPages: result.totalPages,
      },
    };
  }

  /**
   * Get a specific question bank with all questions
   */
  @Get(':id')
  async findOne(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponseDto<any>> {
    const bank = await this.questionBankService.findOne(user.uid, id);

    return {
      success: true,
      message: 'Question bank retrieved successfully',
      data: this.toPlainObject(bank),
    };
  }

  /**
   * Update question bank metadata (e.g., rename)
   */
  @Put(':id')
  async update(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() updateDto: UpdateQuestionBankDto,
  ): Promise<ApiResponseDto<any>> {
    const bank = await this.questionBankService.update(user.uid, id, updateDto);

    return {
      success: true,
      message: 'Question bank updated successfully',
      data: this.toPlainObject(bank),
    };
  }

  /**
   * Delete question bank
   */
  @Delete(':id')
  async delete(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponseDto<void>> {
    await this.questionBankService.delete(user.uid, id);

    return {
      success: true,
      message: 'Question bank deleted successfully',
    };
  }

  /**
   * Update a specific question (mark as learned/important, add note)
   */
  @Put(':id/questions')
  async updateQuestion(
    @User() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() updateDto: UpdateQuestionDto,
  ): Promise<ApiResponseDto<any>> {
    const bank = await this.questionBankService.updateQuestion(
      user.uid,
      id,
      updateDto,
    );

    return {
      success: true,
      message: 'Question updated successfully',
      data: this.toPlainObject(bank),
    };
  }

  /**
   * Get all notes from all question banks
   */
  @Get('notes/all')
  async getAllNotes(
    @User() user: AuthenticatedUser,
  ): Promise<ApiResponseDto<any>> {
    const notes = await this.questionBankService.getAllNotes(user.uid);

    return {
      success: true,
      message: 'Notes retrieved successfully',
      data: notes,
    };
  }

  /**
   * Helper to convert Mongoose document to plain object
   */
  private toPlainObject(doc: any): any {
    if (!doc) return doc;
    
    if (doc.toObject) {
      const plain = doc.toObject();
      return {
        ...plain,
        _id: doc._id.toString(),
      };
    }
    
    return {
      ...doc,
      _id: doc._id?.toString() || doc._id,
    };
  }
}

