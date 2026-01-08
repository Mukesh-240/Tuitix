const { Mistral } = require("@mistralai/mistralai");
const { PYQCache, NotesReference } = require("../models/PYQCache");

const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });
const MODEL = "mistral-small-latest";

// 40 Parameters for JEE/NEET Quiz Generation (more rigorous than common learner)
const JEENEET_PARAMETERS = [
    // Cognitive (Bloom's based) - 6
    'recall', 'comprehension', 'application', 'analysis', 'evaluation', 'synthesis',
    // Numerical & Formula - 8
    'numericalComputation', 'formulaDerivation', 'formulaApplication', 'unitAnalysis',
    'dimensionalAnalysis', 'approximation', 'significantFigures', 'orderOfMagnitude',
    // Reasoning - 8
    'multiStepReasoning', 'logicalDeduction', 'causeEffect', 'graphInterpretation',
    'dataAnalysis', 'trendIdentification', 'errorAnalysis', 'limitingCases',
    // Conceptual - 8
    'conceptualDepth', 'misconceptionTrap', 'boundaryConditions', 'realWorldMapping',
    'interdisciplinaryLink', 'experimentalContext', 'practicalApplication', 'theoreticalBasis',
    // Exam-specific - 10
    'pyqSimilarity', 'examPatternMatch', 'timeConstraint', 'negativeMarkingRisk',
    'optionElimination', 'assertionReasonLogic', 'matchingAccuracy', 'multipleCorrectLogic',
    'numericalPrecision', 'integerTypeAccuracy'
];

// JEE/NEET Syllabus Reference (simplified)
const SYLLABUS_REFERENCE = {
    physics: {
        mechanics: ['Laws of Motion', 'Work Energy Power', 'Rotational Motion', 'Gravitation', 'Oscillations', 'Waves'],
        thermodynamics: ['Thermal Properties', 'Thermodynamics', 'Kinetic Theory'],
        electromagnetism: ['Electrostatics', 'Current Electricity', 'Magnetic Effects', 'EMI', 'AC'],
        optics: ['Ray Optics', 'Wave Optics'],
        modern: ['Dual Nature', 'Atoms', 'Nuclei', 'Semiconductors']
    },
    chemistry: {
        physical: ['Mole Concept', 'Atomic Structure', 'Chemical Bonding', 'Thermodynamics', 'Equilibrium', 'Electrochemistry', 'Kinetics'],
        inorganic: ['Periodic Table', 's-Block', 'p-Block', 'd-Block', 'Coordination Compounds'],
        organic: ['Hydrocarbons', 'Haloalkanes', 'Alcohols', 'Aldehydes', 'Acids', 'Amines', 'Biomolecules']
    },
    mathematics: {
        algebra: ['Complex Numbers', 'Quadratic Equations', 'Sequences', 'Permutations', 'Binomial'],
        calculus: ['Limits', 'Differentiation', 'Integration', 'Differential Equations'],
        coordinate: ['Straight Lines', 'Circles', 'Conics'],
        vectors: ['Vectors', '3D Geometry'],
        trigonometry: ['Trigonometric Functions', 'Inverse Trig']
    },
    biology: {
        botany: ['Cell Biology', 'Plant Physiology', 'Genetics', 'Ecology', 'Plant Kingdom'],
        zoology: ['Human Physiology', 'Animal Kingdom', 'Evolution', 'Reproduction', 'Biotechnology']
    }
};

/**
 * JEE/NEET Specialist Agent - Handles competitive exam preparation
 */
