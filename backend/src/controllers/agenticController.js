const AgenticSession = require('../models/AgenticSession');
const DirectorAgent = require('../agents/DirectorAgent');
const CommonLearnerAgent = require('../agents/CommonLearnerAgent');
const JEENEETAgent = require('../agents/JEENEETAgent');
const { GamificationStats, PointTransaction } = require('../models/Gamification');

// XP Configuration
const XP_CONFIG = {
    startSession: 10,
    generateCurriculum: 20,
    completeLesson: 25,
    completeQuiz: 30,
    perfectQuiz: 50,
    completeSession: 100
};

// ============================================================================
// HELPER: Award XP
// ============================================================================
async function awardXP(studentId, xp, reason, sessionId) {
    try {
        let stats = await GamificationStats.findOne({ studentId });
        if (!stats) {
            stats = await GamificationStats.create({ studentId, xp: 0, level: 1, points: 0 });
        }

        stats.xp += xp;
        stats.points += Math.floor(xp / 2);
        const newLevel = Math.floor(stats.xp / 100) + 1;
        const levelUp = newLevel > stats.level;
        if (levelUp) stats.level = newLevel;
        stats.updatedAt = new Date();
        await stats.save();

        await PointTransaction.create({
            studentId,
            points: Math.floor(xp / 2),
            xp,
            reason,
            relatedEntityId: sessionId
        });

        return { xpEarned: xp, newLevel: stats.level, levelUp };
    } catch (error) {
        console.error('[awardXP] Error:', error.message);
        return { xpEarned: 0, error: true };
    }
}

// ============================================================================
// START SESSION
// ============================================================================
const startAgenticSession = async (req, res) => {
    const studentId = req.student._id;
    const { topic, learnerType, depth, targetExam } = req.body;

    // Validation
    if (!topic || !topic.trim()) {
        return res.status(400).json({ message: 'Topic is required' });
    }
    if (!['common', 'jee-neet'].includes(learnerType)) {
        return res.status(400).json({ message: 'Invalid learner type. Use "common" or "jee-neet"' });
    }
    if (!['low', 'medium', 'high'].includes(depth)) {
        return res.status(400).json({ message: 'Invalid depth. Use "low", "medium", or "high"' });
    }

    try {
        // Check for existing incomplete session on same topic
        const existing = await AgenticSession.findOne({
            studentId,
            topic: { $regex: new RegExp(`^${topic.trim()}$`, 'i') },
            status: { $in: ['initializing', 'curriculum-ready', 'in-progress'] }
        });

        if (existing) {
            return res.json({
                message: 'Resuming existing session',
                sessionId: existing._id,
                status: existing.status,
                currentLessonIndex: existing.currentLessonIndex,
                isResume: true
            });
        }

        // Create new session
        const session = new AgenticSession({
            studentId,
            topic: topic.trim(),
            learnerType,
            depth,
            targetExam: learnerType === 'jee-neet' ? (targetExam || 'all') : undefined,
            status: 'initializing'
        });

        await session.save();

        // Award XP for starting
        const gamification = await awardXP(studentId, XP_CONFIG.startSession, 'Started learning session', session._id);

        console.log(`[Agentic] New session created: ${session._id} for topic "${topic}"`);

        res.json({
            message: 'Session created',
            sessionId: session._id,
            topic: session.topic,
            learnerType: session.learnerType,
            depth: session.depth,
            status: session.status,
            gamification
        });

    } catch (error) {
        console.error('[startAgenticSession] Error:', error);
        res.status(500).json({ message: 'Failed to start session: ' + error.message });
    }
};

// ============================================================================
// GET SESSION
// ============================================================================
const getSession = async (req, res) => {
    try {
        const session = await AgenticSession.findOne({
            _id: req.params.sessionId,
            studentId: req.student._id
        });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        res.json(session);
    } catch (error) {
        console.error('[getSession] Error:', error);
        res.status(500).json({ message: 'Failed to fetch session' });
    }
};

