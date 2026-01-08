const mongoose = require('mongoose');

// Reaction schema for emoji reactions
const reactionSchema = new mongoose.Schema({
    emoji: { type: String, required: true },
    userType: { type: String, enum: ['Student', 'Teacher'], required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, refPath: 'reactions.userType', required: true },
    createdAt: { type: Date, default: Date.now }
}, { _id: false });

// Read receipt schema
const readBySchema = new mongoose.Schema({
    userType: { type: String, enum: ['Student', 'Teacher'], required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, refPath: 'readBy.userType', required: true },
    readAt: { type: Date, default: Date.now }
}, { _id: false });

const messageSchema = new mongoose.Schema({
    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ChatGroup',
        required: true,
        index: true
    },
    // Sender information
    senderType: {
        type: String,
        enum: ['Student', 'Teacher'],
        required: true
    },
    senderId: {
        type: mongoose.Schema.Types.ObjectId,
        refPath: 'senderType',
        required: true
    },
    // Message content
    content: {
        type: String,
        required: true,
        maxlength: 4000
    },
    // Message type
    messageType: {
        type: String,
        enum: ['text', 'announcement', 'assignment', 'material', 'image', 'file', 'question', 'resource'],
        default: 'text'
    },
    // Attachments (for images/files)
    attachments: [{
        type: { type: String, enum: ['image', 'file', 'link'] },
        url: String,
        fileName: String,
        fileSize: Number,
        mimeType: String
    }],
    // Reference to related entities (assignment, material, etc.)
    relatedEntity: {
        entityType: { type: String, enum: ['Assignment', 'StudyMaterial', 'Quiz', 'Event'] },
        entityId: { type: mongoose.Schema.Types.ObjectId }
    },
    // Reply / Threading
    replyTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message' // For simple inline replies
    },
    threadId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message', // The parent message of the thread
        index: true
    },
    replyCount: {
        type: Number,
        default: 0
    },
    lastReplyAt: {
        type: Date
    },
    // Reactions (emoji reactions)
    reactions: [reactionSchema],
    // Read receipts
    readBy: [readBySchema],
    // Mentions (@username)
    mentions: [{
        userType: { type: String, enum: ['Student', 'Teacher'] },
        userId: { type: mongoose.Schema.Types.ObjectId }
    }],
    // Message status
    isPinned: {
        type: Boolean,
        default: false
    },
    isEdited: {
        type: Boolean,
        default: false
    },
    editedAt: {
        type: Date
    },
    isDeleted: {
        type: Boolean,
        default: false
    },
    deletedAt: {
        type: Date
    },
    deletedBy: {
        userType: { type: String, enum: ['Student', 'Teacher'] },
        userId: { type: mongoose.Schema.Types.ObjectId }
    }
}, {
    timestamps: true
});

// Compound indexes for efficient queries
messageSchema.index({ groupId: 1, createdAt: -1 });
messageSchema.index({ groupId: 1, isPinned: 1 });
messageSchema.index({ senderId: 1, senderType: 1 });
messageSchema.index({ 'mentions.userId': 1 });

// Virtual for reaction count
messageSchema.virtual('reactionCount').get(function () {
    return this.reactions.length;
});

// Virtual for read count
messageSchema.virtual('readCount').get(function () {
    return this.readBy.length;
});

// Method to add reaction
messageSchema.methods.addReaction = function (userId, userType, emoji) {
    const existingIndex = this.reactions.findIndex(
        r => r.userId.toString() === userId.toString() && r.emoji === emoji
    );

    if (existingIndex > -1) {
        // Remove if already reacted with same emoji
        this.reactions.splice(existingIndex, 1);
    } else {
        // Add new reaction
        this.reactions.push({ userId, userType, emoji });
    }
    return this.save();
};

// Method to mark as read
messageSchema.methods.markAsRead = function (userId, userType) {
    const alreadyRead = this.readBy.some(r => r.userId.toString() === userId.toString());
    if (!alreadyRead) {
        this.readBy.push({ userId, userType });
        return this.save();
    }
    return Promise.resolve(this);
};

// Static method to get messages with pagination
messageSchema.statics.getMessages = async function (groupId, options = {}) {
    const { page = 1, limit = 50, before, after, threadId } = options;

    const query = { groupId, isDeleted: false };

    // Thread filtering
    if (threadId) {
        query.threadId = threadId;
    } else {
        // By default, only show top-level messages (not part of a thread)
        // Unless we want a "stream" view, but typical thread UI separates them.
        query.threadId = { $exists: false };
    }

    if (before) {
        query.createdAt = { $lt: new Date(before) };
    }
    if (after) {
        query.createdAt = { ...query.createdAt, $gt: new Date(after) };
    }

    const messages = await this.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('senderId', 'name email')
        .populate('replyTo', 'content senderId senderType')
        .lean();

    return messages.reverse(); // Return in chronological order
};

module.exports = mongoose.model('Message', messageSchema);
