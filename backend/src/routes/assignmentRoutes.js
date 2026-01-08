const express = require('express');
const router = express.Router();
const {
    createAssignment, getAssignments, getAssignment,
    submitAssignment, gradeSubmission, getSubmissions
} = require('../controllers/assignmentController');
const { protect } = require('../middleware/authMiddleware');

router.route('/')
    .get(protect, getAssignments)
    .post(protect, createAssignment);

router.route('/:id')
    .get(protect, getAssignment);

router.route('/:id/submit')
    .post(protect, submitAssignment);

router.route('/:id/submissions')
    .get(protect, getSubmissions);

router.route('/submissions/:id/grade')
    .put(protect, gradeSubmission);

module.exports = router;
