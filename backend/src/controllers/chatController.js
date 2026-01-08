const ChatGroup = require('../models/ChatGroup');
const Message = require('../models/Message');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');

// ============================================================================
// GROUP MANAGEMENT
// ============================================================================

/**
 * Create a new chat group (Teacher only)
 */
const createGroup = async (req, res) => {
    try {
        const { name, description, classId, memberIds } = req.body;
        const teacherId = req.teacher.id;

        // Create the group with teacher as admin
        const group = await ChatGroup.create({
            name,
            description,
            classId,
            createdBy: teacherId,
            members: [
                { odType: 'Teacher', userId: teacherId, role: 'admin' }
            ]
        });

        // Add students as members if provided
        if (memberIds && memberIds.length > 0) {
            for (const studentId of memberIds) {
                group.members.push({
                    odType: 'Student',
                    userId: studentId,
                    role: 'member'
                });
            }
            await group.save();
        }

        res.status(201).json({
            success: true,
            group: {
                _id: group._id,
                name: group.name,
                description: group.description,
                memberCount: group.members.length,
                createdAt: group.createdAt
            }
        });
    } catch (error) {
        console.error('[Chat] Create group error:', error);
        res.status(500).json({ message: 'Failed to create group' });
    }
};

/**
 * Get all groups for current user
 */
const getGroups = async (req, res) => {
    try {
        const userId = req.teacher?.id || req.student?.id;
        const userType = req.teacher ? 'Teacher' : 'Student';

        const groups = await ChatGroup.find({
            'members.userId': userId,
            isActive: true
        })
            .populate('lastMessage')
            .populate('createdBy', 'name')
            .sort({ lastActivity: -1 })
            .lean();

        // Format response with unread counts
        const formattedGroups = groups.map(g => ({
            _id: g._id,
            name: g.name,
            description: g.description,
            memberCount: g.members.length,
            lastMessage: g.lastMessage ? {
                content: g.lastMessage.isDeleted ? 'Message deleted' : g.lastMessage.content,
                createdAt: g.lastMessage.createdAt
            } : null,
            lastActivity: g.lastActivity,
            isAdmin: g.members.find(m => m.userId.toString() === userId.toString())?.role === 'admin'
        }));

        res.json({ groups: formattedGroups });
    } catch (error) {
        console.error('[Chat] Get groups error:', error);
        res.status(500).json({ message: 'Failed to get groups' });
    }
};

/**
 * Get group details
 */
const getGroupDetails = async (req, res) => {
    try {
        const { groupId } = req.params;
        const userId = req.teacher?.id || req.student?.id;

        const group = await ChatGroup.findById(groupId)
            .populate('members.userId', 'name email')
            .populate('pinnedMessages')
            .populate('createdBy', 'name')
            .lean();

        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        // Check membership
        const isMember = group.members.some(m => m.userId._id.toString() === userId.toString());
        if (!isMember) {
            return res.status(403).json({ message: 'Not a member of this group' });
        }

        res.json({ group });
    } catch (error) {
        console.error('[Chat] Get group details error:', error);
        res.status(500).json({ message: 'Failed to get group details' });
    }
};

/**
 * Add members to group (Teacher only)
 */
const addMembers = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { memberIds } = req.body;
        const teacherId = req.teacher.id;

        const group = await ChatGroup.findById(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (!group.isAdmin(teacherId)) {
            return res.status(403).json({ message: 'Only admins can add members' });
        }

        for (const studentId of memberIds) {
            if (!group.isMember(studentId)) {
                group.members.push({
                    odType: 'Student',
                    userId: studentId,
                    role: 'member'
                });
            }
        }

        await group.save();
        res.json({ success: true, memberCount: group.members.length });
    } catch (error) {
        console.error('[Chat] Add members error:', error);
        res.status(500).json({ message: 'Failed to add members' });
    }
};

/**
 * Remove member from group (Teacher only)
 */
