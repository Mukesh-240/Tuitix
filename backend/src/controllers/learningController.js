const { Mistral } = require("@mistralai/mistralai");
const LearningSession = require("../models/LearningSession");
const { GamificationStats, PointTransaction } = require("../models/Gamification");

// Initialize Mistral
const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });
const MODEL = "mistral-small-latest";

// ============================================================================
// XP CONFIGURATION
// ============================================================================
const XP_CONFIG = {
    completeProfile: 10,
    completeDiagnostic: 25,
    viewGapAnalysis: 10,
    completeSession: 30,
    retentionCheck: 15,
    completeMastery: 50,
    completeReflection: 20,
    bonusHighScore: 50,
    bonusImprovement: 40,
    bonusStreak: 25
};

// ============================================================================
// 20-PARAMETER FRAMEWORK
// ============================================================================
const ALL_PARAMETERS = [
    'recall', 'comprehension', 'procedureExecution', 'decomposition', 'judgement', 'creativityTransfer',
    'conceptualUnderstanding', 'proceduralFluency', 'problemSolving', 'criticalThinking', 'misconceptionDetection', 'carelessErrorResilience',
    'multiRepresentation', 'explanationQuality', 'interpretation', 'precisionNotation',
    'confidenceCalibration', 'timeEfficiency', 'transferNovelContexts', 'reflection'
];

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Robust AI Caller with Retry and Repair Logic
 * Attempts to call AI, parse JSON, and if it fails, asks AI to fix the JSON.
 */