// ============================================================================
// GET/GENERATE CURRICULUM
// ============================================================================
const getCurriculum = async (req, res) => {
    const { sessionId } = req.params;

    try {
        const session = await AgenticSession.findOne({
            _id: sessionId,
            studentId: req.student._id
        });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        // If curriculum already exists, return it
        if (session.curriculum && session.curriculum.generatedAt) {
            return res.json({
                curriculum: session.curriculum,
                status: session.status
            });
        }

        console.log(`[Agentic] Generating curriculum for session ${sessionId}`);

        // Use Director Agent to analyze and generate curriculum
        const director = new DirectorAgent();
        const analysis = await director.analyze(session.topic, session.learnerType, session.depth);
        const curriculum = director.generateCurriculum(analysis);

        // Save curriculum to session
        session.curriculum = curriculum;
        session.status = 'curriculum-ready';
        await session.save();

        // Award XP
        await awardXP(req.student._id, XP_CONFIG.generateCurriculum, 'Generated curriculum', session._id);

        res.json({
            curriculum: session.curriculum,
            analysis: {
                subject: analysis.subject,
                difficulty: analysis.difficulty,
                prerequisites: analysis.prerequisites,
                lessonCount: analysis.lessonCount
            },
            status: session.status
        });

    } catch (error) {
        console.error('[getCurriculum] Error:', error);
        res.status(500).json({ message: 'Failed to generate curriculum: ' + error.message });
    }
};

// ============================================================================
// GET LESSON
// ============================================================================
const getLesson = async (req, res) => {
    const { sessionId, index } = req.params;
    const lessonIndex = parseInt(index);

    try {
        const session = await AgenticSession.findOne({
            _id: sessionId,
            studentId: req.student._id
        });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        if (!session.curriculum) {
            return res.status(400).json({ message: 'Curriculum not generated yet' });
        }

        // Check if lesson already exists
        const existingLesson = session.lessons?.find(l => l.lessonNumber === lessonIndex + 1);
        if (existingLesson) {
            return res.json({
                lesson: existingLesson,
                isNew: false
            });
        }

        // Validate curriculum outline exists
        const outline = session.curriculum?.outline;
        if (!Array.isArray(outline) || outline.length === 0) {
            return res.status(400).json({ message: 'Curriculum outline is empty or missing' });
        }

        // Get lesson info from curriculum with validation
        const lessonInfo = outline[lessonIndex];
        if (!lessonInfo) {
            return res.status(404).json({
                message: `Lesson ${lessonIndex + 1} not found in curriculum`,
                availableLessons: outline.length
            });
        }

        // Ensure lessonInfo has required properties
        const validatedLessonInfo = {
            lessonNumber: lessonIndex + 1,
            title: lessonInfo.title || `Lesson ${lessonIndex + 1}`,
            subConcept: lessonInfo.subConcept || lessonInfo.title || `Sub-concept ${lessonIndex + 1}`,
            keyTopics: Array.isArray(lessonInfo.keyTopics) ? lessonInfo.keyTopics : [],
            estimatedTime: lessonInfo.estimatedTime || 15,
            hasFormulas: lessonInfo.hasFormulas || false
        };

        console.log(`[Agentic] Generating lesson ${lessonIndex + 1} for session ${sessionId}`);
        console.log(`[Agentic] Lesson Info: Title="${validatedLessonInfo.title}", SubConcept="${validatedLessonInfo.subConcept}"`);

        // Use appropriate agent to generate lesson
        const agent = session.learnerType === 'jee-neet'
            ? new JEENEETAgent()
            : new CommonLearnerAgent();

        // Pass previous lessons for uniqueness check
        const previousLessons = session.lessons || [];
        const lesson = await agent.generateLesson(
            validatedLessonInfo,
            session.topic,
            { previousLessons }
        );

        // Add to session
        if (!session.lessons) session.lessons = [];
        session.lessons.push(lesson);
        session.status = 'in-progress';
        session.currentLessonIndex = lessonIndex;
        await session.save();

        res.json({
            lesson,
            isNew: true
        });

    } catch (error) {
        console.error('[getLesson] Error:', error);
        res.status(500).json({ message: 'Failed to generate lesson: ' + error.message });
    }
};

// ============================================================================
// COMPLETE LESSON
// ============================================================================
const completeLesson = async (req, res) => {
    const { sessionId, index } = req.params;
    const lessonIndex = parseInt(index);

    try {
        const session = await AgenticSession.findOne({
            _id: sessionId,
            studentId: req.student._id
        });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        const lesson = session.lessons?.find(l => l.lessonNumber === lessonIndex + 1);
        if (!lesson) {
            return res.status(404).json({ message: 'Lesson not found' });
        }

        lesson.isCompleted = true;
        lesson.completedAt = new Date();
        await session.save();

        // Award XP
        const gamification = await awardXP(req.student._id, XP_CONFIG.completeLesson, `Completed lesson ${lessonIndex + 1}`, session._id);

        res.json({
            message: 'Lesson completed',
            nextStep: 'quiz', // Proceed to quiz
            gamification
        });

    } catch (error) {
        console.error('[completeLesson] Error:', error);
        res.status(500).json({ message: 'Failed to complete lesson' });
    }
};