const removeMember = async (req, res) => {
    try {
        const { groupId, memberId } = req.params;
        const teacherId = req.teacher.id;

        const group = await ChatGroup.findById(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (!group.isAdmin(teacherId)) {
            return res.status(403).json({ message: 'Only admins can remove members' });
        }

        group.members = group.members.filter(m => m.userId.toString() !== memberId);
        await group.save();

        res.json({ success: true, memberCount: group.members.length });
    } catch (error) {
        console.error('[Chat] Remove member error:', error);
        res.status(500).json({ message: 'Failed to remove member' });
    }
};

// ============================================================================
// MUTE CONTROLS (Teacher only)
// ============================================================================

/**
 * Toggle mute for a student
 */
const toggleMute = async (req, res) => {
    try {
        const { groupId, memberId } = req.params;
        const { duration } = req.body; // Duration in minutes, null for permanent
        const teacherId = req.teacher.id;

        const group = await ChatGroup.findById(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (!group.isAdmin(teacherId)) {
            return res.status(403).json({ message: 'Only admins can mute members' });
        }

        const member = group.members.find(m => m.userId.toString() === memberId);
        if (!member) {
            return res.status(404).json({ message: 'Member not found in group' });
        }

        // Toggle mute
        member.isMuted = !member.isMuted;
        if (member.isMuted) {
            member.mutedBy = teacherId;
            if (duration) {
                member.mutedUntil = new Date(Date.now() + duration * 60 * 1000);
            } else {
                member.mutedUntil = null; // Permanent until unmuted
            }
        } else {
            member.mutedBy = null;
            member.mutedUntil = null;
        }

        await group.save();

        res.json({
            success: true,
            isMuted: member.isMuted,
            mutedUntil: member.mutedUntil
        });
    } catch (error) {
        console.error('[Chat] Toggle mute error:', error);
        res.status(500).json({ message: 'Failed to toggle mute' });
    }
};

// ============================================================================
// MESSAGES
// ============================================================================

/**
 * Get messages for a group (paginated)
 */
const getMessages = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { page = 1, limit = 50, before, threadId } = req.query; // Added threadId
        const userId = req.teacher?.id || req.student?.id;

        const group = await ChatGroup.findById(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (!group.isMember(userId)) {
            return res.status(403).json({ message: 'Not a member of this group' });
        }

        const messages = await Message.getMessages(groupId, {
            page: parseInt(page),
            limit: parseInt(limit),
            before,
            threadId // Pass threadId to model
        });

        // Get sender details
        // Get sender details
        const populatedMessages = await Promise.all(messages.map(async (msg) => {
            // Optimized: msg.senderId might already be populated by Message.getMessages
            let senderName = 'Unknown';
            let senderId = msg.senderId;

            if (msg.senderId && msg.senderId.name) {
                // Already populated
                senderName = msg.senderId.name;
                senderId = msg.senderId._id;
            } else {
                // Fallback fetch (if not populated)
                let sender;
                if (msg.senderType === 'Teacher') {
                    sender = await Teacher.findById(msg.senderId).select('name').lean();
                } else {
                    sender = await Student.findById(msg.senderId).select('name').lean();
                }
                if (sender) senderName = sender.name;
            }

            return {
                ...msg,
                sender: {
                    _id: senderId,
                    name: senderName,
                    type: msg.senderType
                }
            };
        }));

        res.json({ messages: populatedMessages });
    } catch (error) {
        console.error('[Chat] Get messages error:', error);
        res.status(500).json({ message: 'Failed to get messages' });
    }
};

/**
 * Send a message (REST fallback, primarily use Socket.io)
 */
const sendMessage = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { content, messageType = 'text', replyTo, attachments, threadId } = req.body; // Added threadId
        const userId = req.teacher?.id || req.student?.id;
        const userType = req.teacher ? 'Teacher' : 'Student';

        const group = await ChatGroup.findById(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (!group.isMember(userId)) {
            return res.status(403).json({ message: 'Not a member of this group' });
        }

        // Check if muted (students only)
        if (userType === 'Student' && group.isMemberMuted(userId)) {
            return res.status(403).json({ message: 'You are muted in this group' });
        }

        // Check if only admin can post
        if (group.settings.onlyAdminCanPost && !group.isAdmin(userId)) {
            return res.status(403).json({ message: 'Only admins can post in this group' });
        }

        const messageData = {
            groupId,
            senderType: userType,
            senderId: userId,
            content,
            messageType,
            replyTo,
            attachments
        };

        if (threadId) {
            messageData.threadId = threadId;

            // Update parent message reply count and last reply time
            await Message.findByIdAndUpdate(threadId, {
                $inc: { replyCount: 1 },
                $set: { lastReplyAt: new Date() }
            });
        }

        const message = await Message.create(messageData);

        // Update group stats (only for top-level messages)
        if (!threadId) {
            group.messageCount += 1;
            group.lastMessage = message._id;
            group.lastActivity = new Date();
            await group.save();
        }

        // Get sender info
        let sender;
        if (userType === 'Teacher') {
            sender = await Teacher.findById(userId).select('name').lean();
        } else {
            sender = await Student.findById(userId).select('name').lean();
        }

        const messageWithSender = {
            ...message.toObject(),
            sender: { name: sender?.name, type: userType }
        };

        res.status(201).json({ message: messageWithSender });
    } catch (error) {
        console.error('[Chat] Send message error:', error);
        res.status(500).json({ message: 'Failed to send message' });
    }
};

