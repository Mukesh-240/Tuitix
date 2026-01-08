const mongoose = require('mongoose');

// Schema for individual class sessions
const classSessionSchema = new mongoose.Schema({
    classNumber: { type: Number, required: true },
    title: { type: String, required: true },
    duration: { type: String, default: '45 minutes' },
    objectives: [{ type: String }],
    topics: [{ type: String }],
    activities: [{
        type: { type: String, enum: ['lecture', 'discussion', 'activity', 'practice', 'lab', 'project'] },
        description: { type: String },
        duration: { type: String }
    }],
    resources: [{
        type: { type: String, enum: ['video', 'worksheet', 'simulation', 'reading', 'quiz', 'other'] },
        title: { type: String },
        description: { type: String },
        searchQuery: { type: String } // For dynamic resource linking
    }],
    homework: { type: String },
    teacherNotes: { type: String }
}, { _id: false });

// Schema for assessments
const assessmentSchema = new mongoose.Schema({
    title: { type: String, required: true },
    type: { type: String, enum: ['quiz', 'test', 'project', 'presentation', 'homework', 'classwork'] },
    afterClass: { type: Number }, // After which class number
    topics: [{ type: String }],
    description: { type: String },
    suggestedQuestions: [{ type: String }]
}, { _id: false });

// Schema for calendar events
const calendarEventSchema = new mongoose.Schema({
    classNumber: { type: Number },
    date: { type: Date },
    startTime: { type: String },
    endTime: { type: String },
    eventId: { type: String } // External calendar event ID
}, { _id: false });

// Main Lesson Plan Schema
const lessonPlanSchema = new mongoose.Schema({
    teacherId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Teacher',
        required: true
    },
    // Basic Info
    topic: { type: String, required: true },
    subject: {
        type: String,
        enum: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'History', 'Geography', 'Computer Science', 'Economics', 'Other'],
        required: true
    },
    grade: { type: String, required: true },
    customInstructions: { type: String },

    // Planning Parameters
    parameters: {
        numberOfClasses: { type: Number, default: 5, min: 1, max: 20 },
        depth: { type: Number, default: 3, min: 1, max: 5 }, // 1=basic, 5=advanced
        pace: { type: Number, default: 3, min: 1, max: 5 }, // 1=slow, 5=fast
        assessmentFrequency: { type: Number, default: 3, min: 1, max: 5 } // 1=minimal, 5=every class
    },

    // Additional Inputs
    resourceTypes: [{
        type: String,
        enum: ['Videos', 'Simulations', 'Worksheets', 'Readings', 'Interactive', 'Labs', 'Projects']
    }],
    subtopics: [{ type: String }],
    constraints: { type: String },

    // Generated Content
    overview: { type: String },
    learningOutcomes: [{ type: String }],
    classes: [classSessionSchema],
    assessments: [assessmentSchema],

    // Calendar Integration
    calendarEvents: [calendarEventSchema],
    scheduleConfig: {
        startDate: { type: Date },
        daysOfWeek: [{ type: Number }], // 0=Sunday, 1=Monday, etc.
        defaultTime: { type: String }
    },

    // Metadata
    status: {
        type: String,
        enum: ['draft', 'confirmed', 'in_progress', 'completed'],
        default: 'draft'
    },
    generatedAt: { type: Date },
    confirmedAt: { type: Date }
}, {
    timestamps: true
});

// Indexes
lessonPlanSchema.index({ teacherId: 1, createdAt: -1 });
lessonPlanSchema.index({ teacherId: 1, status: 1 });
lessonPlanSchema.index({ subject: 1, grade: 1 });

module.exports = mongoose.model('LessonPlan', lessonPlanSchema);
