const { Mistral } = require("@mistralai/mistralai");

const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });
const MODEL = "mistral-small-latest";

// 20 Parameters for Common Learner Quiz Generation
const COMMON_LEARNER_PARAMETERS = [
    'recall', 'comprehension', 'application', 'analysis',
    'conceptualClarity', 'formulaApplication', 'numericalAccuracy',
    'diagramInterpretation', 'realWorldConnection', 'stepByStepReasoning',
    'misconceptionAwareness', 'vocabularyPrecision', 'logicalDeduction',
    'patternRecognition', 'comparativeAnalysis', 'causeEffect',
    'sequencing', 'classification', 'generalization', 'synthesis'
];

/**
 * Common Learner Agent - Handles curriculum and content for general learners
 */
class CommonLearnerAgent {
    constructor() {
        this.parameters = COMMON_LEARNER_PARAMETERS;
    }

    /**
     * Robust AI caller
     */
    async callAI(prompt, maxRetries = 3) {
        let attempts = 0;
        let currentPrompt = prompt;
        let lastError = null;

        while (attempts < maxRetries) {
            try {
                const response = await mistral.chat.complete({
                    model: MODEL,
                    messages: [
                        {
                            role: "system",
                            content: `You are an expert educational content creator. 
Create engaging, accurate, and comprehensive learning materials.
Support mathematical formulas using LaTeX notation (wrapped in $..$ for inline or $$...$$ for display).
ALWAYS respond with valid JSON only. No markdown formatting.`
                        },
                        { role: "user", content: currentPrompt }
                    ],
                    responseFormat: { type: "json_object" },
                    temperature: 0.4
                });

                let content = response.choices[0].message.content.trim();
                if (content.startsWith('```')) {
                    content = content.replace(/^```json\s?/, '').replace(/^```\s?/, '').replace(/```$/, '').trim();
                }
                return JSON.parse(content);
            } catch (error) {
                lastError = error;
                console.warn(`[CommonLearnerAgent] Attempt ${attempts + 1} failed: ${error.message}`);
                currentPrompt = `Fix and return valid JSON:\n\n${prompt}`;
                attempts++;
                await new Promise(r => setTimeout(r, 1000 * attempts));
            }
        }
        throw new Error(`AI failed: ${lastError.message}`);
    }

    /**
     * Generate structured lesson notes
     */
    async generateLesson(subConceptInfo, topic, context = {}) {
        // Safely extract values with defaults
        const lessonTitle = subConceptInfo?.title || 'Lesson';
        const lessonSubConcept = subConceptInfo?.subConcept || lessonTitle;
        const lessonNumber = subConceptInfo?.lessonNumber || 1;
        const keyTopics = Array.isArray(subConceptInfo?.keyTopics) ? subConceptInfo.keyTopics : [];
        const estimatedTime = subConceptInfo?.estimatedTime || 15;
        const safeTopic = topic || 'General Topic';

        console.log(`[CommonLearnerAgent] Generating lesson: ${lessonTitle}`);

        // Build uniqueness context from previous lessons
        const previousLessons = context?.previousLessons || [];
        const previousLessonTitles = previousLessons
            .filter(l => l && l.title)
            .map(l => `- "${l.title}": ${l.subConcept || 'sub-concept'}`)
            .join('\n');

        const uniquenessInstructions = previousLessons.length > 0
            ? `\nPreviously covered lessons (DO NOT REPEAT their content):\n${previousLessonTitles}\n`
            : '';

        const prompt = `Create comprehensive lesson notes for:

Main Topic: ${safeTopic}
THIS LESSON'S TITLE: "${lessonTitle}"
THIS LESSON'S SUB-CONCEPT: "${lessonSubConcept}"
Key Topics to Cover: ${keyTopics.length > 0 ? keyTopics.join(', ') : 'Cover the main concepts'}

CRITICAL INSTRUCTION - READ CAREFULLY:
You MUST ONLY write about "${lessonTitle}" which covers "${lessonSubConcept}".
DO NOT write about any other topic, even if related to ${safeTopic}.
The content MUST match the lesson title EXACTLY.
${uniquenessInstructions}

Requirements:
1. Write clear, engaging content suitable for a general learner
2. Cover ONLY "${lessonTitle}" - nothing else
3. Include mathematical formulas in LaTeX format (use $...$ for inline, $$...$$ for display)
4. Provide practical examples RELATED TO THIS SPECIFIC LESSON ONLY
5. Highlight key points for "${lessonSubConcept}"
6. Estimated reading time: ${estimatedTime} minutes

Respond with JSON:
{
    "lessonNumber": ${lessonNumber},
    "title": "${lessonTitle}",
    "subConcept": "${lessonSubConcept}",
    "content": "Comprehensive markdown content about ${lessonTitle} with LaTeX formulas. Write at least 500 words explaining the concept clearly.",
    "formulas": [
        {
            "name": "Formula Name",
            "latex": "LaTeX code without $ wrappers",
            "explanation": "What this formula means"
        }
    ],
    "keyPoints": ["Key point 1", "Key point 2", "Key point 3", "Key point 4", "Key point 5"],
    "examples": [
        {
            "problem": "Problem statement",
            "solution": "Step-by-step solution",
            "difficulty": "easy|medium|hard"
        }
    ],
    "estimatedTime": ${estimatedTime}
}`;

        const lesson = await this.callAI(prompt);

        // Ensure returned lesson has all required fields
        return {
            lessonNumber: lesson?.lessonNumber || lessonNumber,
            title: lesson?.title || lessonTitle,
            subConcept: lesson?.subConcept || lessonSubConcept,
            content: lesson?.content || `Content for ${lessonTitle}`,
            formulas: Array.isArray(lesson?.formulas) ? lesson.formulas : [],
            keyPoints: Array.isArray(lesson?.keyPoints) ? lesson.keyPoints : [],
            examples: Array.isArray(lesson?.examples) ? lesson.examples : [],
            estimatedTime: lesson?.estimatedTime || estimatedTime,
            sources: ['AI Generated'],
            isCompleted: false
        };
    }

    /**
     * Generate quiz based on lesson content - ALL questions must be PYQ-style
     */
    async generateQuiz(lessonContent, lessonIndex, numQuestions = 5) {
        console.log(`[CommonLearnerAgent] Generating PYQ-style quiz for lesson ${lessonIndex + 1}`);

        // Select random subset of parameters for this quiz
        const selectedParams = this.parameters
            .sort(() => Math.random() - 0.5)
            .slice(0, 8);

        const prompt = `Generate a PREVIOUS YEAR QUESTIONS (PYQ) style quiz for competitive exams.

Lesson Title: ${lessonContent.title}
Sub-concept: ${lessonContent.subConcept}
Key Points: ${lessonContent.keyPoints?.join(', ')}
Formulas Covered: ${lessonContent.formulas?.map(f => f.name).join(', ') || 'None'}

Content Summary:
${lessonContent.content?.substring(0, 2000)}...

CRITICAL REQUIREMENTS:
1. Generate EXACTLY ${numQuestions} questions in JEE/NEET PYQ style
2. ALL questions MUST be similar to actual Previous Year Questions from JEE/NEET exams
3. Each question MUST be UNIQUE - test DIFFERENT concepts/aspects
4. Questions should be challenging and exam-worthy
5. Include numerical problems where applicable
6. Use proper scientific notation and units with LaTeX ($...$)

QUESTION UNIQUENESS RULES:
- Question 1: Test conceptual understanding
- Question 2: Test formula application/calculation
- Question 3: Test real-world application
- Question 4: Test analytical/reasoning skills
- Question 5: Test a different aspect not covered above

Respond with JSON:
{
    "lessonIndex": ${lessonIndex},
    "questions": [
        {
            "text": "PYQ-style question with LaTeX formulas where needed",
            "type": "mcq",
            "options": ["(A) Option with calculation/answer", "(B) Option", "(C) Option", "(D) Option"],
            "correctAnswer": "Exact text of correct option including (A)/(B)/(C)/(D)",
            "difficulty": "easy|medium|hard",
            "pyqStyle": true,
            "parameters": {
                "bloomLevel": "remember|understand|apply|analyze",
                "conceptualDepth": 1-10,
                "requiresFormula": true/false,
                "testedParameter": "one of ${selectedParams.join('|')}"
            },
            "explanation": "Complete solution with steps explaining why this answer is correct"
        }
    ]
}`;

        const quiz = await this.callAI(prompt);

        // Validate and sanitize quiz
        const validQuestions = (quiz.questions || []).map(q => ({
            text: q.text || "Question",
            type: q.type || 'mcq',
            options: Array.isArray(q.options) ? q.options.slice(0, 4) : [],
            correctAnswer: q.correctAnswer,
            difficulty: ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : 'medium',
            source: 'pyq-style',
            pyqStyle: true,
            parameters: {
                bloomLevel: q.parameters?.bloomLevel || 'understand',
                conceptualDepth: q.parameters?.conceptualDepth || 5,
                requiresFormula: q.parameters?.requiresFormula || false,
                multiStepReasoning: q.parameters?.multiStepReasoning || false,
                testedParameter: q.parameters?.testedParameter || 'comprehension'
            },
            explanation: q.explanation || ""
        })).filter(q => q.options.length >= 4 && q.options.includes(q.correctAnswer));

        return {
            lessonIndex,
            questions: validQuestions,
            totalQuestions: validQuestions.length
        };
    }

    /**
     * Generate session summary after completion
     */
    async generateSessionSummary(session) {
        const completedLessons = session.lessons?.filter(l => l.isCompleted) || [];
        const completedQuizzes = session.quizzes?.filter(q => q.completedAt) || [];

        const avgScore = completedQuizzes.length > 0
            ? completedQuizzes.reduce((sum, q) => sum + (q.score || 0), 0) / completedQuizzes.length
            : 0;

        const prompt = `Generate a learning session summary:

Topic: ${session.topic}
Lessons Completed: ${completedLessons.length}/${session.lessons?.length || 0}
Quizzes Completed: ${completedQuizzes.length}
Average Quiz Score: ${Math.round(avgScore)}%

Lessons Covered:
${completedLessons.map(l => `- ${l.title}: ${l.subConcept}`).join('\n')}

Quiz Performance:
${completedQuizzes.map(q => `- Lesson ${q.lessonIndex + 1}: ${q.score}%`).join('\n')}

Generate JSON:
{
    "topicsLearned": ["list of main topics covered"],
    "conceptsMastered": ["concepts where quiz score > 70%"],
    "formulasLearned": ["key formulas from lessons"],
    "overallScore": average_percentage,
    "strengthAreas": ["areas where student performed well"],
    "improvementAreas": ["areas needing more practice"],
    "nextTopics": [
        {
            "topic": "Recommended next topic",
            "reason": "Why this topic is recommended",
            "priority": "high|medium|low"
        }
    ]
}`;

        const summary = await this.callAI(prompt);

        return {
            ...summary,
            lessonsCompleted: completedLessons.length,
            quizzesCompleted: completedQuizzes.length,
            totalTimeSpent: completedLessons.reduce((sum, l) => sum + (l.estimatedTime || 0), 0),
            generatedAt: new Date()
        };
    }
}

module.exports = CommonLearnerAgent;
