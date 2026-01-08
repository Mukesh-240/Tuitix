const mongoose = require('mongoose');

// Member schema for group participants
const memberSchema = new mongoose.Schema({
    odType: {
        type: String,
        enum: ['Student', 'Teacher'],
        required: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        refPath: 'members.userType',
        required: true
    },
    role: {
        type: String,
        enum: ['admin', 'member'],
        default: 'member'
    },
    isMuted: {
        type: Boolean,
        default: false
    },
    mutedUntil: {
        type: Date
    },
    mutedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Teacher'
    },
    joinedAt: {
        type: Date,
        default: Date.now
    },
    lastSeen: {
        type: Date
    }
}, { _id: false });

const chatGroupSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    description: {
        type: String,
        maxlength: 500
    },
    groupIcon: {
        type: String // URL to group icon
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Teacher',
        required: true
    },
    // Class association (optional - can have class-specific groups)
    classId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Class'
    },
    members: [memberSchema],
    // Pinned messages (teacher can pin important announcements)
    pinnedMessages: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message'
    }],
    // Group settings
    settings: {
        onlyAdminCanPost: { type: Boolean, default: false },
        onlyAdminCanEditInfo: { type: Boolean, default: true },
        allowReactions: { type: Boolean, default: true },
        allowReplies: { type: Boolean, default: true }
    },
    // Message count for quick stats
    messageCount: {
        type: Number,
        default: 0
    },
    lastMessage: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message'
    },
    lastActivity: {
        type: Date,
        default: Date.now
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// Indexes for performance
chatGroupSchema.index({ createdBy: 1 });
chatGroupSchema.index({ classId: 1 });
chatGroupSchema.index({ 'members.userId': 1 });
chatGroupSchema.index({ lastActivity: -1 });

// Virtual for member count
chatGroupSchema.virtual('memberCount').get(function () {
    return this.members.length;
});

// Method to check if user is admin
chatGroupSchema.methods.isAdmin = function (userId) {
    const member = this.members.find(m => m.userId.toString() === userId.toString());
    return member && member.role === 'admin';
};

// Method to check if user is muted
chatGroupSchema.methods.isMemberMuted = function (userId) {
    const member = this.members.find(m => m.userId.toString() === userId.toString());
    if (!member) return false;
    if (!member.isMuted) return false;
    if (member.mutedUntil && new Date() > member.mutedUntil) {
        return false; // Mute expired
    }
    return true;
};

// Method to check if user is member
chatGroupSchema.methods.isMember = function (userId) {
    return this.members.some(m => m.userId.toString() === userId.toString());
};

module.exports = mongoose.model('ChatGroup', chatGroupSchema);