// ============================================================================
// GET QUIZ
// ============================================================================
const getQuiz = async (req, res) => {
    const { sessionId, index } = req.params;
    const quizIndex = parseInt(index);

    try {
        const session = await AgenticSession.findOne({
            _id: sessionId,
            studentId: req.student._id
        });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        // Check if quiz already exists
        const existingQuiz = session.quizzes?.find(q => q.lessonIndex === quizIndex);
        if (existingQuiz && existingQuiz.questions?.length > 0) {
            return res.json({
                quiz: {
                    lessonIndex: existingQuiz.lessonIndex,
                    questions: existingQuiz.questions.map(q => ({
                        _id: q._id,
                        text: q.text,
                        type: q.type,
                        options: q.options,
                        difficulty: q.difficulty,
                        source: q.source,
                        pyqYear: q.pyqYear
                    })),
                    totalQuestions: existingQuiz.totalQuestions
                },
                isNew: false,
                alreadyCompleted: !!existingQuiz.completedAt
            });
        }

        // Get lesson content for quiz generation
        const lesson = session.lessons?.find(l => l.lessonNumber === quizIndex + 1);
        if (!lesson) {
            return res.status(400).json({ message: 'Complete the lesson before taking quiz' });
        }

        console.log(`[Agentic] Generating quiz for lesson ${quizIndex + 1}`);

        // Use appropriate agent
        const agent = session.learnerType === 'jee-neet'
            ? new JEENEETAgent()
            : new CommonLearnerAgent();

        const numQuestions = session.learnerType === 'jee-neet' ? 7 : 5;
        const quiz = await agent.generateQuiz(lesson, quizIndex, numQuestions);

        // Validate alignment for JEE/NEET
        let validatedQuiz = quiz;
        if (session.learnerType === 'jee-neet') {
            validatedQuiz = await agent.validateAlignment(quiz, lesson);
        }

        // Add to session
        if (!session.quizzes) session.quizzes = [];
        session.quizzes.push({
            ...validatedQuiz,
            startedAt: new Date()
        });
        session.currentQuizIndex = quizIndex;
        await session.save();

        res.json({
            quiz: {
                lessonIndex: validatedQuiz.lessonIndex,
                questions: validatedQuiz.questions.map(q => ({
                    _id: q._id,
                    text: q.text,
                    type: q.type,
                    options: q.options,
                    difficulty: q.difficulty,
                    source: q.source,
                    pyqYear: q.pyqYear
                })),
                totalQuestions: validatedQuiz.questions.length
            },
            isNew: true
        });

    } catch (error) {
        console.error('[getQuiz] Error:', error);
        res.status(500).json({ message: 'Failed to generate quiz: ' + error.message });
    }
};

