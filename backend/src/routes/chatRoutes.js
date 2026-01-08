const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/chatController');
const { protect, protectStudent } = require('../middleware/authMiddleware');

// ============================================================================
// GROUP ROUTES
// ============================================================================

// Get all groups for current user
router.get('/groups', protect, getGroups);

// Create a new group (Teacher only)
router.post('/groups', protect, createGroup);

// Get group details
router.get('/groups/:groupId', protect, getGroupDetails);

// Add members to group (Teacher only)
router.post('/groups/:groupId/members', protect, addMembers);

// Remove member from group (Teacher only)
router.delete('/groups/:groupId/members/:memberId', protect, removeMember);

// Toggle mute for a member (Teacher only)
router.post('/groups/:groupId/members/:memberId/mute', protect, toggleMute);

// ============================================================================
// MESSAGE ROUTES
// ============================================================================

// Get messages for a group
router.get('/groups/:groupId/messages', protect, getMessages);

// Send a message (REST fallback)
router.post('/groups/:groupId/messages', protect, sendMessage);

// Delete a message
router.delete('/groups/:groupId/messages/:messageId', protect, deleteMessage);

// Pin/unpin a message (Teacher only)
router.post('/groups/:groupId/messages/:messageId/pin', protect, togglePinMessage);

// Add reaction to message
router.post('/groups/:groupId/messages/:messageId/react', protect, addReaction);

// Get pinned messages
router.get('/groups/:groupId/pinned', protect, getPinnedMessages);

module.exports = router;