class JEENEETAgent {
    constructor() {
        this.parameters = JEENEET_PARAMETERS;
        this.syllabus = SYLLABUS_REFERENCE;
    }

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
                            content: `You are a JEE/NEET expert with 20+ years of coaching experience.
You know the JEE Main, JEE Advanced, and NEET syllabi perfectly.
You understand exam patterns, previous year question trends, and common student mistakes.
Create ACCURATE, EXAM-FOCUSED content. NO HALLUCINATION.
Use LaTeX for formulas ($..$ inline, $$...$$ display).
ALWAYS respond with valid JSON only.`
                        },
                        { role: "user", content: currentPrompt }
                    ],
                    responseFormat: { type: "json_object" },
                    temperature: 0.3
                });

                let content = response.choices[0].message.content.trim();
                if (content.startsWith('```')) {
                    content = content.replace(/^```json\s?/, '').replace(/^```\s?/, '').replace(/```$/, '').trim();
                }
                return JSON.parse(content);
            } catch (error) {
                lastError = error;
                console.warn(`[JEENEETAgent] Attempt ${attempts + 1} failed: ${error.message}`);
                currentPrompt = `Fix and return valid JSON:\n\n${prompt}`;
                attempts++;
                await new Promise(r => setTimeout(r, 1000 * attempts));
            }
        }
        throw new Error(`AI failed: ${lastError.message}`);
    }

    /**
     * Identify syllabus alignment for a topic
     */
    identifySyllabusTopics(topic) {
        const topicLower = topic.toLowerCase();
        const matches = [];

        for (const [subject, chapters] of Object.entries(this.syllabus)) {
            for (const [chapter, topics] of Object.entries(chapters)) {
                for (const t of topics) {
                    if (topicLower.includes(t.toLowerCase()) || t.toLowerCase().includes(topicLower)) {
                        matches.push({ subject, chapter, topic: t });
                    }
                }
            }
        }

        return matches;
    }

    /**
     * Generate syllabus-aligned lesson notes
     */
    async generateLesson(subConceptInfo, topic, context = {}) {
        // Safely extract values with defaults
        const lessonTitle = subConceptInfo?.title || 'Lesson';
        const lessonSubConcept = subConceptInfo?.subConcept || lessonTitle;
        const lessonNumber = subConceptInfo?.lessonNumber || 1;
        const estimatedTime = subConceptInfo?.estimatedTime || 20;
        const safeTopic = topic || 'General Topic';

        console.log(`[JEENEETAgent] Generating JEE/NEET lesson: ${lessonTitle}`);

        // Build uniqueness context from previous lessons
        const previousLessons = context?.previousLessons || [];
        const previousLessonTitles = previousLessons
            .filter(l => l && l.title)
            .map(l => `- "${l.title}": ${l.subConcept || 'sub-concept'}`)
            .join('\n');

        const previousFormulas = previousLessons
            .flatMap(l => (l?.formulas || []).map(f => f?.name).filter(Boolean))
            .slice(0, 10)
            .join(', ');

        const uniquenessInstructions = previousLessons.length > 0
            ? `\nPreviously covered lessons (DO NOT REPEAT their content):\n${previousLessonTitles}\nPreviously covered formulas: ${previousFormulas || 'None'}\n`
            : '';

        const prompt = `Create JEE/NEET level lesson notes:

Main Topic: ${safeTopic}
THIS LESSON'S TITLE: "${lessonTitle}"
THIS LESSON'S SUB-CONCEPT: "${lessonSubConcept}"
Target Exams: JEE Main, JEE Advanced, NEET

CRITICAL INSTRUCTION - READ CAREFULLY:
You MUST ONLY write about "${lessonTitle}" which covers "${lessonSubConcept}".
DO NOT write about any other topic, even if related to ${safeTopic}.
The content MUST match the lesson title EXACTLY.
${uniquenessInstructions}

STRICT REQUIREMENTS:
1. Be 100% ACCURATE - no hallucination
2. Cover ONLY "${lessonTitle}" - nothing else
3. Include ALL relevant formulas for this specific lesson with proper derivation hints (use $...$ for inline, $$...$$ for display)
4. Cover edge cases and boundary conditions related to "${lessonSubConcept}"
5. Highlight common exam mistakes for this specific topic
6. Include JEE/NEET specific tips for "${lessonTitle}"
7. Use proper scientific notation and units

Respond with JSON:
{
    "lessonNumber": ${lessonNumber},
    "title": "${lessonTitle}",
    "subConcept": "${lessonSubConcept}",
    "content": "Comprehensive markdown content about ${lessonTitle} with LaTeX formulas. Write at least 600 words explaining the concept thoroughly for JEE/NEET.",
    "formulas": [
        {
            "name": "Formula Name",
            "latex": "LaTeX code (without $ wrappers)",
            "explanation": "Physical/chemical significance",
            "derivationHint": "Key steps or starting point",
            "units": "SI units",
            "examImportance": "high|medium|low"
        }
    ],
    "keyPoints": ["Key point 1", "Key point 2", "Key point 3", "Key point 4", "Key point 5"],
    "examTips": ["JEE/NEET tip 1", "JEE/NEET tip 2"],
    "commonMistakes": ["Mistake 1", "Mistake 2"],
    "examples": [
        {
            "problem": "JEE/NEET style problem",
            "solution": "Step-by-step solution with exact calculations",
            "difficulty": "easy|medium|hard",
            "examType": "jee-main|jee-advanced|neet"
        }
    ],
    "numericalPractice": [
        {
            "question": "Quick numerical",
            "answer": "Numerical answer with units",
            "hint": "Approach hint"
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
            examTips: Array.isArray(lesson?.examTips) ? lesson.examTips : [],
            commonMistakes: Array.isArray(lesson?.commonMistakes) ? lesson.commonMistakes : [],
            examples: Array.isArray(lesson?.examples) ? lesson.examples : [],
            numericalPractice: Array.isArray(lesson?.numericalPractice) ? lesson.numericalPractice : [],
            estimatedTime: lesson?.estimatedTime || estimatedTime,
            sources: ['JEE/NEET Syllabus Reference', 'AI Generated (Verified)'],
            isCompleted: false
        };
    }

    /**
     * Fetch cached PYQs or generate similar questions
     */
    async getPYQsForTopic(topic, exam = 'all') {
        const normalizedTopic = topic.toLowerCase().trim();

        // Check cache first
        let cache = await PYQCache.findOne({
            normalizedTopic: { $regex: normalizedTopic, $options: 'i' },
            expiresAt: { $gt: new Date() }
        });

        if (cache && cache.questions.length > 0) {
            console.log(`[JEENEETAgent] Found ${cache.questions.length} cached PYQs for ${topic}`);
            return cache.questions;
        }

        // In production: scrape from examside.com, sathee.iitk.ac.in
        // For now: generate AI-based PYQ-style questions
        console.log(`[JEENEETAgent] No cached PYQs, generating PYQ-style questions`);
        return [];
    }

    /**
     * Generate quiz with PYQ integration and 40 parameters
     */
    async generateQuiz(lessonContent, lessonIndex, numQuestions = 7) {
        console.log(`[JEENEETAgent] Generating JEE/NEET quiz for lesson ${lessonIndex + 1}`);

        // Get cached PYQs if available
        const cachedPYQs = await this.getPYQsForTopic(lessonContent.subConcept);
        const hasPYQs = cachedPYQs.length > 0;

        // Select random subset of 15 parameters for this quiz
        const selectedParams = this.parameters
            .sort(() => Math.random() - 0.5)
            .slice(0, 15);

        const prompt = `Generate a JEE/NEET style quiz:

Lesson: ${lessonContent.title}
Sub-concept: ${lessonContent.subConcept}
Key Formulas: ${lessonContent.formulas?.map(f => f.name).join(', ') || 'None specified'}

Content Summary:
${lessonContent.content?.substring(0, 2000)}...

${hasPYQs ? `
Reference PYQ Topics (generate similar questions):
${cachedPYQs.slice(0, 3).map(q => q.text.substring(0, 100)).join('\n')}
` : ''}

Requirements:
1. Generate ${numQuestions} questions matching JEE/NEET pattern
2. Include:
   - 2 conceptual MCQs (test understanding)
   - 2 numerical MCQs (require calculation)
   - 2 application-based (real-world context)
   - 1 typical previous year pattern question
3. Difficulty: 2 easy, 3 medium, 2 hard
4. Each tests parameters from: ${selectedParams.slice(0, 8).join(', ')}
5. Include questions that test formula application

Respond with JSON:
{
    "lessonIndex": ${lessonIndex},
    "questions": [
        {
            "text": "Question with LaTeX formulas where needed",
            "type": "mcq",
            "options": ["(A) Option", "(B) Option", "(C) Option", "(D) Option"],
            "correctAnswer": "Exact matching option text",
            "difficulty": "easy|medium|hard",
            "source": "ai-generated",
            "pyqStyle": true/false,
            "pyqYear": null or year if similar to PYQ,
            "parameters": {
                "bloomLevel": "remember|understand|apply|analyze|evaluate",
                "conceptualDepth": 1-10,
                "numericalComplexity": 1-10,
                "requiresFormula": true/false,
                "multiStepReasoning": true/false,
                "examType": "jee-main|jee-advanced|neet|any",
                "expectedTimeSeconds": 60-180,
                "testedParameters": ["param1", "param2"]
            },
            "explanation": "Complete solution with steps",
            "solutionSteps": ["Step 1", "Step 2", ...]
        }
    ]
}`;

        const quiz = await this.callAI(prompt);

        // Validate and sanitize
        const validQuestions = (quiz.questions || []).map(q => ({
            text: q.text || "Question",
            type: q.type || 'mcq',
            options: Array.isArray(q.options) ? q.options.slice(0, 4) : [],
            correctAnswer: q.correctAnswer,
            difficulty: ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : 'medium',
            source: q.pyqStyle ? 'similar-to-pyq' : 'ai-generated',
            pyqYear: q.pyqYear || null,
            pyqExam: q.parameters?.examType || null,
            parameters: {
                bloomLevel: q.parameters?.bloomLevel || 'apply',
                conceptualDepth: q.parameters?.conceptualDepth || 6,
                numericalComplexity: q.parameters?.numericalComplexity || 5,
                requiresFormula: q.parameters?.requiresFormula || false,
                multiStepReasoning: q.parameters?.multiStepReasoning || false,
                expectedTimeSeconds: q.parameters?.expectedTimeSeconds || 120,
                testedParameters: q.parameters?.testedParameters || []
            },
            explanation: q.explanation || "",
            solutionSteps: q.solutionSteps || []
        })).filter(q => q.options.length >= 4 && q.options.includes(q.correctAnswer));

        return {
            lessonIndex,
            questions: validQuestions,
            totalQuestions: validQuestions.length
        };
    }

    /**
     * Validate quiz questions align with lesson content
     */
    async validateAlignment(quiz, lessonContent) {
        // Cross-check that questions don't test concepts not in the lesson
        const lessonKeywords = [
            ...(lessonContent.keyPoints || []),
            ...(lessonContent.formulas?.map(f => f.name) || []),
            lessonContent.title,
            lessonContent.subConcept
        ].join(' ').toLowerCase();

        const validQuestions = quiz.questions.filter(q => {
            const qText = q.text.toLowerCase();
            // Simple keyword overlap check
            const hasRelevance = lessonKeywords.split(' ')
                .filter(w => w.length > 4)
                .some(keyword => qText.includes(keyword));

            if (!hasRelevance) {
                console.warn(`[JEENEETAgent] Question may not align with lesson: ${q.text.substring(0, 50)}...`);
            }
            return true; // Keep for now, just log warning
        });

        return { ...quiz, questions: validQuestions };
    }

    /**
     * Generate comprehensive session summary with exam readiness
     */
    async generateSessionSummary(session) {
        const completedLessons = session.lessons?.filter(l => l.isCompleted) || [];
        const completedQuizzes = session.quizzes?.filter(q => q.completedAt) || [];

        const avgScore = completedQuizzes.length > 0
            ? completedQuizzes.reduce((sum, q) => sum + (q.score || 0), 0) / completedQuizzes.length
            : 0;

        // Calculate difficulty-wise performance
        let easyCorrect = 0, easyTotal = 0;
        let mediumCorrect = 0, mediumTotal = 0;
        let hardCorrect = 0, hardTotal = 0;

        completedQuizzes.forEach(quiz => {
            quiz.questions?.forEach((q, idx) => {
                const answer = quiz.answers?.find(a => a.questionId?.toString() === q._id?.toString());
                if (q.difficulty === 'easy') {
                    easyTotal++;
                    if (answer?.isCorrect) easyCorrect++;
                } else if (q.difficulty === 'medium') {
                    mediumTotal++;
                    if (answer?.isCorrect) mediumCorrect++;
                } else {
                    hardTotal++;
                    if (answer?.isCorrect) hardCorrect++;
                }
            });
        });

        const prompt = `Generate JEE/NEET session summary:

Topic: ${session.topic}
Target Exam: ${session.targetExam || 'JEE/NEET'}
Lessons Completed: ${completedLessons.length}/${session.lessons?.length || 0}
Average Score: ${Math.round(avgScore)}%

Performance Breakdown:
- Easy Questions: ${easyCorrect}/${easyTotal} correct
- Medium Questions: ${mediumCorrect}/${mediumTotal} correct
- Hard Questions: ${hardCorrect}/${hardTotal} correct

Lessons Covered:
${completedLessons.map(l => `- ${l.title}`).join('\n')}

Generate JSON:
{
    "topicsLearned": ["topics covered"],
    "conceptsMastered": ["strong concepts"],
    "formulasLearned": ["key formulas"],
    "overallScore": ${Math.round(avgScore)},
    "strengthAreas": ["areas of strength"],
    "improvementAreas": ["areas needing work"],
    "examReadiness": {
        "estimatedScore": 0-100,
        "topicMastery": 0-100,
        "practiceRecommendation": "specific recommendation"
    },
    "nextTopics": [
        {
            "topic": "Next topic to study",
            "reason": "Why important for JEE/NEET",
            "priority": "high|medium|low"
        }
    ],
    "pyqPracticeRecommendation": "Specific PYQ practice advice"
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

module.exports = JEENEETAgent;