// ============================================================================
// SUBMIT QUIZ
// ============================================================================
const submitQuiz = async (req, res) => {
    const { sessionId, index } = req.params;
    const { answers } = req.body; // Array of { questionId, answer, timeSpent }
    const quizIndex = parseInt(index);

    try {
        const session = await AgenticSession.findOne({
            _id: sessionId,
            studentId: req.student._id
        });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        const quiz = session.quizzes?.find(q => q.lessonIndex === quizIndex);
        if (!quiz) {
            return res.status(404).json({ message: 'Quiz not found' });
        }

        if (quiz.completedAt) {
            return res.status(400).json({ message: 'Quiz already submitted' });
        }

        // Grade answers with +4/-1 scoring
        let correctCount = 0;
        let wrongCount = 0;
        const gradedAnswers = [];

        if (answers && Array.isArray(answers)) {
            for (const ans of answers) {
                const question = quiz.questions.find(q => q._id.toString() === ans.questionId);
                if (question) {
                    const isCorrect = ans.answer === question.correctAnswer;
                    if (isCorrect) {
                        correctCount++;
                    } else {
                        wrongCount++;
                    }

                    gradedAnswers.push({
                        questionId: ans.questionId,
                        answer: ans.answer,
                        isCorrect,
                        timeSpent: ans.timeSpent || 0,
                        submittedAt: new Date()
                    });
                }
            }
        }

        // Calculate score percentage
        const totalQuestions = quiz.questions.length;
        const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

        // Calculate XP: +4 for each correct, -1 for each wrong
        const xpGained = (correctCount * 4);
        const xpLost = (wrongCount * 1);
        const netXP = Math.max(0, xpGained - xpLost); // Minimum 0 XP

        // Update quiz
        quiz.answers = gradedAnswers;
        quiz.score = score;
        quiz.correctAnswers = correctCount;
        quiz.wrongAnswers = wrongCount;
        quiz.totalQuestions = totalQuestions;
        quiz.xpEarned = netXP;
        quiz.completedAt = new Date();
        quiz.totalTimeSpent = gradedAnswers.reduce((sum, a) => sum + (a.timeSpent || 0), 0);

        // Check if all lessons/quizzes are done
        const totalLessons = session.curriculum?.totalLessons || 0;
        const completedQuizzes = session.quizzes?.filter(q => q.completedAt).length || 0;

        if (completedQuizzes >= totalLessons) {
            session.status = 'completed';
            session.completedAt = new Date();
        }

        await session.save();

        // Award calculated XP
        const gamification = await awardXP(
            req.student._id,
            netXP,
            `Quiz ${quizIndex + 1}: +${xpGained} (${correctCount}×4) - ${xpLost} (${wrongCount}×1) = ${netXP} XP`,
            session._id
        );

        // Return results with explanations and student's answer clearly marked
        const results = quiz.questions.map(q => {
            const userAnswer = gradedAnswers.find(a => a.questionId === q._id.toString());
            return {
                questionId: q._id,
                text: q.text,
                options: q.options,
                correctAnswer: q.correctAnswer,
                userAnswer: userAnswer?.answer || 'Not answered',
                isCorrect: userAnswer?.isCorrect || false,
                explanation: q.explanation,
                solutionSteps: q.solutionSteps
            };
        });

        res.json({
            score,
            correctCount,
            wrongCount,
            totalQuestions,
            xpBreakdown: {
                gained: xpGained,
                lost: xpLost,
                net: netXP,
                perCorrect: 4,
                perWrong: -1
            },
            results,
            isSessionComplete: session.status === 'completed',
            gamification
        });

    } catch (error) {
        console.error('[submitQuiz] Error:', error);
        res.status(500).json({ message: 'Failed to submit quiz: ' + error.message });
    }
};

// ============================================================================
// GET SESSION SUMMARY
// ============================================================================
const getSessionSummary = async (req, res) => {
    const { sessionId } = req.params;

    try {
        const session = await AgenticSession.findOne({
            _id: sessionId,
            studentId: req.student._id
        });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        // If summary exists, return it
        if (session.sessionSummary && session.sessionSummary.generatedAt) {
            return res.json({ summary: session.sessionSummary });
        }

        console.log(`[Agentic] Generating session summary for ${sessionId}`);

        // Use appropriate agent
        const agent = session.learnerType === 'jee-neet'
            ? new JEENEETAgent()
            : new CommonLearnerAgent();

        const summary = await agent.generateSessionSummary(session);

        // Save summary
        session.sessionSummary = summary;
        if (session.status !== 'completed') {
            session.status = 'completed';
            session.completedAt = new Date();
        }
        await session.save();

        // Award completion XP
        await awardXP(req.student._id, XP_CONFIG.completeSession, 'Completed learning session', session._id);

        res.json({ summary: session.sessionSummary });

    } catch (error) {
        console.error('[getSessionSummary] Error:', error);
        res.status(500).json({ message: 'Failed to generate summary: ' + error.message });
    }
};

// ============================================================================
// GET SESSION HISTORY
// ============================================================================
const getSessionHistory = async (req, res) => {
    try {
        const sessions = await AgenticSession.find({ studentId: req.student._id })
            .select('topic learnerType depth status currentLessonIndex createdAt completedAt curriculum.totalLessons')
            .sort('-createdAt')
            .limit(20);

        res.json(sessions);
    } catch (error) {
        console.error('[getSessionHistory] Error:', error);
        res.status(500).json({ message: 'Failed to fetch history' });
    }
};

module.exports = {
    startAgenticSession,
    getSession,
    getCurriculum,
    getLesson,
    completeLesson,
    getQuiz,
    submitQuiz,
    getSessionSummary,
    getSessionHistory
};