async function callAIWithRetry(prompt, maxRetries = 3) {
    let attempts = 0;
    let currentPrompt = prompt;
    let lastError = null;

    while (attempts < maxRetries) {
        try {
            console.log(`[AI] Call attempt ${attempts + 1}/${maxRetries}`);
            const response = await mistral.chat.complete({
                model: MODEL,
                messages: [
                    {
                        role: "system",
                        content: "You are an expert educational AI. Always respond with valid, parseable JSON only. Do not include markdown formatting like ```json. Follow Bloom's taxonomy and pedagogical best practices."
                    },
                    { role: "user", content: currentPrompt }
                ],
                responseFormat: { type: "json_object" },
                temperature: 0.3
            });

            let content = response.choices[0].message.content.trim();

            // Aggressive cleanup of markdown blocks if they slip through
            if (content.startsWith('```')) {
                content = content.replace(/^```json\s?/, '').replace(/^```\s?/, '').replace(/```$/, '').trim();
            }

            const parsed = JSON.parse(content);
            return parsed; // Success!

        } catch (error) {
            lastError = error;
            console.warn(`[AI] Attempt ${attempts + 1} failed: ${error.message}`);

            // On failure, update prompt to ask for a fix
            currentPrompt = `Previous attempt failed with error: ${error.message}. \n\nPlease correct the JSON structure and return ONLY valid JSON for the original request:\n\n${prompt}`;

            attempts++;
            await new Promise(r => setTimeout(r, 1000 * attempts)); // Exponential backoff-ish
        }
    }

    console.error('[AI] All attempts failed. Last error:', lastError);
    throw new Error(`AI failed to generate valid JSON after ${maxRetries} attempts. Last error: ${lastError.message}`);
}

async function awardXP(studentId, xp, reason, sessionId) {
    try {
        if (!xp) xp = 10;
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
            xp: xp,
            reason,
            relatedEntityId: sessionId
        });

        return { xpEarned: xp, newLevel: stats.level, levelUp };
    } catch (error) {
        console.error('[awardXP] Error:', error.message);
        // Fail silently for gamification to not block main flow
        return { xpEarned: 0, error: true };
    }
}

function normalizeDifficulty(diff) {
    const d = (diff || '').toLowerCase();
    if (d.includes('basic') || d.includes('easy')) return 'basic';
    if (d.includes('advanced') || d.includes('hard')) return 'advanced';
    return 'intermediate'; // Default
}

// ============================================================================
// STAGE 1: PRE-DIAGNOSTIC PROFILING
// ============================================================================
const submitProfile = async (req, res) => {
    const studentId = req.student._id;
    const { topic, learningStyle, helpPreference, emotionalState, priorKnowledge, motivation, forceNew } = req.body;

    if (!topic) return res.status(400).json({ message: 'Topic is required' });

    try {
        // Look for existing active session
        let session = null;

        if (!forceNew) {
            session = await LearningSession.findOne({
                studentId,
                topic,
                status: { $ne: 'completed' },
            });
        }

        if (session) {
            if (session.stage > 1) {
                return res.json({
                    message: 'Resuming your existing journey for this topic.',
                    sessionId: session._id,
                    stage: session.stage,
                    isResume: true
                });
            }
        } else {
            session = new LearningSession({
                studentId,
                topic,
                stage: 1,
                status: 'profile'
            });
        }

        session.profile = {
            learningStyle: learningStyle || 'visual',
            helpPreference: helpPreference || 'examples',
            emotionalState: emotionalState || 'neutral',
            priorKnowledge: priorKnowledge || 'some',
            motivation: motivation || 'mastery',
            completedAt: new Date()
        };

        session.stage = 2;
        session.status = 'diagnostic';
        await session.save();

        const gamification = await awardXP(studentId, XP_CONFIG.completeProfile, 'Completed learning profile', session._id);

        res.json({
            message: 'Profile saved',
            sessionId: session._id,
            profile: session.profile,
            nextStage: 2,
            gamification
        });

    } catch (error) {
        console.error('[Stage 1] Profile error:', error);
        res.status(500).json({ message: 'Failed to save profile: ' + error.message });
    }
};

// ============================================================================
// STAGE 2: ADAPTIVE DIAGNOSTIC TEST
// ============================================================================
const startDiagnostic = async (req, res) => {
    const studentId = req.student._id;
    const { sessionId } = req.params;

    try {
        const session = await LearningSession.findOne({ _id: sessionId, studentId });
        if (!session) return res.status(404).json({ message: 'Session not found' });

        // If questions already exist, return them
        if (session.diagnosticTest?.questions?.length > 0) {
            return res.json({
                questions: session.diagnosticTest.questions.map(q => ({
                    id: q._id,
                    text: q.text,
                    options: q.options
                }))
            });
        }

        console.log(`[Stage 2] Generating questions for: ${session.topic}`);

        const prompt = `Generate 10 multiple-choice diagnostic questions to assess a student's baseline for: "${session.topic}".
        Profile: ${JSON.stringify(session.profile)}
        
        Requirements:
        1. Mix: 3 Basic, 4 Intermediate, 3 Advanced.
        2. Tag each question with ONE 'primaryParameter' from: ${ALL_PARAMETERS.join(', ')}.
        3. STRICT JSON format: { "questions": [...] }
        4. Each question object inside "questions":
           - "text": string
           - "options": array of 4 strings (incorrect options should be plausible distractors)
           - "correctAnswer": exact string match from options
           - "difficulty": "basic", "intermediate", or "advanced"
           - "primaryParameter": string (from the list)
           - "explanation": string
        `;

        const aiResponse = await callAIWithRetry(prompt);

        if (!aiResponse || !Array.isArray(aiResponse.questions)) {
            throw new Error('AI response structure invalid (missing "questions" array)');
        }

        // Validate and Sanitize Questions
        const validQuestions = aiResponse.questions.map(q => {
            // Ensure options is an array of strings
            let options = Array.isArray(q.options) ? q.options.map(String) : [];
            // Basic fallback if AI messes up
            if (options.length < 2) options = ["True", "False"];

            // Ensure correctAnswer exists in options, if not, pick the first one (fallback)
            let correctAnswer = q.correctAnswer;
            if (!options.includes(correctAnswer)) {
                correctAnswer = options[0];
            }

            return {
                text: q.text || "Untitled Question",
                options: options.slice(0, 4), // Cap at 4
                correctAnswer: correctAnswer,
                difficulty: normalizeDifficulty(q.difficulty),
                primaryParameter: ALL_PARAMETERS.includes(q.primaryParameter) ? q.primaryParameter : 'recall',
                explanation: q.explanation || "No explanation provided."
            };
        }).filter(q => q.text && q.options.length >= 2);

        if (validQuestions.length === 0) {
            throw new Error('No valid questions generated after sanitization.');
        }

        session.diagnosticTest = {
            questions: validQuestions,
            answers: [],
            currentDifficulty: 'intermediate',
            generatedAt: new Date()
        };

        await session.save();

        res.json({
            questions: session.diagnosticTest.questions.map(q => ({
                id: q._id,
                text: q.text,
                options: q.options
            }))
        });

    } catch (error) {
        console.error('[Stage 2] Error:', error);
        res.status(500).json({
            message: 'Failed to generate diagnostic test. Please try again.',
            debug: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

const submitDiagnosticAnswer = async (req, res) => {
    const studentId = req.student._id;
    const { sessionId } = req.params;
    const { answers } = req.body; // Array of { questionId, answer, confidence, timeSpent }

    try {
        const session = await LearningSession.findOne({ _id: sessionId, studentId });
        if (!session) return res.status(404).json({ message: 'Session not found' });

        let correctCount = 0;
        const parameterScores = {};

        // Initialize parameter scores
        ALL_PARAMETERS.forEach(p => parameterScores[p] = { correct: 0, total: 0, confidence: 0 });

        if (answers && Array.isArray(answers)) {
            answers.forEach(ans => {
                const question = session.diagnosticTest.questions.find(q => q._id.toString() === ans.questionId);
                if (question) {
                    const isCorrect = ans.answer === question.correctAnswer;
                    if (isCorrect) correctCount++;

                    const param = question.primaryParameter || 'recall';
                    if (parameterScores[param]) {
                        parameterScores[param].total++;
                        if (isCorrect) parameterScores[param].correct++;
                        parameterScores[param].confidence += (ans.confidence || 3);
                    }

                    // Store answer avoid duplicates if re-submitted?
                    // Ideally we should wipe old answers or check existence. simpler to push.
                    session.diagnosticTest.answers.push({
                        questionId: ans.questionId,
                        answer: ans.answer,
                        isCorrect,
                        confidence: ans.confidence,
                        timeSpent: ans.timeSpent
                    });
                }
            });
        }

        const totalQ = session.diagnosticTest.questions.length;
        session.diagnosticTest.score = totalQ > 0 ? Math.round((correctCount / totalQ) * 100) : 0;
        session.diagnosticTest.completedAt = new Date();

        // Calculate Skill Vector
        const vector = {};
        ALL_PARAMETERS.forEach(p => {
            const data = parameterScores[p];
            if (data.total > 0) {
                const perf = data.correct / data.total;
                const conf = (data.confidence / data.total) / 5; // Normalize 1-5 to 0-1
                // Weighted: 70% performance, 30% confidence
                vector[p] = Number(((perf * 0.7) + (conf * 0.3)).toFixed(2));
            } else {
                // If not tested, default to a base capability derived from global score
                vector[p] = Number(((session.diagnosticTest.score / 100) * 0.5).toFixed(2));
            }
        });
        session.skillVector = vector;

        session.stage = 3;
        session.status = 'analyzing';
        await session.save();

        await awardXP(studentId, XP_CONFIG.completeDiagnostic, 'Completed diagnostic', session._id);
        res.json({ score: session.diagnosticTest.score, nextStage: 3 });

    } catch (error) {
        console.error('[Stage 2] Submit error:', error);
        res.status(500).json({ message: 'Failed to submit diagnostic: ' + error.message });
    }
};

// ============================================================================
// STAGE 3: DEEP GAP ANALYSIS
// ============================================================================
const getGapAnalysis = async (req, res) => {
    const studentId = req.student._id;
    const { sessionId } = req.params;

    try {
        const session = await LearningSession.findOne({ _id: sessionId, studentId });
        if (!session) return res.status(404).json({ message: 'Session not found' });

        if (session.gapAnalysis?.analyzedAt) return res.json(session.gapAnalysis);

        const prompt = `Perform a gap analysis for topic "${session.topic}".
        Student Score: ${session.diagnosticTest.score}%.
        Skill Details: ${JSON.stringify(session.skillVector)}
        
        Output Strictly JSON with keys:
        1. "conceptualGaps": Array of { "concept": string, "severity": "minor"|"moderate"|"major", "description": string }
        2. "carelessErrors": Array of { "pattern": string, "frequency": "low"|"medium"|"high", "description": string }
        3. "prerequisiteGaps": Array of { "topic": string, "importance": "optional"|"recommended"|"critical" }
        4. "prioritizedInterventions": Array of { "intervention": string, "priority": 1-5, "estimatedTime": number (minutes) }
        5. "aiInsights": string (summary paragraph)
        `;

        const aiResponse = await callAIWithRetry(prompt);

        // Map frequency string to number for schema if needed, or keep string if schema allows.
        // Schema checks: frequency is Number.
        const mapFrequency = (f) => {
            const s = (f || '').toLowerCase();
            if (s === 'high') return 5;
            if (s === 'medium') return 3;
            return 1; // low
        };

        const safeAnalysis = {
            conceptualGaps: (aiResponse.conceptualGaps || []).map(g => ({
                concept: g.concept || "Unknown Concept",
                severity: ['minor', 'moderate', 'major'].includes((g.severity || '').toLowerCase()) ? g.severity.toLowerCase() : 'moderate',
                description: g.description || ""
            })),
            carelessErrors: (aiResponse.carelessErrors || []).map(e => ({
                pattern: e.pattern || "General Error",
                frequency: typeof e.frequency === 'number' ? e.frequency : mapFrequency(e.frequency),
                description: e.description || ""
            })),
            prerequisiteGaps: (aiResponse.prerequisiteGaps || []).map(g => ({
                topic: g.topic || "Prerequisite",
                importance: ['optional', 'recommended', 'critical'].includes((g.importance || '').toLowerCase()) ? g.importance.toLowerCase() : 'recommended'
            })),
            prioritizedInterventions: (aiResponse.prioritizedInterventions || []).map(i => ({
                intervention: i.intervention || "Review material",
                priority: i.priority || 3,
                estimatedTime: i.estimatedTime || 15
            })),
            aiInsights: typeof aiResponse.aiInsights === 'string' ? aiResponse.aiInsights : "Analysis completed successfully.",
            analyzedAt: new Date()
        };

        session.gapAnalysis = safeAnalysis;
        session.stage = 4;
        session.status = 'learning';
        await session.save();

        await awardXP(studentId, XP_CONFIG.viewGapAnalysis, 'Reviewed gap analysis', session._id);
        res.json(session.gapAnalysis);

    } catch (error) {
        console.error('[Stage 3] Analysis error:', error);
        res.status(500).json({ message: 'Failed to generate gap analysis: ' + error.message });
    }
};

// ============================================================================
// STAGE 4: PERSONALIZED LEARNING PATH
// ============================================================================
const getLearningPath = async (req, res) => {
    const studentId = req.student._id;
    const { sessionId } = req.params;

    try {
        const session = await LearningSession.findOne({ _id: sessionId, studentId });
        if (!session) return res.status(404).json({ message: 'Session not found' });

        if (session.learningPath?.generatedAt) return res.json(session.learningPath);

        const prompt = `Create a 4-session learning path for "${session.topic}".
        Address these gaps: ${JSON.stringify(session.gapAnalysis.conceptualGaps.map(c => c.concept))}
        
        Output JSON with "sessions" array. Each session object:
        - "sessionNumber": 1-4
        - "title": string
        - "objective": string
        - "focusParameters": array of strings (related to Bloom's/Skills)
        - "resources": array of { "title": string, "searchQuery": string, "type": "video"|"article"|"quiz" }
        - "activities": array of { "type": "watch"|"read"|"practice"|"quiz", "description": string, "duration": number (mins) }
        `;

        const aiResponse = await callAIWithRetry(prompt);

        const safeSessions = (aiResponse.sessions || []).map((s, i) => ({
            sessionNumber: i + 1,
            title: s.title || `Session ${i + 1}`,
            objective: s.objective || "Master concepts",
            focusParameters: Array.isArray(s.focusParameters) ? s.focusParameters : ['comprehension'],
            resources: (s.resources || []).map(r => ({
                title: r.title || "Resource",
                searchQuery: r.searchQuery || session.topic,
                type: ['video', 'article', 'quiz'].includes(r.type) ? r.type : 'video',
                platform: 'Generic' // client can resolve this to YouTube/Google
            })),
            activities: (s.activities || []).map(a => ({
                type: ['watch', 'read', 'practice', 'quiz', 'interact'].includes(a.type) ? a.type : 'read',
                description: a.description || "Study content",
                duration: a.duration || 15
            })),
            completed: false
        }));

        // Ensure we have exactly 4 sessions if AI generates fewer
        while (safeSessions.length < 4) {
            safeSessions.push({
                sessionNumber: safeSessions.length + 1,
                title: "Bonus Practice",
                objective: "Reinforce learning",
                focusParameters: ["practice"],
                resources: [],
                activities: [{ type: "practice", description: "General review", duration: 15 }],
                completed: false
            });
        }

        const totalMins = safeSessions.reduce((acc, s) =>
            acc + s.activities.reduce((sum, a) => sum + (a.duration || 0), 0), 0
        );

        session.learningPath = {
            sessions: safeSessions,
            estimatedTotalMinutes: totalMins,
            generatedAt: new Date(),
            spacedReviews: [
                { day: 2, scheduledFor: new Date(Date.now() + 2 * 86400000) },
                { day: 4, scheduledFor: new Date(Date.now() + 4 * 86400000) },
                { day: 7, scheduledFor: new Date(Date.now() + 7 * 86400000) }
            ]
        };

        await session.save();
        res.json(session.learningPath);

    } catch (error) {
        console.error('[Stage 4] Path error:', error);
        res.status(500).json({ message: 'Failed to generate learning path: ' + error.message });
    }
};

const completeSession = async (req, res) => {
    const { sessionId } = req.params;
    const { sessionNumber } = req.body;
    try {
        const session = await LearningSession.findOne({ _id: sessionId, studentId: req.student._id });
        if (!session) return res.status(404).json({ message: 'Session not found' });

        const s = session.learningPath.sessions.find(x => x.sessionNumber === sessionNumber);
        if (s) {
            s.completed = true;
            s.completedAt = new Date();
        }

        const allDone = session.learningPath.sessions.every(x => x.completed);
        if (allDone) {
            session.stage = 5;
            session.status = 'retention';
        }
        await session.save();
        await awardXP(req.student._id, XP_CONFIG.completeSession, `Completed session ${sessionNumber}`, session._id);
        res.json({ message: 'Session complete', allDone });
    } catch (err) {
        console.error('[Stage 4] Complete error:', err);
        res.status(500).json({ message: 'Failed to complete session' });
    }
};

// ============================================================================
// STAGE 5: RETENTION CHECKPOINTS
// ============================================================================
const submitRetentionCheck = async (req, res) => {
    const { sessionId } = req.params;
    const { day, answers } = req.body;
    try {
        const session = await LearningSession.findOne({ _id: sessionId, studentId: req.student._id });
        if (!session) return res.status(404).json({ message: 'Session not found' });

        // Placeholder for real scoring logic
        let score = 90;

        session.retentionChecks.push({ day, score, completedAt: new Date() });
        if (day >= 7 || session.retentionChecks.length >= 2) {
            session.stage = 6;
            session.status = 'mastery';
        }
        await session.save();
        await awardXP(req.student._id, XP_CONFIG.retentionCheck, `Retention check Day ${day}`, session._id);
        res.json({ score, nextStage: session.stage });
    } catch (err) {
        console.error('[Stage 5] Retention error:', err);
        res.status(500).json({ message: 'Failed to submit retention' });
    }
};

// ============================================================================
// STAGE 6: MASTERY TEST
// ============================================================================
const startMasteryTest = async (req, res) => {
    const { sessionId } = req.params;
    try {
        const session = await LearningSession.findOne({ _id: sessionId, studentId: req.student._id });
        if (!session) return res.status(404).json({ message: 'Session not found' });

        if (session.masteryTest?.questions?.length > 0) {
            return res.json({ questions: session.masteryTest.questions });
        }

        const prompt = `Generate 10 ADVANCED mastery questions for "${session.topic}".
        Context: Student has completed learning path.
        Requirements:
        1. Mix: 4 recall, 4 transfer, 2 trap.
        2. Difficulty: "advanced"
        3. STRICT JSON: { "questions": [ ...same structure as diagnostic... ] }
        `;

        const aiResponse = await callAIWithRetry(prompt);

        if (!aiResponse || !Array.isArray(aiResponse.questions)) {
            throw new Error('Invalid mastery questions response');
        }

        // Sanitize
        const validQuestions = aiResponse.questions.map(q => ({
            text: q.text || "Mastery Question",
            options: (q.options || []).slice(0, 4),
            correctAnswer: q.correctAnswer,
            difficulty: 'advanced',
            explanation: q.explanation || "",
            primaryParameter: 'transferNovelContexts' // defaulting for mastery
        })).filter(q => q.options.length >= 2);

        session.masteryTest = {
            questions: validQuestions,
            answers: [],
            generatedAt: new Date()
        };
        await session.save();
        res.json({ questions: session.masteryTest.questions });

    } catch (err) {
        console.error('[Stage 6] Mastery start error:', err);
        res.status(500).json({ message: 'Failed to start mastery test' });
    }
};

const submitMasteryTest = async (req, res) => {
    const { sessionId } = req.params;
    const { answers } = req.body;
    try {
        const session = await LearningSession.findOne({ _id: sessionId, studentId: req.student._id });
        if (!session) return res.status(404).json({ message: 'Session not found' });

        let correctCount = 0;
        if (answers && Array.isArray(answers)) {
            answers.forEach(ans => {
                const question = session.masteryTest.questions.find(q => q._id.toString() === ans.questionId);
                if (question) {
                    const isCorrect = ans.answer === question.correctAnswer;
                    if (isCorrect) correctCount++;
                    session.masteryTest.answers.push({ ...ans, isCorrect });
                }
            });
        }

        const total = session.masteryTest.questions.length || 1;
        const score = Math.round((correctCount / total) * 100);

        session.masteryTest.score = score;
        session.masteryTest.improvement = score - (session.diagnosticTest.score || 0);
        session.masteryTest.completedAt = new Date();

        session.stage = 7;
        session.status = 'reflection';
        await session.save();

        await awardXP(req.student._id, XP_CONFIG.completeMastery, 'Completed mastery test', session._id);
        if (score >= 90) await awardXP(req.student._id, XP_CONFIG.bonusHighScore, 'High score bonus', session._id);

        res.json({ score, nextStage: 7 });
    } catch (err) {
        console.error('[Stage 6] Mastery submit error:', err);
        res.status(500).json({ message: 'Failed to submit mastery test' });
    }
};

// ============================================================================
// STAGE 7: REFLECTION
// ============================================================================
const submitReflection = async (req, res) => {
    const { sessionId } = req.params;
    const { answers } = req.body; // Array of { question, answer }
    try {
        const session = await LearningSession.findOne({ _id: sessionId, studentId: req.student._id });
        if (!session) return res.status(404).json({ message: 'Session not found' });

        session.reflections = {
            answers: answers || [],
            completedAt: new Date(),
            aiInsights: "Great job reflecting on your journey!" // Could also be AI generated
        };
        session.stage = 7;
        session.status = 'completed';
        await session.save();

        const gamification = await awardXP(req.student._id, XP_CONFIG.completeReflection, 'Completed reflection', session._id);
        res.json({ message: 'Journey complete', gamification });
    } catch (err) {
        console.error('[Stage 7] Reflection error:', err);
        res.status(500).json({ message: 'Failed to complete reflection' });
    }
};

const getSession = async (req, res) => {
    try {
        const session = await LearningSession.findOne({ _id: req.params.sessionId, studentId: req.student._id });
        if (!session) return res.status(404).json({ message: 'Session not found' });
        res.json(session);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching session' });
    }
};

const getSessionHistory = async (req, res) => {
    try {
        const sessions = await LearningSession.find({ studentId: req.student._id }).sort('-createdAt');
        res.json(sessions);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching history' });
    }
};

module.exports = {
    submitProfile,
    startDiagnostic,
    submitDiagnosticAnswer,
    getGapAnalysis,
    getLearningPath,
    completeSession,
    submitRetentionCheck,
    startMasteryTest,
    submitMasteryTest,
    submitReflection,
    getSession,
    getSessionHistory
};
