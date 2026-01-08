const QuizAttempt = require('../models/QuizAttempt');
const { awardPoints } = require('../utils/gamificationEngine');

// @desc    Create quiz
// @route   POST /api/quizzes
// @access  Private (Teacher)
const createQuiz = async (req, res) => {
    const {
        classId, title, description, duration,
        passingScore, type, settings, questions, dueDate
    } = req.body;

    if (!classId || !title || !duration || !questions) {
        return res.status(400).json({ message: 'Please add all required fields' });
    }

    try {
        const quiz = await Quiz.create({
            teacherId: req.teacher.id,
            classId,
            title,
            description,
            duration,
            passingScore,
            type,
            settings,
            questions,
            dueDate
        });

        res.status(201).json(quiz);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get quizzes
// @route   GET /api/quizzes
// @access  Private
const getQuizzes = async (req, res) => {
    const { classId } = req.query;

    try {
        let query = {};
        if (req.teacher) {
            query.teacherId = req.teacher.id;
        } else if (req.student) {
            query.classId = { $in: req.student.classIds };
        }

        if (classId) query.classId = classId;

        const quizzes = await Quiz.find(query).sort({ createdAt: -1 });
        res.status(200).json(quizzes);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get single quiz (stripping answers for students)
// @route   GET /api/quizzes/:id
// @access  Private
const getQuiz = async (req, res) => {
    try {
        const quiz = await Quiz.findById(req.params.id);
        if (!quiz) {
            return res.status(404).json({ message: 'Quiz not found' });
        }

        if (req.student) {
            // For students, we strip explanations and correct answers before they start
            const studentQuiz = quiz.toObject();
            studentQuiz.questions = studentQuiz.questions.map(q => {
                const { correctAnswer, explanation, ...rest } = q;
                return rest;
            });
            return res.status(200).json(studentQuiz);
        }

        res.status(200).json(quiz);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Submit quiz attempt
// @route   POST /api/quizzes/:id/submit
// @access  Private (Student)
const submitAttempt = async (req, res) => {
    const { answers, timeTaken } = req.body;

    try {
        const quiz = await Quiz.findById(req.params.id);
        if (!quiz) return res.status(404).json({ message: 'Quiz not found' });

        let score = 0;
        const trackedAnswers = answers.map(studentAns => {
            const question = quiz.questions.id(studentAns.questionId);
            let isCorrect = false;

            if (question) {
                // Scoring logic based on type
                if (Array.isArray(question.correctAnswer)) {
                    // Multi-select or array based
                    isCorrect = JSON.stringify(studentAns.answer.sort()) === JSON.stringify(question.correctAnswer.sort());
                } else {
                    // Simple match
                    isCorrect = studentAns.answer.toString().toLowerCase() === question.correctAnswer.toString().toLowerCase();
                }

                if (isCorrect) score += (question.points || 1);
            }

            return {
                ...studentAns,
                isCorrect,
                pointsEarned: isCorrect ? (question?.points || 1) : 0
            };
        });

        const totalPoints = quiz.questions.reduce((acc, q) => acc + (q.points || 1), 0);
        const percentScore = Math.round((score / totalPoints) * 100);

        const attempt = await QuizAttempt.create({
            quizId: quiz._id,
            studentId: req.student.id,
            answers: trackedAnswers,
            score,
            percentScore,
            timeTaken,
            status: 'completed',
            completedAt: new Date()
        });

        // Award points based on performance
        if (score > 0) {
            await awardPoints(req.student.id, score * 2, score * 2, `Completed Quiz: ${quiz.title}`, quiz._id);
        }

        res.status(201).json(attempt);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get student attempts for a quiz
// @route   GET /api/quizzes/:id/attempts
// @access  Private
const getAttempts = async (req, res) => {
    try {
        let query = { quizId: req.params.id };
        if (req.student) query.studentId = req.student.id;

        const attempts = await QuizAttempt.find(query).sort({ completedAt: -1 });
        res.status(200).json(attempts);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    createQuiz,
    getQuizzes,
    getQuiz,
    submitAttempt,
    getAttempts
};
