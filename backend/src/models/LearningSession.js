const mongoose = require('mongoose');

// --- SHARED SCHEMAS ---

// Schema for individual questions in tests
const questionSchema = new mongoose.Schema({
    id: String,
    text: { type: String, required: true },
    options: [String],
    correctAnswer: String,
    explanation: String,
    difficulty: {
        type: String,
        enum: ['basic', 'intermediate', 'advanced'],
        default: 'intermediate'
    },
    bloomLevel: String,
    primaryParameter: String,
    concept: String,
    questionType: { type: String, enum: ['recall', 'transfer', 'trap', 'diagnostic'], default: 'diagnostic' }
});

// Schema for student answers
const answerSchema = new mongoose.Schema({
    questionId: String,
    answer: String,
    isCorrect: Boolean,
    confidence: Number, // 1-5
    timeSpent: Number, // seconds
    timestamp: { type: Date, default: Date.now }
});

// --- STAGE SPECIFIC SCHEMAS ---

const profileSchema = new mongoose.Schema({
    learningStyle: { type: String, enum: ['visual', 'auditory', 'kinesthetic', 'reading'], default: 'visual' },
    helpPreference: { type: String, enum: ['hints', 'examples', 'explanation'], default: 'examples' },
    emotionalState: { type: String, enum: ['confident', 'neutral', 'anxious'], default: 'neutral' },
    priorKnowledge: { type: String, enum: ['none', 'some', 'moderate', 'strong'], default: 'some' },
    motivation: { type: String, enum: ['exam', 'curiosity', 'grades', 'mastery'], default: 'mastery' },
    completedAt: Date
}, { _id: false });

const skillVectorSchema = new mongoose.Schema({
    // Cognitive (Bloom-based) - 6
    recall: { type: Number, default: 0 },
    comprehension: { type: Number, default: 0 },
    procedureExecution: { type: Number, default: 0 },
    decomposition: { type: Number, default: 0 },
    judgement: { type: Number, default: 0 },
    creativityTransfer: { type: Number, default: 0 },

    // Performance & Representation - 10
    conceptualUnderstanding: { type: Number, default: 0 },
    proceduralFluency: { type: Number, default: 0 },
    problemSolving: { type: Number, default: 0 },
    criticalThinking: { type: Number, default: 0 },
    misconceptionDetection: { type: Number, default: 0 },
    carelessErrorResilience: { type: Number, default: 0 },
    multiRepresentation: { type: Number, default: 0 },
    explanationQuality: { type: Number, default: 0 },
    interpretation: { type: Number, default: 0 },
    precisionNotation: { type: Number, default: 0 },

    // Meta-skills - 4
    confidenceCalibration: { type: Number, default: 0 },
    timeEfficiency: { type: Number, default: 0 },
    transferNovelContexts: { type: Number, default: 0 },
    reflection: { type: Number, default: 0 }
}, { _id: false });

const gapAnalysisSchema = new mongoose.Schema({
    conceptualGaps: [{
        concept: String,
        severity: { type: String, enum: ['minor', 'moderate', 'major'] },
        description: String,
        relatedQuestions: [String]
    }],
    carelessErrors: [{
        pattern: String,
        frequency: Number,
        description: String
    }],
    prerequisiteGaps: [{
        topic: String,
        importance: { type: String, enum: ['optional', 'recommended', 'critical'] }
    }],
    emotionalFactors: [{
        factor: String,
        impact: String,
        recommendation: String
    }],
    prioritizedInterventions: [{
        intervention: String,
        priority: Number,
        estimatedTime: Number
    }],
    aiInsights: String,
    analyzedAt: { type: Date, default: Date.now }
}, { _id: false });

const learningPathSchema = new mongoose.Schema({
    sessions: [{
        sessionNumber: Number,
        title: String,
        objective: String,
        focusParameters: [String],
        activities: [{
            type: { type: String, enum: ['watch', 'read', 'practice', 'quiz', 'interact'] },
            description: String,
            duration: Number // minutes
        }],
        resources: [{
            type: { type: String, default: 'video' },
            title: String,
            url: String,
            searchQuery: String,
            platform: { type: String, default: 'YouTube' }
        }],
        homework: String,
        completed: { type: Boolean, default: false },
        completedAt: Date
    }],
    spacedReviews: [{
        day: Number, // 2, 4, 7
        scheduledFor: Date,
        completed: { type: Boolean, default: false }
    }],
    estimatedTotalMinutes: Number,
    generatedAt: { type: Date, default: Date.now }
}, { _id: false });

const retentionCheckSchema = new mongoose.Schema({
    day: Number,
    questions: [questionSchema],
    answers: [answerSchema],
    score: Number,
    decayRate: Number,
    extraPracticeTriggered: { type: Boolean, default: false },
    completedAt: Date
}, { _id: false });

const masteryTestSchema = new mongoose.Schema({
    questions: [questionSchema],
    answers: [answerSchema],
    score: Number,
    improvement: Number, // score difference vs diagnostic
    predictedExamScore: Number,
    remainingGaps: [String],
    completedAt: Date
}, { _id: false });

const reflectionSchema = new mongoose.Schema({
    answers: [{
        question: String,
        answer: String
    }],
    qualityScore: Number,
    aiInsights: String,
    completedAt: Date
}, { _id: false });

const sessionGamificationSchema = new mongoose.Schema({
    xpEarned: { type: Number, default: 0 },
    badges: [String],
    levelUp: { type: Boolean, default: false },
    levelReached: Number
}, { _id: false });

// --- MAIN SCHEMA ---

const learningSessionSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true
    },
    topic: {
        type: String,
        required: true
    },
    stage: {
        type: Number,
        enum: [1, 2, 3, 4, 5, 6, 7],
        default: 1
    },
    status: {
        type: String,
        enum: ['profile', 'diagnostic', 'analyzing', 'learning', 'retention', 'mastery', 'reflection', 'completed'],
        default: 'profile'
    },

    profile: profileSchema,
    skillVector: skillVectorSchema,
    diagnosticTest: {
        questions: [questionSchema],
        answers: [answerSchema],
        score: { type: Number, default: 0 },
        currentDifficulty: { type: String, default: 'intermediate' },
        stoppedEarly: { type: Boolean, default: false },
        completedAt: Date
    },
    gapAnalysis: gapAnalysisSchema,
    learningPath: learningPathSchema,
    retentionChecks: [retentionCheckSchema],
    masteryTest: masteryTestSchema,
    reflections: reflectionSchema,
    gamification: sessionGamificationSchema,

    pdfReportUrl: String,

    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

// Update timestamp on save
learningSessionSchema.pre('save', function (next) {
    this.updatedAt = new Date();
    next();
});

module.exports = mongoose.model('LearningSession', learningSessionSchema);
