const mongoose = require('mongoose');

// ============================================================================
// FORMULA SCHEMA - For mathematical formulas with LaTeX
// ============================================================================
const formulaSchema = new mongoose.Schema({
    name: { type: String, required: true },
    latex: { type: String, required: true },
    explanation: String
}, { _id: false });

// ============================================================================
// EXAMPLE SCHEMA - Problems with solutions
// ============================================================================
const exampleSchema = new mongoose.Schema({
    problem: { type: String, required: true },
    solution: { type: String, required: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' }
}, { _id: false });

// ============================================================================
// LESSON SCHEMA - Structured lesson notes
// ============================================================================
const lessonSchema = new mongoose.Schema({
    lessonNumber: { type: Number, required: true },
    title: { type: String, required: true },
    subConcept: { type: String, required: true },

    // Content with Markdown + LaTeX support
    content: { type: String, required: true },

    // Mathematical formulas
    formulas: [formulaSchema],

    // Key takeaways
    keyPoints: [String],

    // Worked examples
    examples: [exampleSchema],

    // Reference sources (for JEE/NEET: askiitians, cleariitmedical)
    sources: [String],

    // Estimated reading time in minutes
    estimatedTime: { type: Number, default: 10 },

    // Progress tracking
    isCompleted: { type: Boolean, default: false },
    completedAt: Date
});

// ============================================================================
// QUESTION PARAMETER SCHEMA - 20-40 parameters for question quality
// ============================================================================
const questionParameterSchema = new mongoose.Schema({
    // Cognitive Parameters (Bloom's Taxonomy)
    bloomLevel: { type: String, enum: ['remember', 'understand', 'apply', 'analyze', 'evaluate', 'create'] },

    // Difficulty parameters
    conceptualDepth: { type: Number, min: 1, max: 10, default: 5 },
    numericalComplexity: { type: Number, min: 1, max: 10, default: 5 },

    // Question characteristics
    requiresFormula: { type: Boolean, default: false },
    multiStepReasoning: { type: Boolean, default: false },
    diagramBased: { type: Boolean, default: false },
    realWorldApplication: { type: Boolean, default: false },

    // Error trap parameters
    hasDistractorOptions: { type: Boolean, default: false },
    testsCommonMisconception: { type: Boolean, default: false },

    // Time and effort
    expectedTimeSeconds: { type: Number, default: 120 },

    // JEE/NEET specific
    isNumericalType: { type: Boolean, default: false },
    isAssertionReason: { type: Boolean, default: false },
    isMatchTheFollowing: { type: Boolean, default: false },

    // Subject-specific
    topicWeight: { type: Number, min: 1, max: 10, default: 5 },
    previousYearFrequency: { type: Number, default: 0 },

    // Additional meta
    skillsTested: [String],
    prerequisiteConcepts: [String]
}, { _id: false });

// ============================================================================
// QUESTION SCHEMA - Individual quiz question
// ============================================================================
const questionSchema = new mongoose.Schema({
    text: { type: String, required: true },
    type: { type: String, enum: ['mcq', 'msq', 'numerical', 'assertion-reason'], default: 'mcq' },
    options: [String],
    correctAnswer: mongoose.Schema.Types.Mixed, // String for MCQ, Array for MSQ, Number for numerical

    // Source tracking
    source: {
        type: String,
        enum: ['ai-generated', 'pyq', 'similar-to-pyq', 'pyq-style'],
        default: 'ai-generated'
    },
    pyqYear: Number,          // Year if PYQ
    pyqExam: String,          // 'jee-main', 'jee-advanced', 'neet'
    pyqUrl: String,           // Original source URL

    // Quality parameters
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    parameters: questionParameterSchema,

    // Explanation
    explanation: String,
    solutionSteps: [String]
});

// ============================================================================
// QUIZ SCHEMA - Quiz for each lesson
// ============================================================================
const quizSchema = new mongoose.Schema({
    lessonIndex: { type: Number, required: true },

    questions: [questionSchema],

    // Student answers
    answers: [{
        questionId: mongoose.Schema.Types.ObjectId,
        answer: mongoose.Schema.Types.Mixed,
        isCorrect: Boolean,
        timeSpent: Number, // seconds
        submittedAt: { type: Date, default: Date.now }
    }],

    // Results
    score: { type: Number, default: 0 },
    totalQuestions: Number,
    correctAnswers: Number,

    // Timing
    startedAt: Date,
    completedAt: Date,
    totalTimeSpent: Number // seconds
});

// ============================================================================
// CURRICULUM SCHEMA - Overall learning plan
// ============================================================================
const curriculumSchema = new mongoose.Schema({
    totalLessons: { type: Number, required: true },
    estimatedTotalTime: Number, // minutes

    // Curriculum outline
    outline: [{
        lessonNumber: Number,
        title: String,
        subConcept: String,
        hasQuiz: { type: Boolean, default: true }
    }],

    // For JEE/NEET: syllabus alignment
    syllabusTopics: [String],
    examRelevance: {
        jeeMain: { type: Number, min: 0, max: 100 },
        jeeAdvanced: { type: Number, min: 0, max: 100 },
        neet: { type: Number, min: 0, max: 100 }
    },

    generatedAt: { type: Date, default: Date.now }
}, { _id: false });

// ============================================================================
// SESSION SUMMARY SCHEMA - End of session insights
// ============================================================================
const sessionSummarySchema = new mongoose.Schema({
    topicsLearned: [String],
    conceptsMastered: [String],
    formulasLearned: [String],

    // Performance metrics
    overallScore: Number,
    lessonsCompleted: Number,
    quizzesCompleted: Number,
    totalTimeSpent: Number, // minutes

    // Recommendations
    strengthAreas: [String],
    improvementAreas: [String],
    nextTopics: [{
        topic: String,
        reason: String,
        priority: { type: String, enum: ['high', 'medium', 'low'] }
    }],

    // For JEE/NEET
    examReadiness: {
        estimatedScore: Number,
        topicMastery: Number, // percentage
        practiceRecommendation: String
    },

    generatedAt: Date
}, { _id: false });

// ============================================================================
// MAIN AGENTIC SESSION SCHEMA
// ============================================================================
const agenticSessionSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true,
        index: true
    },

    // User input
    topic: { type: String, required: true },
    learnerType: {
        type: String,
        enum: ['common', 'jee-neet'],
        required: true
    },
    depth: {
        type: String,
        enum: ['low', 'medium', 'high'],
        required: true
    },

    // For JEE/NEET: specific exam target
    targetExam: {
        type: String,
        enum: ['jee-main', 'jee-advanced', 'neet', 'both-jee', 'all']
    },

    // Session state
    status: {
        type: String,
        enum: ['initializing', 'curriculum-ready', 'in-progress', 'completed', 'abandoned'],
        default: 'initializing'
    },

    // Progress tracking
    currentLessonIndex: { type: Number, default: 0 },
    currentQuizIndex: { type: Number, default: -1 }, // -1 means no active quiz

    // Generated content
    curriculum: curriculumSchema,
    lessons: [lessonSchema],
    quizzes: [quizSchema],

    // Session summary (generated at completion)
    sessionSummary: sessionSummarySchema,

    // Gamification
    xpEarned: { type: Number, default: 0 },

    // Timestamps
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
    completedAt: Date
});

// Update timestamp on save
agenticSessionSchema.pre('save', function (next) {
    this.updatedAt = new Date();
    next();
});

// Index for efficient queries
agenticSessionSchema.index({ studentId: 1, topic: 1, status: 1 });
agenticSessionSchema.index({ studentId: 1, createdAt: -1 });

module.exports = mongoose.model('AgenticSession', agenticSessionSchema);