/**
 * Delete a message
 */
const deleteMessage = async (req, res) => {
    try {
        const { groupId, messageId } = req.params;
        const userId = req.teacher?.id || req.student?.id;
        const userType = req.teacher ? 'Teacher' : 'Student';

        const group = await ChatGroup.findById(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        const message = await Message.findById(messageId);
        if (!message) {
            return res.status(404).json({ message: 'Message not found' });
        }

        // Check permission: sender can delete their own, admin can delete any
        const isOwner = message.senderId.toString() === userId.toString();
        const isAdmin = group.isAdmin(userId);

        if (!isOwner && !isAdmin) {
            return res.status(403).json({ message: 'Cannot delete this message' });
        }

        // Soft delete
        message.isDeleted = true;
        message.deletedAt = new Date();
        message.deletedBy = { userType, userId };
        await message.save();

        res.json({ success: true });
    } catch (error) {
        console.error('[Chat] Delete message error:', error);
        res.status(500).json({ message: 'Failed to delete message' });
    }
};

/**
 * Pin/unpin a message (Teacher only)
 */
const togglePinMessage = async (req, res) => {
    try {
        const { groupId, messageId } = req.params;
        const teacherId = req.teacher.id;

        const group = await ChatGroup.findById(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (!group.isAdmin(teacherId)) {
            return res.status(403).json({ message: 'Only admins can pin messages' });
        }

        const message = await Message.findById(messageId);
        if (!message) {
            return res.status(404).json({ message: 'Message not found' });
        }

        // Toggle pin
        message.isPinned = !message.isPinned;
        await message.save();

        // Update group's pinned messages array
        if (message.isPinned) {
            if (!group.pinnedMessages.includes(messageId)) {
                group.pinnedMessages.push(messageId);
            }
        } else {
            group.pinnedMessages = group.pinnedMessages.filter(
                id => id.toString() !== messageId
            );
        }
        await group.save();

        res.json({ success: true, isPinned: message.isPinned });
    } catch (error) {
        console.error('[Chat] Toggle pin error:', error);
        res.status(500).json({ message: 'Failed to toggle pin' });
    }
};

/**
 * Add reaction to message
 */
const addReaction = async (req, res) => {
    try {
        const { groupId, messageId } = req.params;
        const { emoji } = req.body;
        const userId = req.teacher?.id || req.student?.id;
        const userType = req.teacher ? 'Teacher' : 'Student';

        const group = await ChatGroup.findById(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (!group.settings.allowReactions) {
            return res.status(403).json({ message: 'Reactions are disabled in this group' });
        }

        const message = await Message.findById(messageId);
        if (!message) {
            return res.status(404).json({ message: 'Message not found' });
        }

        await message.addReaction(userId, userType, emoji);

        res.json({ success: true, reactions: message.reactions });
    } catch (error) {
        console.error('[Chat] Add reaction error:', error);
        res.status(500).json({ message: 'Failed to add reaction' });
    }
};

/**
 * Get pinned messages
 */
const getPinnedMessages = async (req, res) => {
    try {
        const { groupId } = req.params;
        const userId = req.teacher?.id || req.student?.id;

        const group = await ChatGroup.findById(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (!group.isMember(userId)) {
            return res.status(403).json({ message: 'Not a member of this group' });
        }

        const pinnedMessages = await Message.find({
            _id: { $in: group.pinnedMessages },
            isDeleted: false
        }).sort({ createdAt: -1 }).lean();

        res.json({ pinnedMessages });
    } catch (error) {
        console.error('[Chat] Get pinned messages error:', error);
        res.status(500).json({ message: 'Failed to get pinned messages' });
    }
};

module.exports = {
    createGroup,
    getGroups,
    getGroupDetails,
    addMembers,
    removeMember,
    toggleMute,
    getMessages,
    sendMessage,
    deleteMessage,
    togglePinMessage,
    addReaction,
    getPinnedMessages
};
