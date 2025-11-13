import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Interview, InterviewDocument } from './schemas/interview.schema';
import { QuestionBank, QuestionBankDocument } from './schemas/question-bank.schema';
import { StartInterviewDto, SubmitAnswerDto } from './dto/interview.dto';
import { UsersService } from '../users/users.service';
import { AiService } from '../shared/services/ai.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class InterviewsService {
  private readonly logger = new Logger(InterviewsService.name);

  constructor(
    @InjectModel(Interview.name) private interviewModel: Model<InterviewDocument>,
    @InjectModel(QuestionBank.name) private questionBankModel: Model<QuestionBankDocument>,
    private usersService: UsersService,
    private aiService: AiService,
  ) {}

  /**
   * Test Gemini AI integration
   */
  async testGeminiIntegration() {
    this.logger.log('🧪 Testing Gemini AI integration...');

    try {
      // Test 1: Generate questions
      this.logger.log('Test 1: Generating interview questions...');
      const questions = await this.aiService.generateInterviewQuestions({
        jobRole: 'Frontend Developer',
        difficulty: 'medium',
        experience: 'mid',
        technicalCount: 3,
        behavioralCount: 2,
      });

      this.logger.log(`✅ Generated ${questions.length} questions`);
      questions.forEach((q, i) => {
        this.logger.log(`  ${i + 1}. [${q.type}] ${q.question.substring(0, 80)}...`);
      });

      // Test 2: Evaluate an answer
      this.logger.log('Test 2: Evaluating a sample answer...');
      const evaluation = await this.aiService.evaluateInterviewAnswer({
        question: 'What is React?',
        answer: 'React is a JavaScript library for building user interfaces, developed by Facebook.',
        expectedAnswer: 'A JavaScript library for building UIs',
        jobRole: 'Frontend Developer',
        difficulty: 'intermediate',
      });

      this.logger.log(`✅ Evaluation score: ${evaluation.score}/100`);
      this.logger.log(`   Feedback: ${evaluation.feedback.substring(0, 100)}...`);

      return {
        success: true,
        message: 'Gemini AI is working correctly!',
        tests: {
          questionGeneration: {
            status: 'passed',
            questionsGenerated: questions.length,
            samples: questions.slice(0, 2).map(q => ({
              type: q.type,
              question: q.question,
            })),
          },
          answerEvaluation: {
            status: 'passed',
            score: evaluation.score,
            feedback: evaluation.feedback,
          },
        },
      };
    } catch (error) {
      this.logger.error(`❌ Gemini test failed: ${error.message}`);
      this.logger.error(error.stack);

      return {
        success: false,
        message: 'Gemini AI test failed',
        error: error.message,
        stack: error.stack,
      };
    }
  }

  async startInterview(
    userId: string,
    startInterviewDto: StartInterviewDto,
  ): Promise<Interview> {
    const user = await this.usersService.findByFirebaseUid(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const sessionId = uuidv4();

    // Generate questions based on job role, difficulty, and experience
    const questions = await this.generateQuestions(
      startInterviewDto.jobRole,
      startInterviewDto.difficulty,
      startInterviewDto.experience,
      startInterviewDto.categories || [],
      startInterviewDto.questionCount || 10,
    );

    const interview = new this.interviewModel({
      userId: new Types.ObjectId(user._id),
      sessionId,
      jobRole: startInterviewDto.jobRole,
      difficulty: startInterviewDto.difficulty,
      experience: startInterviewDto.experience,
      categories: startInterviewDto.categories || [],
      questions,
      status: 'active',
    });

    const savedInterview = await interview.save();
    return savedInterview.toObject();
  }

  async submitAnswer(
    userId: string,
    submitAnswerDto: SubmitAnswerDto,
  ): Promise<Interview> {
    const user = await this.usersService.findByFirebaseUid(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const interview = await this.interviewModel.findOne({
      sessionId: submitAnswerDto.sessionId,
      userId: new Types.ObjectId(user._id),
    });

    if (!interview) {
      throw new NotFoundException('Interview session not found');
    }

    if (interview.status !== 'active') {
      throw new BadRequestException('Interview session is not active');
    }

    // Check if question exists
    const question = interview.questions.find(q => q.id === submitAnswerDto.questionId);
    if (!question) {
      throw new BadRequestException('Question not found');
    }

    // Check if answer already exists
    const existingAnswerIndex = interview.answers.findIndex(
      a => a.questionId === submitAnswerDto.questionId
    );

    const answerData = {
      questionId: submitAnswerDto.questionId,
      answer: submitAnswerDto.answer,
      answeredAt: new Date(),
    };

    // Evaluate answer using AI
    const evaluation = await this.evaluateAnswer(
      question.question,
      submitAnswerDto.answer,
      question.expectedAnswer,
      interview.jobRole,
      interview.difficulty,
    );

    answerData['score'] = evaluation.score;
    answerData['feedback'] = evaluation.feedback;

    if (existingAnswerIndex >= 0) {
      interview.answers[existingAnswerIndex] = answerData;
    } else {
      interview.answers.push(answerData);
    }

    // Check if all questions are answered
    if (interview.answers.length === interview.questions.length) {
      interview.status = 'completed';
      interview.completedAt = new Date();
      interview.duration = Math.round(
        (new Date().getTime() - interview.createdAt.getTime()) / (1000 * 60)
      );

      // Calculate overall score and feedback
      const overallEvaluation = await this.calculateOverallScore(interview);
      interview.overallScore = overallEvaluation.score;
      interview.feedback = overallEvaluation.feedback;
    }

    const savedInterview = await interview.save();
    return savedInterview.toObject();
  }

  async getInterviewSession(userId: string, sessionId: string): Promise<Interview> {
    const user = await this.usersService.findByFirebaseUid(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const interview = await this.interviewModel.findOne({
      sessionId,
      userId: new Types.ObjectId(user._id),
    });

    if (!interview) {
      throw new NotFoundException('Interview session not found');
    }

    return interview.toObject();
  }

  async getUserInterviews(
    userId: string,
    page: number = 1,
    limit: number = 10,
  ): Promise<{ interviews: Interview[], total: number }> {
    const user = await this.usersService.findByFirebaseUid(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const skip = (page - 1) * limit;

    const [interviews, total] = await Promise.all([
      this.interviewModel
        .find({ userId: new Types.ObjectId(user._id) })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.interviewModel.countDocuments({ userId: new Types.ObjectId(user._id) }).exec(),
    ]);

    return { interviews, total };
  }

  async abandonInterview(userId: string, sessionId: string): Promise<Interview> {
    const user = await this.usersService.findByFirebaseUid(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const interview = await this.interviewModel.findOneAndUpdate(
      {
        sessionId,
        userId: new Types.ObjectId(user._id),
        status: 'active',
      },
      { status: 'abandoned' },
      { new: true, lean: true }
    );

    if (!interview) {
      throw new NotFoundException('Active interview session not found');
    }

    return interview;
  }

  async completeInterview(userId: string, sessionId: string): Promise<Interview> {
    const user = await this.usersService.findByFirebaseUid(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const interview = await this.interviewModel.findOne({
      userId: new Types.ObjectId(user._id),
      sessionId,
      status: 'active',
    });

    if (!interview) {
      throw new NotFoundException('Active interview session not found');
    }

    // Calculate overall score and generate feedback
    if (interview.answers && interview.answers.length > 0) {
      const scores = interview.answers
        .filter(answer => answer.score !== undefined)
        .map(answer => answer.score!);

      if (scores.length > 0) {
        interview.overallScore = Math.round(
          scores.reduce((sum, score) => sum + score, 0) / scores.length
        );
      }

      // Generate overall feedback using AI
      try {
        const feedback = await this.aiService.generateOverallFeedback({
          jobRole: interview.jobRole,
          difficulty: interview.difficulty,
          questions: interview.questions.map(q => ({
            question: q.question,
            type: q.category,
          })),
          answers: interview.answers.map(a => ({
            answer: a.answer,
            score: a.score || 0,
            feedback: a.feedback || ''
          }))
        });
        interview.feedback = {
          strengths: feedback.strengths,
          improvements: feedback.improvements,
          recommendations: feedback.recommendations,
        };
      } catch (error) {
        this.logger.warn('Failed to generate overall feedback:', error.message);
      }
    }

    interview.status = 'completed';
    interview.completedAt = new Date();

    // Calculate duration in minutes
    const startTime = interview.createdAt;
    const endTime = new Date();
    interview.duration = Math.round((endTime.getTime() - startTime.getTime()) / (1000 * 60));

    const savedInterview = await interview.save();
    return savedInterview.toObject();
  }

  async getInterviewAnalytics(userId: string): Promise<{
    totalInterviews: number;
    completedInterviews: number;
    averageScore: number;
    totalQuestions: number;
    totalAnswers: number;
    recentPerformance: Array<{
      date: string;
      score: number;
      difficulty: string;
    }>;
  }> {
    const user = await this.usersService.findByFirebaseUid(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const interviews = await this.interviewModel
      .find({ userId: new Types.ObjectId(user._id) })
      .lean()
      .exec();

    const totalInterviews = interviews.length;
    const completedInterviews = interviews.filter(i => i.status === 'completed').length;

    // Calculate average score from completed interviews
    const completedWithScores = interviews.filter(i => i.status === 'completed' && i.overallScore);
    const averageScore = completedWithScores.length > 0
      ? completedWithScores.reduce((sum, i) => sum + (i.overallScore || 0), 0) / completedWithScores.length
      : 0;

    // Count total questions and answers
    const totalQuestions = interviews.reduce((sum, i) => sum + (i.questions?.length || 0), 0);
    const totalAnswers = interviews.reduce((sum, i) => sum + (i.answers?.length || 0), 0);

    // Get recent performance (last 5 completed interviews)
    const recentPerformance = interviews
      .filter(i => i.status === 'completed' && i.overallScore)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5)
      .map(i => ({
        date: i.createdAt.toISOString(),
        score: i.overallScore || 0,
        difficulty: i.difficulty,
      }));

    return {
      totalInterviews,
      completedInterviews,
      averageScore: Math.round(averageScore),
      totalQuestions,
      totalAnswers,
      recentPerformance,
    };
  }

  /**
   * Generate interview questions using AI and question bank
   */
  private async generateQuestions(
    jobRole: string,
    difficulty: string,
    experience: string,
    categories: string[],
    count: number,
  ): Promise<any[]> {
    this.logger.log(`Generating ${count} questions for ${jobRole} (${experience} level, ${difficulty} difficulty)`);

    // Determine question distribution (60-70% technical, 30-40% behavioral)
    const technicalCount = Math.ceil(count * 0.65);
    const behavioralCount = count - technicalCount;

    // First, try to get questions from the question bank
    const existingQuestions = await this.getQuestionsFromBank(
      jobRole,
      difficulty as any,
      technicalCount,
      behavioralCount,
    );

    // If we have enough questions in the bank, use them
    if (existingQuestions.length >= count) {
      this.logger.log(`Using ${count} questions from question bank`);
      this.logger.debug(`Questions from bank: ${existingQuestions.map(q => q.question).join(' | ')}`);

      // Check if questions are duplicates
      const uniqueQuestions = new Set(existingQuestions.map(q => q.question));
      if (uniqueQuestions.size < existingQuestions.length) {
        this.logger.warn(`⚠️ Duplicate questions found in bank! Clearing and regenerating...`);
        // Clear the question bank for this role and regenerate
        await this.questionBankModel.deleteMany({
          jobRole: { $regex: new RegExp(jobRole, 'i') },
          difficulty,
        });
        this.logger.log(`Cleared duplicate questions from bank`);
        // Fall through to generate new questions
      } else {
        return existingQuestions.slice(0, count).map(q => ({
          id: uuidv4(),
          question: q.question,
          category: q.type === 'technical' ? 'Technical' : 'Behavioral',
          difficulty: q.difficulty,
          expectedAnswer: q.expectedAnswer,
        }));
      }
    }

    // Otherwise, generate new questions using AI
    this.logger.log(`Generating new questions using AI (need ${count - existingQuestions.length} more)`);

    try {
      const generatedQuestions = await this.aiService.generateInterviewQuestions({
        jobRole,
        difficulty: difficulty as any,
        experience: experience as any,
        technicalCount,
        behavioralCount,
      });

      // Save generated questions to the bank for future use
      await this.saveQuestionsToBank(jobRole, difficulty as any, generatedQuestions);

      // Format and return questions
      return generatedQuestions.map(q => ({
        id: uuidv4(),
        question: q.question,
        category: q.type === 'technical' ? 'Technical' : 'Behavioral',
        difficulty: q.difficulty,
        expectedAnswer: q.expectedAnswer,
        hint: q.hint,
      }));
    } catch (error) {
      this.logger.error(`Failed to generate questions: ${error.message}`);

      // Fallback: use existing questions or create basic ones
      if (existingQuestions.length > 0) {
        return existingQuestions.map(q => ({
          id: uuidv4(),
          question: q.question,
          category: q.type === 'technical' ? 'Technical' : 'Behavioral',
          difficulty: q.difficulty,
          expectedAnswer: q.expectedAnswer,
        }));
      }

      // Last resort: return basic questions
      return this.getFallbackQuestions(jobRole, difficulty, count);
    }
  }

  /**
   * Get questions from the question bank
   */
  private async getQuestionsFromBank(
    jobRole: string,
    difficulty: 'beginner' | 'intermediate' | 'advanced',
    technicalCount: number,
    behavioralCount: number,
  ) {
    const technical = await this.questionBankModel
      .find({
        jobRole: { $regex: new RegExp(jobRole, 'i') },
        difficulty,
        type: 'technical',
        isActive: true,
      })
      .limit(technicalCount)
      .exec();

    const behavioral = await this.questionBankModel
      .find({
        difficulty,
        type: 'behavioral',
        isActive: true,
      })
      .limit(behavioralCount)
      .exec();

    // Update usage count
    const allQuestions = [...technical, ...behavioral];
    await Promise.all(
      allQuestions.map(q =>
        this.questionBankModel.updateOne(
          { _id: q._id },
          { $inc: { usageCount: 1 } },
        ),
      ),
    );

    return allQuestions;
  }

  /**
   * Save generated questions to the question bank
   */
  private async saveQuestionsToBank(
    jobRole: string,
    difficulty: 'beginner' | 'intermediate' | 'advanced',
    questions: Array<{
      question: string;
      type: 'technical' | 'behavioral';
      expectedAnswer?: string;
      keywords: string[];
    }>,
  ) {
    try {
      const questionDocs = questions.map(q => ({
        jobRole,
        difficulty,
        type: q.type,
        question: q.question,
        expectedAnswer: q.expectedAnswer,
        keywords: q.keywords,
        categories: [],
        usageCount: 1,
        isActive: true,
      }));

      await this.questionBankModel.insertMany(questionDocs, { ordered: false });
      this.logger.log(`Saved ${questions.length} questions to bank`);
    } catch (error) {
      // Ignore duplicate key errors
      if (error.code !== 11000) {
        this.logger.error(`Failed to save questions to bank: ${error.message}`);
      }
    }
  }

  /**
   * Fallback questions when AI generation fails
   */
  private getFallbackQuestions(jobRole: string, difficulty: string, count: number) {
    const technicalQuestions = [
      `Tell me about your experience with ${jobRole} development.`,
      `What technologies and tools do you use for ${jobRole} work?`,
      `Describe a challenging technical problem you solved as a ${jobRole}.`,
      `How do you stay updated with the latest trends in ${jobRole}?`,
      `What is your approach to code quality and testing in ${jobRole} projects?`,
      `Explain a complex technical concept related to ${jobRole} in simple terms.`,
      `How do you handle performance optimization in ${jobRole} applications?`,
      `What are the best practices you follow for ${jobRole} development?`,
      `Describe your experience with version control and collaboration tools.`,
      `How do you approach debugging and troubleshooting in ${jobRole} projects?`,
    ];

    const behavioralQuestions = [
      'What are your greatest strengths?',
      'How do you handle tight deadlines and pressure?',
      'Tell me about a time you worked in a team to achieve a goal.',
      'Describe a situation where you had to learn something new quickly.',
      'How do you handle constructive criticism?',
      'Tell me about a time you failed and what you learned from it.',
      'How do you prioritize tasks when working on multiple projects?',
      'Describe a conflict you had with a team member and how you resolved it.',
      'What motivates you in your work?',
      'Where do you see yourself in 5 years?',
    ];

    const questions = [];
    const technicalCount = Math.ceil(count * 0.65);
    const behavioralCount = count - technicalCount;

    // Add technical questions
    for (let i = 0; i < technicalCount; i++) {
      questions.push({
        id: uuidv4(),
        question: technicalQuestions[i % technicalQuestions.length],
        category: 'Technical',
        difficulty,
        expectedAnswer: 'Discuss relevant technical skills and projects',
      });
    }

    // Add behavioral questions
    for (let i = 0; i < behavioralCount; i++) {
      questions.push({
        id: uuidv4(),
        question: behavioralQuestions[i % behavioralQuestions.length],
        category: 'Behavioral',
        difficulty,
        expectedAnswer: 'Use STAR method to describe situation, task, action, result',
      });
    }

    return questions;
  }

  /**
   * Evaluate an answer using AI
   */
  private async evaluateAnswer(
    question: string,
    answer: string,
    expectedAnswer?: string,
    jobRole?: string,
    difficulty?: string,
  ): Promise<{ score: number; feedback: string }> {
    try {
      this.logger.log('Evaluating answer using AI');

      const evaluation = await this.aiService.evaluateInterviewAnswer({
        question,
        answer,
        expectedAnswer,
        jobRole: jobRole || 'General',
        difficulty: difficulty || 'intermediate',
      });

      return {
        score: evaluation.score,
        feedback: evaluation.feedback,
      };
    } catch (error) {
      this.logger.error(`Failed to evaluate answer: ${error.message}`);

      // Fallback evaluation
      const score = Math.floor(Math.random() * 40) + 60;
      return {
        score,
        feedback: 'Good answer! Consider providing more specific examples and technical details.',
      };
    }
  }

  /**
   * Calculate overall score and generate feedback using AI
   */
  private async calculateOverallScore(interview: Interview): Promise<{
    score: number;
    feedback: {
      strengths: string[];
      improvements: string[];
      recommendations: string[];
    };
  }> {
    try {
      this.logger.log('Generating overall feedback using AI');

      const result = await this.aiService.generateOverallFeedback({
        jobRole: interview.jobRole,
        difficulty: interview.difficulty,
        questions: interview.questions.map(q => ({
          question: q.question,
          type: q.category,
        })),
        answers: interview.answers.map(a => ({
          answer: a.answer,
          score: a.score || 0,
          feedback: a.feedback || '',
        })),
      });

      return {
        score: result.overallScore,
        feedback: {
          strengths: result.strengths,
          improvements: result.improvements,
          recommendations: result.recommendations,
        },
      };
    } catch (error) {
      this.logger.error(`Failed to generate overall feedback: ${error.message}`);

      // Fallback calculation
      const scores = interview.answers.map(a => a.score || 0);
      const averageScore = scores.length > 0
        ? scores.reduce((sum, score) => sum + score, 0) / scores.length
        : 0;

      return {
        score: Math.round(averageScore),
        feedback: {
          strengths: [
            'Demonstrated good communication skills',
            'Showed relevant knowledge',
            'Provided thoughtful responses',
          ],
          improvements: [
            'Provide more specific examples',
            'Elaborate on technical implementations',
            'Discuss measurable outcomes',
          ],
          recommendations: [
            'Practice explaining technical concepts clearly',
            'Prepare STAR method examples for behavioral questions',
            'Research company-specific technologies and practices',
          ],
        },
      };
    }
  }
}
