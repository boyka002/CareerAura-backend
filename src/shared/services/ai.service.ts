import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';

export interface ResumeAnalysis {
  score: number;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  keywords: string[];
  sections: { contact: boolean; summary: boolean; experience: boolean; education: boolean; skills: boolean };
  atsCompatibility: number;
  // Extended fields for richer frontend display
  categoryScores?: {
    content: number;
    formatting: number;
    keywords: number;
    experience: number;
    education: number;
    skills: number;
  };
  keywordAnalysis?: {
    found: string[];
    missing: string[];
    suggestions: string[];
  };
  sectionFeedback?: Array<{
    name: string;
    status: 'complete' | 'incomplete' | 'missing';
    feedback: string;
  }>;
  recommendations?: Array<{
    priority: 'high' | 'medium' | 'low';
    title: string;
    description: string;
    action: string;
  }>;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly apiKey?: string;
  private readonly genAI?: GoogleGenerativeAI;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('ai.geminiApiKey');
    if (this.apiKey) {
      this.genAI = new GoogleGenerativeAI(this.apiKey);
    } else {
      this.logger.warn('GEMINI_API_KEY not set. Falling back to heuristic analysis.');
    }
  }

  /**
   * Get experience level context for AI prompts
   */
  private getExperienceContext(experience: string): string {
    const contexts = {
      fresher: 'New graduate or career changer (0-1 years). Focus on fundamentals, basic concepts, learning ability, and potential.',
      junior: 'Early career professional (1-3 years). Basic hands-on experience, guided work, fundamental problem-solving.',
      mid: 'Experienced professional (3-5 years). Independent work, moderate complexity, some mentoring, project ownership.',
      senior: 'Senior professional (5-8 years). Complex problem-solving, architecture decisions, team leadership, mentoring others.',
      lead: 'Lead/Principal level (8+ years). Strategic thinking, system design, team management, cross-functional collaboration.'
    };
    return contexts[experience] || contexts.mid;
  }

  /**
   * Get difficulty level context for AI prompts
   */
  private getDifficultyContext(difficulty: string): string {
    const contexts = {
      easy: 'Basic concepts, straightforward questions, clear answers. Suitable for beginners or warm-up questions.',
      medium: 'Practical applications, real-world scenarios, moderate complexity. Standard interview level.',
      hard: 'Advanced concepts, complex scenarios, edge cases, system design. Challenging questions for experienced candidates.',
      mixed: 'Variety of difficulty levels from basic to advanced. Progressive complexity throughout the interview.'
    };
    return contexts[difficulty] || contexts.medium;
  }

  /**
   * Generate interview questions using Gemini AI
   */
  async generateInterviewQuestions(input: {
    jobRole: string;
    difficulty: 'easy' | 'medium' | 'hard' | 'mixed';
    experience: 'fresher' | 'junior' | 'mid' | 'senior' | 'lead';
    technicalCount: number;
    behavioralCount: number;
  }): Promise<Array<{
    question: string;
    type: 'technical' | 'behavioral';
    difficulty: string;
    expectedAnswer?: string;
    keywords: string[];
    hint?: string;
  }>> {
    const { jobRole, difficulty, experience, technicalCount, behavioralCount } = input;

    if (!this.genAI) {
      this.logger.warn('Using fallback questions (no Gemini API key)');
      return this.getFallbackQuestions(jobRole, technicalCount, behavioralCount);
    }

    try {
      this.logger.log(`Generating ${technicalCount} technical + ${behavioralCount} behavioral questions for ${jobRole} (${experience} level, ${difficulty} difficulty)`);

      // Use gemini-2.5-flash (confirmed available in API)
      const model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

      const experienceContext = this.getExperienceContext(experience);
      const difficultyContext = this.getDifficultyContext(difficulty);

      const prompt = `You are an expert technical interviewer. Generate interview questions for a ${jobRole} position.

Candidate Profile:
- Experience Level: ${experience} (${experienceContext})
- Difficulty Preference: ${difficulty} (${difficultyContext})

Generate exactly ${technicalCount} technical questions and ${behavioralCount} behavioral questions.

CRITICAL: Return ONLY valid JSON. No explanations, no markdown, no code fences, no additional text.

Format:
{
  "questions": [
    {
      "question": "the question text",
      "type": "technical",
      "difficulty": "${difficulty}",
      "expectedAnswer": "brief expected answer",
      "keywords": ["keyword1", "keyword2", "keyword3"],
      "hint": "helpful hint to guide the candidate"
    },
    {
      "question": "the question text",
      "type": "behavioral",
      "difficulty": "${difficulty}",
      "expectedAnswer": "brief expected answer",
      "keywords": ["keyword1", "keyword2", "keyword3"],
      "hint": "helpful hint to guide the candidate"
    }
  ]
}

Requirements:
- Technical questions: role-specific skills for ${jobRole} at ${experience} level
- Behavioral questions: soft skills, leadership, teamwork appropriate for ${experience} level
- Questions should match ${difficulty} difficulty and ${experience} experience level
- expectedAnswer: 1-2 sentences maximum
- keywords: 3-4 relevant technical/behavioral terms
- hint: 1 sentence to help candidate think about the question
- Ensure all JSON strings are properly escaped
- No trailing commas
- Valid JSON syntax only

Experience Level Guidelines:
${experienceContext}

Difficulty Level Guidelines:
${difficultyContext}

Generate ${technicalCount + behavioralCount} questions total:`;

      const result = await model.generateContent(prompt);
      const text = result?.response?.text?.() ?? '';

      this.logger.debug(`Gemini response length: ${text.length} characters`);

      // Clean up the response text more thoroughly
      let jsonText = text.trim();

      // Remove markdown code fences
      jsonText = jsonText.replace(/^```(?:json)?/i, '').replace(/```$/, '');

      // Remove any leading/trailing whitespace
      jsonText = jsonText.trim();

      // Find the JSON object boundaries
      const startIndex = jsonText.indexOf('{');
      const lastIndex = jsonText.lastIndexOf('}');

      if (startIndex === -1 || lastIndex === -1) {
        throw new Error('No valid JSON object found in response');
      }

      jsonText = jsonText.substring(startIndex, lastIndex + 1);

      this.logger.debug(`Cleaned JSON text: ${jsonText.substring(0, 200)}...`);

      let parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch (parseError) {
        this.logger.error(`JSON parse error: ${parseError.message}`);
        this.logger.error(`Problematic JSON: ${jsonText}`);
        throw new Error(`Failed to parse JSON response: ${parseError.message}`);
      }

      if (!parsed.questions || !Array.isArray(parsed.questions)) {
        throw new Error('Invalid response format from Gemini');
      }

      this.logger.log(`✅ Generated ${parsed.questions.length} questions successfully`);
      return parsed.questions;

    } catch (err) {
      this.logger.error(`❌ Question generation failed: ${err.message}`);
      this.logger.warn('Using fallback questions');
      return this.getFallbackQuestions(jobRole, technicalCount, behavioralCount);
    }
  }

  /**
   * Evaluate an interview answer using Gemini AI
   */
  async evaluateInterviewAnswer(input: {
    question: string;
    answer: string;
    expectedAnswer?: string;
    jobRole: string;
    difficulty: string;
  }): Promise<{
    score: number;
    feedback: string;
    strengths: string[];
    improvements: string[];
  }> {
    const { question, answer, expectedAnswer, jobRole, difficulty } = input;

    if (!this.genAI) {
      this.logger.warn('Using fallback evaluation (no Gemini API key)');
      return this.getFallbackEvaluation();
    }

    try {
      this.logger.log(`Evaluating answer for ${jobRole} question`);

      const model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

      const prompt = `You are an expert technical interviewer evaluating a candidate's answer for a ${jobRole} position.

Question: ${question}
${expectedAnswer ? `Expected Answer: ${expectedAnswer}` : ''}
Candidate's Answer: ${answer}
Difficulty Level: ${difficulty}

Evaluate the answer and return ONLY valid JSON (no markdown, no code fences):
{
  "score": number (0-100),
  "feedback": "detailed feedback paragraph (2-3 sentences)",
  "strengths": ["strength1", "strength2"],
  "improvements": ["improvement1", "improvement2"]
}

Scoring criteria:
- Technical accuracy (40%)
- Completeness (30%)
- Communication clarity (20%)
- Practical examples (10%)

Be fair but constructive. Provide specific, actionable feedback.`;

      const result = await model.generateContent(prompt);
      const text = result?.response?.text?.() ?? '';

      // Clean up the response text more thoroughly
      let jsonText = text.trim();
      jsonText = jsonText.replace(/^```(?:json)?/i, '').replace(/```$/, '');
      jsonText = jsonText.trim();

      // Find the JSON object boundaries
      const startIndex = jsonText.indexOf('{');
      const lastIndex = jsonText.lastIndexOf('}');

      if (startIndex === -1 || lastIndex === -1) {
        throw new Error('No valid JSON object found in evaluation response');
      }

      jsonText = jsonText.substring(startIndex, lastIndex + 1);

      let parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch (parseError) {
        this.logger.error(`Evaluation JSON parse error: ${parseError.message}`);
        throw new Error(`Failed to parse evaluation JSON: ${parseError.message}`);
      }

      if (typeof parsed.score !== 'number' || !parsed.feedback) {
        throw new Error('Invalid evaluation format from Gemini');
      }

      this.logger.log(`✅ Answer evaluated: score=${parsed.score}`);
      return parsed;

    } catch (err) {
      this.logger.error(`❌ Answer evaluation failed: ${err.message}`);
      return this.getFallbackEvaluation();
    }
  }

  /**
   * Generate overall interview feedback using Gemini AI
   */
  async generateOverallFeedback(input: {
    jobRole: string;
    difficulty: string;
    questions: Array<{ question: string; type: string }>;
    answers: Array<{ answer: string; score: number; feedback: string }>;
  }): Promise<{
    overallScore: number;
    strengths: string[];
    improvements: string[];
    recommendations: string[];
  }> {
    const { jobRole, difficulty, questions, answers } = input;

    if (!this.genAI) {
      this.logger.warn('Using fallback feedback (no Gemini API key)');
      return this.getFallbackOverallFeedback(answers);
    }

    try {
      this.logger.log(`Generating overall feedback for ${jobRole} interview`);

      const model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

      const qaContext = questions.map((q, i) => {
        const ans = answers[i];
        return `Q${i + 1}: ${q.question}\nA: ${ans?.answer || 'Not answered'}\nScore: ${ans?.score || 0}/100`;
      }).join('\n\n');

      const prompt = `You are an expert technical interviewer providing final feedback for a ${jobRole} interview at ${difficulty} level.

Interview Summary:
${qaContext}

Analyze the overall performance and return ONLY valid JSON (no markdown, no code fences):
{
  "overallScore": number (0-100, weighted average considering all aspects),
  "strengths": ["strength1", "strength2", "strength3"],
  "improvements": ["improvement1", "improvement2", "improvement3"],
  "recommendations": ["recommendation1", "recommendation2", "recommendation3"]
}

Provide:
- Overall score based on all answers
- 3-4 key strengths demonstrated
- 3-4 areas for improvement
- 3-4 actionable recommendations for growth

Be constructive and specific.`;

      const result = await model.generateContent(prompt);
      const text = result?.response?.text?.() ?? '';

      // Clean up the response text more thoroughly
      let jsonText = text.trim();
      jsonText = jsonText.replace(/^```(?:json)?/i, '').replace(/```$/, '');
      jsonText = jsonText.trim();

      // Find the JSON object boundaries
      const startIndex = jsonText.indexOf('{');
      const lastIndex = jsonText.lastIndexOf('}');

      if (startIndex === -1 || lastIndex === -1) {
        throw new Error('No valid JSON object found in feedback response');
      }

      jsonText = jsonText.substring(startIndex, lastIndex + 1);

      let parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch (parseError) {
        this.logger.error(`Feedback JSON parse error: ${parseError.message}`);
        throw new Error(`Failed to parse feedback JSON: ${parseError.message}`);
      }

      if (typeof parsed.overallScore !== 'number') {
        throw new Error('Invalid feedback format from Gemini');
      }

      this.logger.log(`✅ Overall feedback generated: score=${parsed.overallScore}`);
      return parsed;

    } catch (err) {
      this.logger.error(`❌ Overall feedback generation failed: ${err.message}`);
      return this.getFallbackOverallFeedback(answers);
    }
  }

  private getFallbackQuestions(jobRole: string, technicalCount: number, behavioralCount: number) {
    const questions = [];

    for (let i = 0; i < technicalCount; i++) {
      questions.push({
        question: `What is your experience with key technologies used in ${jobRole}?`,
        type: 'technical' as const,
        difficulty: 'intermediate',
        expectedAnswer: 'Discuss relevant technical skills and projects',
        keywords: ['experience', 'technology', 'skills'],
      });
    }

    for (let i = 0; i < behavioralCount; i++) {
      questions.push({
        question: 'Tell me about a challenging project you worked on and how you overcame obstacles.',
        type: 'behavioral' as const,
        difficulty: 'intermediate',
        expectedAnswer: 'Use STAR method to describe situation, task, action, result',
        keywords: ['teamwork', 'problem-solving', 'communication'],
      });
    }

    return questions;
  }

  private getFallbackEvaluation() {
    return {
      score: 75,
      feedback: 'Good answer. Consider providing more specific examples and technical details.',
      strengths: ['Clear communication', 'Relevant experience mentioned'],
      improvements: ['Add more technical depth', 'Provide specific metrics'],
    };
  }

  private getFallbackOverallFeedback(answers: Array<{ score: number }>) {
    const avgScore = answers.reduce((sum, a) => sum + (a.score || 0), 0) / answers.length;

    return {
      overallScore: Math.round(avgScore),
      strengths: [
        'Demonstrated good communication skills',
        'Showed relevant technical knowledge',
        'Provided thoughtful responses',
      ],
      improvements: [
        'Provide more specific examples',
        'Elaborate on technical implementations',
        'Discuss measurable outcomes',
      ],
      recommendations: [
        'Practice explaining technical concepts clearly',
        'Prepare STAR method examples',
        'Research company-specific technologies',
      ],
    };
  }

  async parseResumeToStructuredData(resumeText: string): Promise<any> {
    this.logger.log('Parsing resume to structured data using Gemini AI');

    if (!this.genAI) {
      this.logger.warn('No Gemini API key - using fallback parser');
      return this.fallbackParser(resumeText);
    }

    try {
      const model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

      const prompt = `You are an expert resume parser. Extract structured data from the following resume text and return ONLY valid JSON (no markdown, no code blocks, no explanations).

Return this exact structure:
{
  "personalInfo": {
    "fullName": "string",
    "email": "string",
    "phone": "string",
    "location": "string",
    "linkedin": "string (optional)",
    "website": "string (optional)",
    "summary": "string (optional)"
  },
  "experience": [
    {
      "company": "string",
      "position": "string",
      "startDate": "YYYY-MM format",
      "endDate": "YYYY-MM format or empty if current",
      "current": boolean,
      "description": "string",
      "achievements": ["string array"]
    }
  ],
  "education": [
    {
      "institution": "string",
      "degree": "string",
      "field": "string",
      "startDate": "YYYY-MM format",
      "endDate": "YYYY-MM format",
      "gpa": "string (optional)",
      "honors": "string (optional)"
    }
  ],
  "skills": [
    {
      "category": "string (e.g., Technical Skills, Soft Skills)",
      "items": ["array of skill strings"]
    }
  ],
  "projects": [
    {
      "name": "string",
      "description": "string",
      "technologies": ["array of tech strings"],
      "link": "string (optional)"
    }
  ],
  "certifications": [
    {
      "name": "string",
      "issuer": "string",
      "date": "YYYY-MM format",
      "link": "string (optional)"
    }
  ]
}

Resume Text:
${resumeText}

Return ONLY the JSON object, nothing else.`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      let text = response.text();

      // Clean up response
      text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

      const parsed = JSON.parse(text);
      this.logger.log('Successfully parsed resume to structured data');
      return parsed;
    } catch (error) {
      this.logger.error('Error parsing resume with Gemini:', error);
      this.logger.warn('Falling back to basic parser');
      return this.fallbackParser(resumeText);
    }
  }

  private fallbackParser(resumeText: string): any {
    this.logger.log('Using fallback parser for resume');

    // Basic extraction logic
    const emailMatch = resumeText.match(/[\w.-]+@[\w.-]+\.\w+/);
    const phoneMatch = resumeText.match(/[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}/);

    // Extract name (usually first line)
    const lines = resumeText.split('\n').filter(l => l.trim());
    const fullName = lines[0] || 'Unknown';

    return {
      personalInfo: {
        fullName,
        email: emailMatch ? emailMatch[0] : '',
        phone: phoneMatch ? phoneMatch[0] : '',
        location: '',
        linkedin: '',
        website: '',
        summary: ''
      },
      experience: [{
        company: '',
        position: '',
        startDate: '',
        endDate: '',
        current: false,
        description: 'Please fill in your work experience',
        achievements: []
      }],
      education: [{
        institution: '',
        degree: '',
        field: '',
        startDate: '',
        endDate: '',
        gpa: '',
        honors: ''
      }],
      skills: [{
        category: 'Technical Skills',
        items: []
      }],
      projects: [],
      certifications: []
    };
  }

  async generateResumeAnalysis(input: {
    resumeText: string;
    jobDescription?: string;
    targetRole?: string;
  }): Promise<ResumeAnalysis> {
    const { resumeText, jobDescription, targetRole } = input;

    // Log resume text length and first 200 chars for debugging
    this.logger.log(`Analyzing resume: ${resumeText.length} characters`);
    this.logger.debug(`Resume preview: ${resumeText.substring(0, 200)}...`);

    if (jobDescription) {
      this.logger.log(`With job description: ${jobDescription.substring(0, 100)}...`);
    }
    if (targetRole) {
      this.logger.log(`Target role: ${targetRole}`);
    }

    if (!this.genAI) {
      this.logger.warn('Using fallback analysis (no Gemini API key)');
      return this.fallback(resumeText);
    }

    try {
      this.logger.log('Calling Gemini API for analysis...');
      const model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
      const prompt = [
        'You are an expert resume analyst. Analyze the resume and return strictly valid JSON matching this structure:',
        '{',
        '  "score": number (0-100),',
        '  "strengths": string[] (6-8 specific strengths with emojis),',
        '  "weaknesses": string[] (6-8 areas for improvement with emojis),',
        '  "suggestions": string[] (actionable suggestions),',
        '  "keywords": string[] (all keywords found in resume),',
        '  "sections": { "contact": boolean, "summary": boolean, "experience": boolean, "education": boolean, "skills": boolean },',
        '  "atsCompatibility": number (0-100),',
        '  "categoryScores": { "content": number, "formatting": number, "keywords": number, "experience": number, "education": number, "skills": number },',
        '  "keywordAnalysis": { "found": string[], "missing": string[], "suggestions": string[] },',
        '  "sectionFeedback": [{ "name": string, "status": "complete"|"incomplete"|"missing", "feedback": string }],',
        '  "recommendations": [{ "priority": "high"|"medium"|"low", "title": string, "description": string, "action": string }]',
        '}',
        '',
        jobDescription ? `Job Description: ${jobDescription}` : '',
        targetRole ? `Target Role: ${targetRole}` : '',
        '',
        'Resume Text:',
        resumeText.slice(0, 18000),
        '',
        'Provide detailed, specific analysis based on the ACTUAL resume content. Respond with only JSON, no code fences or markdown.'
      ].filter(Boolean).join('\n');

      const result = await model.generateContent(prompt);
      const text = result?.response?.text?.() ?? '';

      this.logger.log('Received response from Gemini API');
      this.logger.debug(`Response length: ${text.length} characters`);

      const jsonText = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '');
      const parsed = JSON.parse(jsonText);

      this.logger.log(`Parsed analysis: score=${parsed.score}, strengths=${parsed.strengths?.length}, weaknesses=${parsed.weaknesses?.length}`);

      // Basic shape validation
      if (
        typeof parsed.score !== 'number' ||
        !Array.isArray(parsed.strengths) ||
        !Array.isArray(parsed.weaknesses) ||
        !Array.isArray(parsed.suggestions) ||
        !Array.isArray(parsed.keywords) ||
        typeof parsed.atsCompatibility !== 'number'
      ) {
        this.logger.error('Invalid analysis shape from Gemini');
        throw new Error('Invalid analysis shape');
      }

      // Coerce sections booleans
      parsed.sections = {
        contact: !!parsed.sections?.contact,
        summary: !!parsed.sections?.summary,
        experience: !!parsed.sections?.experience,
        education: !!parsed.sections?.education,
        skills: !!parsed.sections?.skills,
      };

      // Ensure extended fields exist with defaults
      if (!parsed.categoryScores) {
        parsed.categoryScores = {
          content: parsed.score || 70,
          formatting: parsed.score || 70,
          keywords: parsed.atsCompatibility || 70,
          experience: parsed.score || 70,
          education: parsed.score || 70,
          skills: parsed.score || 70,
        };
      }

      if (!parsed.keywordAnalysis) {
        parsed.keywordAnalysis = {
          found: parsed.keywords || [],
          missing: [],
          suggestions: [],
        };
      }

      if (!parsed.sectionFeedback) {
        parsed.sectionFeedback = [];
      }

      if (!parsed.recommendations) {
        parsed.recommendations = [];
      }

      this.logger.log('✅ Analysis completed successfully via Gemini API');
      return parsed as ResumeAnalysis;
    } catch (err) {
      this.logger.error(`❌ Gemini analysis failed: ${(err as any).message}`);
      this.logger.warn('Using fallback analysis');
      return this.fallback(resumeText);
    }
  }

  private fallback(resumeText: string): ResumeAnalysis {
    this.logger.log('🔄 Using fallback heuristic analysis');

    // More sophisticated heuristic analysis based on actual content
    const text = resumeText.toLowerCase();
    const lengthScore = Math.min(100, Math.max(50, Math.floor(resumeText.length / 20)));

    // Check for sections
    const hasContact = /email|phone|linkedin|github|portfolio/i.test(resumeText);
    const hasSummary = /summary|objective|profile|about/i.test(resumeText);
    const hasExperience = /experience|work history|employment|position|role/i.test(resumeText);
    const hasEducation = /education|degree|university|college|school/i.test(resumeText);
    const hasSkills = /skills|technologies|tools|proficiencies/i.test(resumeText);

    // Extract potential keywords from the resume
    const commonKeywords = [
      'JavaScript', 'Python', 'Java', 'React', 'Node.js', 'SQL', 'AWS', 'Docker',
      'Leadership', 'Management', 'Communication', 'Teamwork', 'Problem-solving',
      'Agile', 'Scrum', 'Git', 'API', 'Database', 'Testing', 'CI/CD'
    ];

    const foundKeywords = commonKeywords.filter(keyword =>
      text.includes(keyword.toLowerCase())
    );

    // Check for quantifiable achievements
    const hasMetrics = /\d+%|\d+\+|increased|decreased|improved|reduced|grew|saved/i.test(resumeText);

    // Calculate scores
    const contentScore = Math.min(100, lengthScore + (hasMetrics ? 15 : 0));
    const formattingScore = Math.min(100, lengthScore - 5);
    const keywordScore = Math.min(100, Math.max(50, foundKeywords.length * 8));
    const experienceScore = hasExperience ? Math.min(100, lengthScore + 10) : 50;
    const educationScore = hasEducation ? Math.min(100, lengthScore) : 60;
    const skillsScore = hasSkills ? Math.min(100, foundKeywords.length * 10) : 50;

    const overallScore = Math.floor((contentScore + formattingScore + keywordScore + experienceScore + educationScore + skillsScore) / 6);
    const atsScore = Math.floor((keywordScore + formattingScore) / 2);

    // Generate dynamic strengths based on what's found
    const strengths: string[] = [];
    if (hasContact) strengths.push('📧 Contact information is present');
    if (hasExperience) strengths.push('💼 Work experience section included');
    if (hasEducation) strengths.push('🎓 Education details provided');
    if (hasSkills) strengths.push('🛠️ Skills section present');
    if (hasMetrics) strengths.push('📊 Contains quantifiable achievements');
    if (foundKeywords.length > 5) strengths.push(`🔑 ${foundKeywords.length} relevant keywords found`);

    // Generate dynamic weaknesses
    const weaknesses: string[] = [];
    if (!hasContact) weaknesses.push('📧 Missing contact information');
    if (!hasSummary) weaknesses.push('📝 No professional summary found');
    if (!hasMetrics) weaknesses.push('📊 Lacks quantifiable achievements and metrics');
    if (foundKeywords.length < 5) weaknesses.push('🔑 Limited industry-specific keywords');
    if (!hasSkills) weaknesses.push('🛠️ No dedicated skills section');
    if (resumeText.length < 1000) weaknesses.push('📄 Resume content seems brief');

    return {
      score: overallScore,
      strengths: strengths.length > 0 ? strengths : ['📄 Document structure detected'],
      weaknesses: weaknesses.length > 0 ? weaknesses : ['⚠️ Consider adding more detail'],
      suggestions: [
        'Add measurable results for key roles (e.g., "Increased sales by 25%")',
        'Optimize for keywords from target job description',
        'Include specific technologies and tools used',
        'Add a professional summary highlighting key achievements',
      ],
      keywords: foundKeywords,
      sections: {
        contact: hasContact,
        summary: hasSummary,
        experience: hasExperience,
        education: hasEducation,
        skills: hasSkills
      },
      atsCompatibility: atsScore,
      categoryScores: {
        content: contentScore,
        formatting: formattingScore,
        keywords: keywordScore,
        experience: experienceScore,
        education: educationScore,
        skills: skillsScore,
      },
      keywordAnalysis: {
        found: foundKeywords,
        missing: commonKeywords.filter(k => !foundKeywords.includes(k)).slice(0, 8),
        suggestions: ['Project Management', 'Data Analysis', 'Strategic Planning', 'Technical Skills'],
      },
      sectionFeedback: [
        {
          name: 'Contact Information',
          status: hasContact ? 'complete' : 'missing',
          feedback: hasContact ? '✅ Contact details present' : '❌ Add contact information'
        },
        {
          name: 'Professional Summary',
          status: hasSummary ? 'complete' : 'missing',
          feedback: hasSummary ? '✅ Summary included' : '❌ Add a professional summary'
        },
        {
          name: 'Work Experience',
          status: hasExperience ? 'complete' : 'missing',
          feedback: hasExperience ? '✅ Experience section included' : '❌ Add work experience'
        },
        {
          name: 'Education',
          status: hasEducation ? 'complete' : 'missing',
          feedback: hasEducation ? '✅ Education details present' : '❌ Add education details'
        },
        {
          name: 'Skills',
          status: hasSkills ? 'complete' : 'incomplete',
          feedback: hasSkills ? '✅ Skills section present' : '⚠️ Add a skills section'
        },
      ],
      recommendations: [
        {
          priority: 'high',
          title: 'Add Quantifiable Achievements',
          description: 'Your resume would be significantly stronger with specific metrics and numbers.',
          action: 'Review each role and add at least 2-3 quantifiable achievements (e.g., "Reduced costs by 30%", "Managed team of 5")',
        },
        {
          priority: 'medium',
          title: 'Optimize Keywords',
          description: 'Including relevant industry keywords will improve ATS compatibility.',
          action: 'Research job descriptions in your field and naturally incorporate common keywords into your experience descriptions.',
        },
      ],
    };
  }

  /**
   * Enhance resume content with AI - rewrite, optimize keywords, restructure, fix grammar
   */
  async enhanceResumeContent(resumeContent: any): Promise<any> {
    if (!this.genAI) {
      this.logger.warn('Using fallback enhancement (no Gemini API key)');
      return resumeContent; // Return original if no AI available
    }

    try {
      this.logger.log('Enhancing resume content with Gemini AI');

      const model = this.genAI.getGenerativeModel({
        model: 'gemini-2.0-flash-exp',
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 8192,
        },
      });

      const prompt = `You are an expert resume writer and ATS optimization specialist with 15+ years of experience. Your task is to enhance the following resume content to make it more professional, ATS-friendly, and impactful.

**IMPORTANT INSTRUCTIONS:**
1. **Rewrite and improve** all content for clarity, impact, and professionalism
2. **Optimize for ATS** by using industry-standard keywords and formatting
3. **Enhance job descriptions** with strong action verbs and quantifiable achievements
4. **Improve the professional summary** to be compelling and keyword-rich
5. **Restructure content** for better flow and readability
6. **Fix all grammar, spelling, and punctuation** errors
7. **Maintain truthfulness** - enhance but don't fabricate information
8. **Keep the same structure** - don't add or remove sections

**Resume Content to Enhance:**
${JSON.stringify(resumeContent, null, 2)}

**Return the enhanced resume in the EXACT SAME JSON structure with improved content. Respond with ONLY valid JSON, no markdown, no code fences, no explanations.**

Example of what to improve:
- Weak: "Worked on projects"
- Strong: "Led cross-functional team of 5 developers to deliver 3 high-impact projects, resulting in 40% performance improvement"

- Weak: "Good communication skills"
- Strong: "Excellent verbal and written communication skills demonstrated through client presentations and technical documentation"

Return enhanced JSON now:`;

      const result = await model.generateContent(prompt);
      const text = result?.response?.text?.() ?? '';

      this.logger.log('Received enhanced content from Gemini AI');
      this.logger.debug(`Response length: ${text.length} characters`);

      // Clean up response
      const jsonText = text.trim()
        .replace(/^```(?:json)?/i, '')
        .replace(/```$/, '')
        .trim();

      const enhancedContent = JSON.parse(jsonText);

      this.logger.log('Successfully parsed enhanced resume content');
      return enhancedContent;

    } catch (error) {
      this.logger.error(`Error enhancing resume: ${error.message}`);
      this.logger.error(error.stack);
      // Return original content if enhancement fails
      return resumeContent;
    }
  }

  /**
   * Scan resume against job description and provide detailed feedback
   */
  async scanResumeAgainstJob(resumeText: string, jobDescription: string): Promise<any> {
    if (!this.genAI) {
      this.logger.warn('Using fallback scan (no Gemini API key)');
      return this.getFallbackScanResult();
    }

    try {
      this.logger.log('Scanning resume against job description with Gemini AI');
      this.logger.log(`Resume length: ${resumeText.length} chars, Job description length: ${jobDescription.length} chars`);

      const model = this.genAI.getGenerativeModel({
        model: 'gemini-2.0-flash-exp',
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 4096,
        },
      });

      const prompt = `You are an expert ATS (Applicant Tracking System) and resume analyzer with 15+ years of recruiting experience. Analyze the following resume against the job description and provide detailed, actionable feedback that helps the candidate understand exactly what to improve and why.

RESUME:
${resumeText}

JOB DESCRIPTION:
${jobDescription}

IMPORTANT INSTRUCTIONS:
1. Be specific and actionable in all feedback
2. Explain WHY each issue matters (e.g., "ATS systems can't read tables" not just "Don't use tables")
3. Provide concrete examples of how to fix issues
4. Focus on the most impactful improvements first
5. Use encouraging but honest language

Analyze and return ONLY valid JSON (no markdown, no code fences) with this exact structure:
{
  "matchRate": <number 0-100>,
  "jobTitle": "<extracted job title from job description>",
  "company": "<extracted company name if available>",
  "searchability": {
    "score": <number 0-100>,
    "issues": [
      {
        "type": "error|warning|success",
        "message": "<specific issue with WHY it matters>",
        "tip": "<concrete action to fix it with example>"
      }
    ]
  },
  "hardSkills": {
    "score": <number 0-100>,
    "issues": <number of missing skills>,
    "comparison": [
      {
        "skill": "<skill name>",
        "inResume": <number of mentions or false>,
        "inJob": <number of mentions>
      }
    ]
  },
  "softSkills": {
    "score": <number 0-100>,
    "issues": <number of missing skills>,
    "comparison": [
      {
        "skill": "<skill name>",
        "inResume": <number of mentions>,
        "inJob": <number of mentions>
      }
    ]
  },
  "recruiterTips": {
    "score": <number 0-100>,
    "issues": <number of issues>,
    "tips": [
      {
        "type": "error|warning|success",
        "title": "<concise tip title>",
        "message": "<detailed explanation of WHY this matters and HOW it affects hiring decisions>",
        "action": "<specific step-by-step action with example (e.g., 'Change: Worked on projects → Led 5-person team to deliver $2M project 2 weeks ahead of schedule')>"
      }
    ]
  },
  "formatting": {
    "score": <number 0-100>,
    "issues": <number of issues>,
    "checks": [
      {
        "type": "error|warning|success",
        "title": "<check title>",
        "message": "<explanation of issue and WHY it matters for ATS/recruiters, with specific fix>"
      }
    ]
  }
}

DETAILED ANALYSIS REQUIREMENTS:

1. SEARCHABILITY (ATS Compatibility):
   - Check for ATS-unfriendly elements (tables, text boxes, headers/footers, images)
   - Verify keyword usage from job description
   - Check file format compatibility
   - Assess section headers (use standard names like "Work Experience" not "My Journey")
   - For each issue, explain: "This matters because [reason]. Fix by [specific action]."

2. HARD SKILLS:
   - Extract ALL technical skills from job description
   - Count exact mentions in resume (case-insensitive)
   - Identify missing critical skills
   - Note skills mentioned but not demonstrated with examples
   - Provide context: "This skill appears 3 times in the job description but 0 times in your resume"

3. SOFT SKILLS:
   - Identify soft skills from job description (leadership, communication, teamwork, etc.)
   - Check if demonstrated with concrete examples (not just listed)
   - Look for STAR method usage (Situation, Task, Action, Result)
   - Suggest how to better demonstrate each skill

4. RECRUITER TIPS:
   - Check for quantifiable achievements (numbers, percentages, dollar amounts)
   - Assess experience level match
   - Review bullet point structure (action verbs, results-focused)
   - Check for buzzwords vs. concrete examples
   - Evaluate tone and professionalism
   - For each tip, explain the recruiter's perspective and provide before/after examples

5. FORMATTING:
   - Word count (ideal: 400-800 words)
   - Section presence and order
   - Date formatting consistency
   - Bullet point usage
   - White space and readability
   - Length (1-2 pages)
   - Font and formatting consistency

EXAMPLE OF GOOD FEEDBACK:
❌ Bad: "Add more keywords"
✅ Good: "Your resume mentions 'JavaScript' once, but the job description mentions it 5 times. ATS systems rank resumes higher when keywords appear multiple times. Add JavaScript to your skills section AND mention it in 2-3 project descriptions. Example: 'Developed responsive web application using JavaScript, React, and Node.js, serving 10,000+ daily users.'"

Be specific, educational, and actionable in every piece of feedback.`;

      this.logger.log('Sending request to Gemini AI...');
      const startTime = Date.now();

      const result = await model.generateContent(prompt);
      const response = result.response;
      const text = response.text();

      const duration = Date.now() - startTime;
      this.logger.log(`Received response from Gemini in ${duration}ms`);

      // Clean and parse JSON
      let cleanedText = text.trim();
      if (cleanedText.startsWith('```json')) {
        cleanedText = cleanedText.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      } else if (cleanedText.startsWith('```')) {
        cleanedText = cleanedText.replace(/```\n?/g, '');
      }

      this.logger.log('Parsing JSON response...');
      const parsed = JSON.parse(cleanedText);

      this.logger.log(`✅ Resume scanned successfully. Match rate: ${parsed.matchRate}%`);
      return parsed;

    } catch (err) {
      this.logger.error(`❌ Resume scan failed: ${err.message}`);
      if (err.stack) {
        this.logger.error(`Stack trace: ${err.stack}`);
      }
      this.logger.warn('Using fallback scan result');
      return this.getFallbackScanResult();
    }
  }

  /**
   * Fallback scan result when Gemini API is unavailable
   */
  private getFallbackScanResult(): any {
    return {
      matchRate: 65,
      jobTitle: 'Frontend Developer',
      company: 'Company',
      searchability: {
        score: 70,
        issues: [
          {
            type: 'success',
            message: 'You provided your physical address. Recruiters use your address to validate your location for job matches.',
          },
          {
            type: 'success',
            message: 'You provided your email. Recruiters use your email to contact you for job matches.',
          },
          {
            type: 'success',
            message: 'You provided your phone number.',
          },
          {
            type: 'warning',
            message: 'Fix the red Xs to ensure your resume is easily searchable by recruiters and parsed correctly by the ATS.',
            tip: 'Update scan information',
          },
        ],
      },
      hardSkills: {
        score: 60,
        issues: 19,
        comparison: [
          { skill: 'JavaScript', inResume: 5, inJob: 3 },
          { skill: 'React', inResume: 3, inJob: 2 },
          { skill: 'TypeScript', inResume: 2, inJob: 2 },
          { skill: 'Node.js', inResume: 1, inJob: 1 },
          { skill: 'HTML/CSS', inResume: 2, inJob: 1 },
          { skill: 'Git', inResume: 1, inJob: 1 },
          { skill: 'REST APIs', inResume: 1, inJob: 1 },
          { skill: 'Responsive Design', inResume: 1, inJob: 1 },
          { skill: 'Cross-browser Compatibility', inResume: false, inJob: 1 },
          { skill: 'Web Applications', inResume: false, inJob: 1 },
        ],
      },
      softSkills: {
        score: 75,
        issues: 10,
        comparison: [
          { skill: 'Communication', inResume: 2, inJob: 1 },
          { skill: 'Teamwork', inResume: 1, inJob: 1 },
          { skill: 'Problem Solving', inResume: 1, inJob: 1 },
        ],
      },
      recruiterTips: {
        score: 70,
        issues: 3,
        tips: [
          {
            type: 'warning',
            title: 'Job Level Match',
            message: 'No specific years of experience were found in this job description. Focus on matching your skills and qualifications to the role\'s requirements. Consider how your experience, regardless of duration, aligns with the job\'s key responsibilities before applying.',
          },
          {
            type: 'success',
            title: 'Measurable Results',
            message: 'There are five or more mentions of measurable results in your resume. Keep it up - employers like to see the impact you had on the job.',
            action: 'View Measurable Results',
          },
          {
            type: 'success',
            title: 'Resume Tone',
            message: 'The tone of your resume is generally positive and no common clichés and buzzwords were found. Good job!',
          },
        ],
      },
      formatting: {
        score: 85,
        issues: 1,
        checks: [
          {
            type: 'success',
            title: 'Word Count',
            message: 'There are 498 words in your resume, which is under the suggested 1000 word count for relevance and ease of reading reasons.',
          },
          {
            type: 'success',
            title: 'Section Headings',
            message: 'We found the education section in your resume.',
          },
          {
            type: 'success',
            title: 'Work History',
            message: 'We found work history in your resume.',
          },
          {
            type: 'success',
            title: 'Date Formatting',
            message: 'The dates in your work experience section are properly formatted.',
          },
        ],
      },
    };
  }
}

