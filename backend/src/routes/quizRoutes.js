const express = require('express');
const router = express.Router();
const {
    createQuiz, getQuizzes, getQuiz, submitAttempt, getAttempts
} = require('../controllers/quizController');
const { protect } = require('../middleware/authMiddleware');

router.route('/')
    .get(protect, getQuizzes)
    .post(protect, createQuiz);

router.route('/:id')
    .get(protect, getQuiz);

router.route('/:id/submit')
    .post(protect, submitAttempt);

router.route('/:id/attempts')
    .get(protect, getAttempts);

module.exports = router;
