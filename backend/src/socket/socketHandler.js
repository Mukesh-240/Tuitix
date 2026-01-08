const jwt = require('jsonwebtoken');
const Message = require('../models/Message');
const ChatGroup = require('../models/ChatGroup');
const Teacher = require('../models/Teacher');
const Student = require('../models/Student');

// Store online users
const onlineUsers = new Map(); // Map<groupId, Set<{socketId, userId, userType, name}>>
const userSockets = new Map(); // Map<socketId, {userId, userType, groupIds}>

/**
 * Initialize Socket.io handler
 */
function initializeSocket(io) {
    // Middleware for authentication
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth.token;
            if (!token) {
                return next(new Error('Authentication required'));
            }

            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            // Determine user type and fetch user
            if (decoded.role === 'teacher') {
                const teacher = await Teacher.findById(decoded.id).select('name email');
                if (!teacher) return next(new Error('Teacher not found'));
                socket.user = { id: decoded.id, type: 'Teacher', name: teacher.name };
            } else {
                const student = await Student.findById(decoded.id).select('name email');
                if (!student) return next(new Error('Student not found'));
                socket.user = { id: decoded.id, type: 'Student', name: student.name };
            }

            next();
        } catch (error) {
            console.error('[Socket] Auth error:', error.message);
            next(new Error('Invalid token'));
        }
    });

    io.on('connection', (socket) => {
        console.log(`[Socket] User connected: ${socket.user.name} (${socket.user.type})`);

        // Track user socket
        userSockets.set(socket.id, {
            userId: socket.user.id,
            userType: socket.user.type,
            name: socket.user.name,
            groupIds: new Set()
        });

        // ========================================
        // JOIN GROUP
        // ========================================
        socket.on('join_group', async (groupId) => {
            try {
                const group = await ChatGroup.findById(groupId);
                if (!group || !group.isMember(socket.user.id)) {
                    socket.emit('error', { message: 'Cannot join this group' });
                    return;
                }

                socket.join(groupId);

                // Track in online users
                if (!onlineUsers.has(groupId)) {
                    onlineUsers.set(groupId, new Set());
                }
                onlineUsers.get(groupId).add({
                    socketId: socket.id,
                    userId: socket.user.id,
                    userType: socket.user.type,
                    name: socket.user.name
                });

                // Track group for this socket
                userSockets.get(socket.id)?.groupIds.add(groupId);

                // Update last seen
                const member = group.members.find(m => m.userId.toString() === socket.user.id);
                if (member) {
                    member.lastSeen = new Date();
                    await group.save();
                }

                // Broadcast online users to group
                const groupUsers = Array.from(onlineUsers.get(groupId) || []);
                io.to(groupId).emit('online_users', groupUsers);

                console.log(`[Socket] ${socket.user.name} joined group ${groupId}`);
            } catch (error) {
                console.error('[Socket] Join group error:', error);
                socket.emit('error', { message: 'Failed to join group' });
            }
        });

        // ========================================
        // LEAVE GROUP
        // ========================================
        socket.on('leave_group', (groupId) => {
            socket.leave(groupId);

            // Remove from online users
            const groupOnline = onlineUsers.get(groupId);
            if (groupOnline) {
                for (const user of groupOnline) {
                    if (user.socketId === socket.id) {
                        groupOnline.delete(user);
                        break;
                    }
                }
                io.to(groupId).emit('online_users', Array.from(groupOnline));
            }

            userSockets.get(socket.id)?.groupIds.delete(groupId);
            console.log(`[Socket] ${socket.user.name} left group ${groupId}`);
        });

        // ========================================
        // SEND MESSAGE
        // ========================================
        socket.on('send_message', async (data, callback) => {
            try {
                const { groupId, content, messageType = 'text', replyTo, attachments } = data;

                const group = await ChatGroup.findById(groupId);
                if (!group) {
                    if (callback) callback({ error: 'Group not found' });
                    socket.emit('error', { message: 'Group not found' });
                    return;
                }

                // Check if user is muted
                if (socket.user.type === 'Student' && group.isMemberMuted(socket.user.id)) {
                    if (callback) callback({ error: 'You are muted' });
                    socket.emit('error', { message: 'You are muted in this group' });
                    return;
                }

                // Check if only admin can post
                if (group.settings.onlyAdminCanPost && !group.isAdmin(socket.user.id)) {
                    if (callback) callback({ error: 'Only admins can post' });
                    socket.emit('error', { message: 'Only admins can post in this group' });
                    return;
                }

                // Create message
                const message = await Message.create({
                    groupId,
                    senderType: socket.user.type,
                    senderId: socket.user.id,
                    content,
                    messageType,
                    replyTo,
                    attachments
                });

                // Update group
                group.messageCount += 1;
                group.lastMessage = message._id;
                group.lastActivity = new Date();
                await group.save();

                // Prepare message with sender info
                const messageWithSender = {
                    _id: message._id,
                    groupId: message.groupId,
                    content: message.content,
                    messageType: message.messageType,
                    replyTo: message.replyTo,
                    attachments: message.attachments,
                    reactions: message.reactions,
                    isPinned: message.isPinned,
                    createdAt: message.createdAt,
                    sender: {
                        _id: socket.user.id,
                        name: socket.user.name,
                        type: socket.user.type
                    }
                };

                // Broadcast to all group members
                socket.to(groupId).emit('new_message', messageWithSender);

                // Acknowledge sender with success and data
                if (callback) callback({ status: 'ok', message: messageWithSender });

                console.log(`[Socket] Message sent in ${groupId} by ${socket.user.name}`);
            } catch (error) {
                console.error('[Socket] Send message error:', error);
                if (callback) callback({ error: 'Failed to send message' });
                socket.emit('error', { message: 'Failed to send message' });
            }
        });

        // ========================================
        // TYPING INDICATOR
        // ========================================
        socket.on('typing_start', (groupId) => {
            socket.to(groupId).emit('user_typing', {
                userId: socket.user.id,
                name: socket.user.name,
                isTyping: true
            });
        });

        socket.on('typing_stop', (groupId) => {
            socket.to(groupId).emit('user_typing', {
                userId: socket.user.id,
                name: socket.user.name,
                isTyping: false
            });
        });

        // ========================================
        // REACT TO MESSAGE
        // ========================================
        socket.on('add_reaction', async ({ groupId, messageId, emoji }) => {
            try {
                const message = await Message.findById(messageId);
                if (!message) {
                    socket.emit('error', { message: 'Message not found' });
                    return;
                }

                await message.addReaction(socket.user.id, socket.user.type, emoji);

                io.to(groupId).emit('message_reaction', {
                    messageId,
                    reactions: message.reactions
                });
            } catch (error) {
                console.error('[Socket] Add reaction error:', error);
            }
        });

        // ========================================
        // DELETE MESSAGE
        // ========================================
        socket.on('delete_message', async ({ groupId, messageId }) => {
            try {
                const group = await ChatGroup.findById(groupId);
                const message = await Message.findById(messageId);

                if (!message) return;

                // Check permissions
                const isOwner = message.senderId.toString() === socket.user.id;
                const isAdmin = group?.isAdmin(socket.user.id);

                if (!isOwner && !isAdmin) {
                    socket.emit('error', { message: 'Cannot delete this message' });
                    return;
                }

                message.isDeleted = true;
                message.deletedAt = new Date();
                message.deletedBy = { userType: socket.user.type, userId: socket.user.id };
                await message.save();

                io.to(groupId).emit('message_deleted', { messageId });
            } catch (error) {
                console.error('[Socket] Delete message error:', error);
            }
        });

        // ========================================
        // MARK AS READ
        // ========================================
        socket.on('mark_read', async ({ groupId, messageIds }) => {
            try {
                await Message.updateMany(
                    { _id: { $in: messageIds } },
                    {
                        $addToSet: {
                            readBy: {
                                userId: socket.user.id,
                                userType: socket.user.type,
                                readAt: new Date()
                            }
                        }
                    }
                );

                socket.to(groupId).emit('messages_read', {
                    userId: socket.user.id,
                    messageIds
                });
            } catch (error) {
                console.error('[Socket] Mark read error:', error);
            }
        });

        // ========================================
        // DISCONNECT
        // ========================================
        socket.on('disconnect', () => {
            console.log(`[Socket] User disconnected: ${socket.user?.name}`);

            // Remove from all groups
            const userData = userSockets.get(socket.id);
            if (userData) {
                for (const groupId of userData.groupIds) {
                    const groupOnline = onlineUsers.get(groupId);
                    if (groupOnline) {
                        for (const user of groupOnline) {
                            if (user.socketId === socket.id) {
                                groupOnline.delete(user);
                                break;
                            }
                        }
                        io.to(groupId).emit('online_users', Array.from(groupOnline));
                    }
                }
                userSockets.delete(socket.id);
            }
        });
    });

    console.log('[Socket] Socket.io initialized');
}

module.exports = { initializeSocket };
