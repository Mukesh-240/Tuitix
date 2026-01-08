const mongoose = require('mongoose');

// ============================================================================
// PYQ (Previous Year Question) Schema
// ============================================================================
const pyqQuestionSchema = new mongoose.Schema({
    text: { type: String, required: true },
    year: { type: Number, required: true },
    exam: {
        type: String,
        enum: ['jee-main', 'jee-advanced', 'neet', 'aiims', 'bitsat'],
        required: true
    },

    // Question details
    type: { type: String, enum: ['mcq', 'msq', 'numerical', 'assertion-reason'], default: 'mcq' },
    options: [String],
    correctAnswer: mongoose.Schema.Types.Mixed,

    // Solution
    solution: String,
    solutionSteps: [String],

    // Source tracking
    sourceUrl: String,
    sourceSite: { type: String, enum: ['examside', 'sathee', 'other'] },

    // Categorization
    subject: { type: String, enum: ['physics', 'chemistry', 'mathematics', 'biology'] },
    chapter: String,
    subtopic: String,

    // Difficulty and importance
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    frequency: { type: Number, default: 1 }, // How often this type appears

    // Metadata
    hasImage: { type: Boolean, default: false },
    imageUrl: String
});

// ============================================================================
// PYQ CACHE SCHEMA - For efficient RAG retrieval
// ============================================================================
const pyqCacheSchema = new mongoose.Schema({
    // Search/cache key
    topic: { type: String, required: true, index: true },
    normalizedTopic: { type: String, index: true }, // Lowercase, trimmed for matching

    // Target exam(s)
    exams: [{
        type: String,
        enum: ['jee-main', 'jee-advanced', 'neet', 'aiims', 'bitsat']
    }],

    // Cached questions
    questions: [pyqQuestionSchema],
    totalQuestions: { type: Number, default: 0 },

    // Year range covered
    yearRange: {
        from: Number,
        to: Number
    },

    // Source sites scraped
    sourcesSscraped: [{
        site: String,
        url: String,
        scrapedAt: Date,
        questionsFound: Number
    }],

    // Cache management
    scrapedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    isStale: { type: Boolean, default: false },

    // Statistics
    stats: {
        byYear: mongoose.Schema.Types.Mixed, // { 2023: 5, 2022: 8, ... }
        byExam: mongoose.Schema.Types.Mixed, // { 'jee-main': 10, 'neet': 5, ... }
        byDifficulty: mongoose.Schema.Types.Mixed // { easy: 3, medium: 7, hard: 5 }
    }
});

// Set default expiry to 7 days
pyqCacheSchema.pre('save', function (next) {
    if (!this.expiresAt) {
        this.expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    }
    this.normalizedTopic = this.topic.toLowerCase().trim();
    this.totalQuestions = this.questions.length;
    next();
});

// Index for efficient cache lookups
pyqCacheSchema.index({ normalizedTopic: 1, exams: 1 });
pyqCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index

// ============================================================================
// NOTES REFERENCE CACHE SCHEMA - For askiitians, cleariitmedical references
// ============================================================================
const notesReferenceSchema = new mongoose.Schema({
    topic: { type: String, required: true, index: true },
    normalizedTopic: String,

    // Scraped content
    references: [{
        source: { type: String, enum: ['askiitians', 'cleariitmedical', 'other'] },
        url: String,
        title: String,
        content: String, // Main text content
        formulas: [{
            name: String,
            latex: String,
            context: String
        }],
        keyPoints: [String],
        scrapedAt: Date
    }],

    // Cache management
    scrapedAt: { type: Date, default: Date.now },
    expiresAt: Date,

    // Subject categorization
    subject: String,
    chapter: String
});

notesReferenceSchema.pre('save', function (next) {
    if (!this.expiresAt) {
        this.expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14 days
    }
    this.normalizedTopic = this.topic.toLowerCase().trim();
    next();
});

notesReferenceSchema.index({ normalizedTopic: 1 });
notesReferenceSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const PYQCache = mongoose.model('PYQCache', pyqCacheSchema);
const NotesReference = mongoose.model('NotesReference', notesReferenceSchema);

module.exports = { PYQCache, NotesReference };
