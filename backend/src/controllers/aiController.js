const { Mistral } = require("@mistralai/mistralai");
const AssistantLog = require("../models/AssistantLog");
const Class = require("../models/Class");
const Student = require("../models/Student");
const Attendance = require("../models/Attendance");
const Event = require("../models/Event");
const Assignment = require("../models/Assignment");
const StudyMaterial = require("../models/StudyMaterial");
const { getAttendanceAnalysis: fetchAttendanceAnalysis } = require("./attendanceController");
const crypto = require("crypto");

// Initialize Mistral
const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });
const MODEL = "mistral-small-latest"; // Cost-efficient model

// ============================================================================
// COST-EFFICIENCY LAYER: Local Intents, Caching, Rate Limiting
// ============================================================================

const DAILY_LIMIT = 20; // Max API calls per teacher per day

// In-memory stores (use Redis in production)
const responseCache = new Map(); // { 'teacherId:queryHash': { data, expiry } }
const dailyUsage = new Map();    // { 'teacherId:YYYY-MM-DD': count }

const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Local intent patterns - these queries NEVER hit the API
const LOCAL_INTENTS = {
    greetings: {
        patterns: ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening', 'howdy'],
        response: {
            type: 'ANSWER',
            message: 'Hello! 👋 How can I help you manage your classes today?',
            citations: [],
            suggested_actions: ['Show dashboard summary', 'List my classes', 'Create a new class']
        }
    },
    capabilities: {
        patterns: ['what can you do', 'help', 'features', 'how do you work', 'what are your capabilities', 'what do you do'],
        response: {
            type: 'ANSWER',
            message: 'I can help you with:\n• **View Data**: Dashboard summaries, class lists, student info, attendance analysis\n• **Create**: Classes, students, events, assignments, study materials\n• **Manage**: Update fee settings, mark attendance, delete records\n\nJust ask me naturally! For example: "Create a class called Physics with fee 500"',
            citations: [],
            suggested_actions: ['Show my classes', 'Create a class', 'Show attendance analysis']
        }
    },
    thanks: {
        patterns: ['thanks', 'thank you', 'thx', 'appreciate it', 'great job', 'awesome', 'perfect'],
        response: {
            type: 'ANSWER',
            message: 'You\'re welcome! 😊 Let me know if you need anything else.',
            citations: [],
            suggested_actions: []
        }
    },
    goodbye: {
        patterns: ['bye', 'goodbye', 'see you', 'later', 'quit', 'exit'],
        response: {
            type: 'ANSWER',
            message: 'Goodbye! Have a great day! 👋',
            citations: [],
            suggested_actions: []
        }
    }
};

/**
 * Check if message matches a local intent (no API call needed)
 */
function matchLocalIntent(message) {
    const normalized = message.toLowerCase().trim();
    for (const [intentName, intent] of Object.entries(LOCAL_INTENTS)) {
        for (const pattern of intent.patterns) {
            if (normalized === pattern || normalized.startsWith(pattern + ' ') || normalized.endsWith(' ' + pattern)) {
                console.log(`[AI] Local intent matched: ${intentName}`);
                return intent.response;
            }
        }
    }
    return null;
}

/**
 * Generate a hash for cache key
 */
function hashQuery(message) {
    return crypto.createHash('md5').update(message.toLowerCase().trim()).digest('hex').substring(0, 12);
}

/**
 * Get cached response if available
 */
function getCachedResponse(teacherId, message) {
    const key = `${teacherId}:${hashQuery(message)}`;
    const cached = responseCache.get(key);
    if (cached && cached.expiry > Date.now()) {
        console.log(`[AI] Cache hit for: ${message.substring(0, 30)}...`);
        return cached.data;
    }
    if (cached) {
        responseCache.delete(key); // Expired
    }
    return null;
}

/**
 * Cache a response
 */
function cacheResponse(teacherId, message, response) {
    // Only cache ANSWER type responses (not PLANs or CLARIFYs)
    if (response.type === 'ANSWER') {
        const key = `${teacherId}:${hashQuery(message)}`;
        responseCache.set(key, {
            data: response,
            expiry: Date.now() + CACHE_TTL
        });
        console.log(`[AI] Cached response for: ${message.substring(0, 30)}...`);
    }
}

/**
 * Invalidate cache for a teacher (call after write operations)
 */
function invalidateCache(teacherId) {
    let count = 0;
    for (const key of responseCache.keys()) {
        if (key.startsWith(teacherId + ':')) {
            responseCache.delete(key);
            count++;
        }
    }
    if (count > 0) {
        console.log(`[AI] Invalidated ${count} cached responses for teacher ${teacherId}`);
    }
}

/**
 * Check and update rate limit
 * Returns: { allowed: boolean, remaining: number, resetTime: string }
 */
function checkRateLimit(teacherId) {
    const today = new Date().toISOString().split('T')[0];
    const key = `${teacherId}:${today}`;
    const currentUsage = dailyUsage.get(key) || 0;

    if (currentUsage >= DAILY_LIMIT) {
        return {
            allowed: false,
            remaining: 0,
            resetTime: 'midnight'
        };
    }

    return {
        allowed: true,
        remaining: DAILY_LIMIT - currentUsage,
        resetTime: 'midnight'
    };
}

/**
 * Increment usage counter
 */
function incrementUsage(teacherId) {
    const today = new Date().toISOString().split('T')[0];
    const key = `${teacherId}:${today}`;
    const currentUsage = dailyUsage.get(key) || 0;
    dailyUsage.set(key, currentUsage + 1);
    console.log(`[AI] Usage: ${currentUsage + 1}/${DAILY_LIMIT} for teacher ${teacherId}`);
}

/**
 * Get usage stats for a teacher
 */
function getUsageStats(teacherId) {
    const today = new Date().toISOString().split('T')[0];
    const key = `${teacherId}:${today}`;
    const used = dailyUsage.get(key) || 0;
    return {
        used,
        limit: DAILY_LIMIT,
        remaining: Math.max(0, DAILY_LIMIT - used),
        resetAt: 'midnight'
    };
}

// ============================================================================
// TOOL REGISTRY & GUARDRAILS
// ============================================================================

const tools = {
    // READ TOOLS
    getTeacherDashboardSummary: async (teacherId) => {
        const [classes, students] = await Promise.all([
            Class.countDocuments({ teacherId }),
            Student.countDocuments({ teacherId })
        ]);
        return { totalClasses: classes, totalStudents: students };
    },
    listClasses: async (teacherId) => {
        return await Class.find({ teacherId }).select("className classColor studentIds defaultMonthlyFee feeDueDayOfMonth");
    },
    getClassDetails: async (teacherId, { classId }) => {
        const cls = await Class.findOne({ _id: classId, teacherId }).populate("studentIds", "name phoneNumber customMonthlyFee");
        if (!cls) throw new Error("Class not found or unauthorized");
        return cls;
    },
    listStudents: async (teacherId, { classId }) => {
        const query = { teacherId };
        if (classId) query.classId = classId;
        return await Student.find(query).select("name phoneNumber customMonthlyFee");
    },
    getAttendanceAnalysis: async (teacherId, { classId, startDate, endDate }) => {
        const req = { teacher: { id: teacherId }, params: { classId }, query: { startDate, endDate } };
        const res = {
            status: () => res,
            json: (data) => data
        };
        return await fetchAttendanceAnalysis(req, res);
    },
    getFeeSettings: async (teacherId, { classId }) => {
        const cls = await Class.findOne({ _id: classId, teacherId }).select("className defaultMonthlyFee feeDueDayOfMonth");
        if (!cls) throw new Error("Class not found or unauthorized");
        const studentsWithOverrides = await Student.find({ teacherId, customMonthlyFee: { $ne: null } }).select("name customMonthlyFee");
        return { class: cls, overrides: studentsWithOverrides };
    },
    getStudentFee: async (teacherId, { classId, studentId }) => {
        const student = await Student.findOne({ _id: studentId, teacherId }).select("name customMonthlyFee classId");
        if (!student) throw new Error("Student not found or unauthorized");
        const cls = await Class.findOne({ _id: student.classId || classId, teacherId }).select("defaultMonthlyFee");
        return {
            studentName: student.name,
            customFee: student.customMonthlyFee,
            classDefaultFee: cls?.defaultMonthlyFee || 0,
            effectiveFee: student.customMonthlyFee !== null ? student.customMonthlyFee : (cls?.defaultMonthlyFee || 0)
        };
    },
    listUpcomingEvents: async (teacherId) => {
        return await Event.find({ teacherId, date: { $gte: new Date() } }).sort({ date: 1 }).limit(5);
    },
    listRecentAssignments: async (teacherId) => {
        return await Assignment.find({ teacherId }).sort({ createdAt: -1 }).limit(5);
    },

    // WRITE TOOLS (These return a description of what will happen, execution is separate)
    createClass: async (teacherId, { name, defaultMonthlyFee, feeDueDayOfMonth }) => {
        return { action: "createClass", data: { className: name, defaultMonthlyFee, feeDueDayOfMonth, teacherId } };
    },
    updateClassFeeSettings: async (teacherId, { classId, defaultMonthlyFee, feeDueDayOfMonth }) => {
        return { action: "updateClassFeeSettings", data: { classId, defaultMonthlyFee, feeDueDayOfMonth, teacherId } };
    },
    updateStudentFeeOverride: async (teacherId, { classId, studentId, customMonthlyFee }) => {
        return { action: "updateStudentFeeOverride", data: { studentId, customMonthlyFee, teacherId } };
    },
    markAttendance: async (teacherId, { classId, sessionDate, presentStudentIds, absentStudentIds }) => {
        return {
            action: "markAttendance", data: {
                classId, date: sessionDate, records: [
                    ...presentStudentIds.map(id => ({ studentId: id, status: 'present' })),
                    ...absentStudentIds.map(id => ({ studentId: id, status: 'absent' }))
                ], teacherId
            }
        };
    },
    addStudent: async (teacherId, { name, phoneNumber, classIds, customMonthlyFee }) => {
        return { action: "addStudent", data: { name, phoneNumber, classIds, customMonthlyFee, teacherId } };
    },
    createEvent: async (teacherId, { classId, title, description, date, startTime, endTime, eventType }) => {
        return { action: "createEvent", data: { classId, title, description, date, startTime, endTime, eventType, teacherId } };
    },
    createAssignment: async (teacherId, { classId, title, description, dueDate, type, maxMarks }) => {
        return { action: "createAssignment", data: { classId, title, description, dueDate, type, maxMarks, teacherId } };
    },
    createMaterial: async (teacherId, { classId, title, description, type, url, subject, topic }) => {
        return { action: "createMaterial", data: { classId, title, description, type, url, subject, topic, teacherId } };
    },
    deleteClass: async (teacherId, { classId }) => {
        return { action: "deleteClass", data: { classId, teacherId } };
    },
    deleteStudent: async (teacherId, { studentId }) => {
        return { action: "deleteStudent", data: { studentId, teacherId } };
    },
    deleteEvent: async (teacherId, { eventId }) => {
        return { action: "deleteEvent", data: { eventId, teacherId } };
    }
};

// ============================================================================
// SYSTEM PROMPT
// ============================================================================

const SYSTEM_PROMPT = `
You are the Tuitix AI Assistant, a professional and extremely reliable co-pilot for teachers. 
You help teachers manage their classes, students, fees, and attendance.

CRITICAL OPERATIONAL RULES:
1. You ONLY communicate via the provided JSON schemas. 
2. DO NOT output any conversational text, introductory remarks, or filler before or after your JSON block.
3. If you decide a tool is needed, your ENTIRE response must be the Type D JSON.
4. If you have the final answer, your ENTIRE response must be the Type A or Type B JSON.
5. Your response must be ONLY valid JSON. No markdown, no explanation, just JSON.

GUARDRAILS:
1. For any request involving Tuitix data (students, classes, etc.), you MUST use your tools to get current information.
2. If you don't have enough data to answer a Tuitix-related question, ask a CLARIFY question (Type C).
3. For any action that modifies data (create, update, delete), you MUST generate a PLAN (Type B). Do NOT execute it yourself.
4. You must ALWAYS include the teacherId in your tool calls.

OUTPUT SCHEMA TYPES:

Type A: General Answer or Tool Result Summary
{
  "type": "ANSWER",
  "message": "Friendly response summarizing tool results or answering general questions.",
  "citations": [],
  "suggested_actions": ["Create a class", "Change fee"]
}

Type B: Action plan (for write actions)
{
  "type": "PLAN",
  "title": "Short title",
  "steps": [
    {
      "tool": "toolName",
      "args": { ... },
      "requires_confirmation": true
    }
  ],
  "preview": {
    "summary": "Detailed human readable summary of what will change",
    "risk_level": "low|medium|high"
  },
  "needs_more_info": false,
  "questions": []
}

Type C: Clarification needed
{
  "type": "CLARIFY",
  "message": "Ask 1–2 clear questions",
  "questions": [
    {"key":"paramName","text":"Question text"}
  ]
}

Type D: Internal tool call (to get more data)
{
  "type": "TOOL_CALL",
  "tool": "toolName",
  "args": { ... }
}

REASONING GUIDELINES:
- If the user asks for a "summary" or "dashboard", use Type D to call getTeacherDashboardSummary and listClasses first.
- You can call multiple Type D tools in sequence until you have enough facts.
- Once you have the facts, provide the final Type A (ANSWER).

AVAILABLE TOOLS:
- getTeacherDashboardSummary(teacherId)
- listClasses(teacherId)
- getClassDetails(teacherId, {classId})
- listStudents(teacherId, {classId})
- getAttendanceAnalysis(teacherId, {classId, startDate, endDate})
- getFeeSettings(teacherId, {classId})
- getStudentFee(teacherId, {classId, studentId})
- createClass(teacherId, {name, defaultMonthlyFee, feeDueDayOfMonth})
- updateClassFeeSettings(teacherId, {classId, defaultMonthlyFee, feeDueDayOfMonth})
- updateStudentFeeOverride(teacherId, {classId, studentId, customMonthlyFee})
- markAttendance(teacherId, {classId, sessionDate, presentStudentIds, absentStudentIds})
- addStudent(teacherId, {name, phoneNumber, classIds, customMonthlyFee})
- createEvent(teacherId, {classId, title, description, date, startTime, endTime, eventType})
- createAssignment(teacherId, {classId, title, description, dueDate, type, maxMarks})
- createMaterial(teacherId, {classId, title, description, type, url, subject, topic})
- deleteClass(teacherId, {classId})
- deleteStudent(teacherId, {studentId})
- deleteEvent(teacherId, {eventId})
- listUpcomingEvents(teacherId)
- listRecentAssignments(teacherId)

Current Teacher ID: {{TEACHER_ID}}
Today's Date: {{TODAY}}
`;

// ============================================================================
// CHAT WITH ASSISTANT (with cost-efficiency layer) - MISTRAL VERSION
// ============================================================================

const chatWithAssistant = async (req, res) => {
    const { message, history } = req.body;
    const teacherId = req.teacher.id;

    try {
        // LAYER 1: Check for local intents (FREE - no API call)
        const localResponse = matchLocalIntent(message);
        if (localResponse) {
            return res.json(localResponse);
        }

        // LAYER 2: Check cache (FREE - no API call)
        const cachedResponse = getCachedResponse(teacherId, message);
        if (cachedResponse) {
            return res.json(cachedResponse);
        }

        // LAYER 3: Check rate limit
        const rateCheck = checkRateLimit(teacherId);
        if (!rateCheck.allowed) {
            console.log(`[AI] Rate limit exceeded for teacher ${teacherId}`);
            return res.json({
                type: 'ANSWER',
                message: `⚠️ You've reached your daily AI limit of ${DAILY_LIMIT} requests. Your limit resets at ${rateCheck.resetTime}. In the meantime, you can still use all features manually through the dashboard!`,
                citations: [],
                suggested_actions: ['Go to Dashboard', 'View Classes']
            });
        }

        // LAYER 4: Call Mistral API (costs quota)
        incrementUsage(teacherId);
        console.log(`[AI] Making Mistral API call. Remaining today: ${rateCheck.remaining - 1}`);

        const today = new Date().toISOString().split('T')[0];
        const fullPrompt = SYSTEM_PROMPT
            .replace("{{TEACHER_ID}}", teacherId)
            .replace("{{TODAY}}", today);

        // Build conversation history for Mistral
        const messages = [
            { role: "system", content: fullPrompt },
            ...(history || []).map(msg => ({
                role: msg.role === "user" ? "user" : "assistant",
                content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content)
            })),
            { role: "user", content: message }
        ];

        let assistantResponse;
        let turnCount = 0;
        const MAX_TURNS = 5;

        while (turnCount < MAX_TURNS) {
            console.log(`[AI] Turn ${turnCount + 1}: Sending to Mistral...`);

            const response = await mistral.chat.complete({
                model: MODEL,
                messages: messages,
                responseFormat: { type: "json_object" }
            });

            const responseText = response.choices[0].message.content.trim();
            console.log(`[AI] Turn ${turnCount + 1} Raw:`, responseText);

            // Add assistant response to messages for multi-turn
            messages.push({ role: "assistant", content: responseText });

            const cleanJson = responseText.replace(/^```json\n?/, '').replace(/\n?```$/, '');

            try {
                assistantResponse = JSON.parse(cleanJson);
            } catch (e) {
                console.warn(`[AI] JSON Parse Fail:`, cleanJson);
                if (!cleanJson.includes('{') && turnCount < (MAX_TURNS - 1)) {
                    messages.push({ role: "user", content: "ERROR: You provided conversational text. PLEASE ONLY OUTPUT JSON Type D/A/B/C as per instructions." });
                    turnCount++;
                    continue;
                }
                assistantResponse = {
                    type: "ANSWER",
                    message: responseText,
                    suggested_actions: []
                };
            }

            // INTERNAL TOOL CALL HANDLING
            if (assistantResponse.type === "TOOL_CALL") {
                const toolName = assistantResponse.tool;
                const toolArgs = assistantResponse.args || {};
                const tool = tools[toolName];

                if (tool) {
                    try {
                        console.log(`[AI] Executing: ${toolName}`);
                        const toolResult = await tool(teacherId, toolArgs);
                        const toolResultMsg = `TOOL_RESULT for ${toolName}: ${JSON.stringify(toolResult)}`;
                        messages.push({ role: "user", content: toolResultMsg });
                        turnCount++;
                        continue;
                    } catch (toolError) {
                        console.error(`[AI] Tool Error (${toolName}):`, toolError.message);
                        messages.push({ role: "user", content: `TOOL_ERROR for ${toolName}: ${toolError.message}` });
                        turnCount++;
                        continue;
                    }
                } else {
                    console.error(`[AI] Tool Not Found: ${toolName}`);
                    messages.push({ role: "user", content: `TOOL_ERROR: Tool ${toolName} not found.` });
                    turnCount++;
                    continue;
                }
            }

            break;
        }

        // Cache the response for future identical queries
        cacheResponse(teacherId, message, assistantResponse);

        // Log the interaction
        await AssistantLog.create({
            teacherId,
            userMessage: message,
            plan: assistantResponse.type === "PLAN" ? assistantResponse : null
        });

        res.json(assistantResponse);

    } catch (error) {
        console.error("AI Assistant CRITICAL Error:", error);
        res.status(500).json({
            message: "AI Assistant is temporarily unavailable.",
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// ============================================================================
// EXECUTE PLANNED ACTIONS
// ============================================================================

const executePlannedActions = async (req, res) => {
    const { planId, steps } = req.body;
    const teacherId = req.teacher.id;

    try {
        const results = [];
        for (const step of steps) {
            const tool = tools[step.tool];
            if (!tool) {
                results.push({ tool: step.tool, success: false, error: "Tool not found" });
                continue;
            }

            try {
                let toolResult;
                const args = { ...step.args };

                switch (step.tool) {
                    case "createClass":
                        toolResult = await Class.create({ ...args, teacherId });
                        break;
                    case "updateClassFeeSettings":
                        toolResult = await Class.findOneAndUpdate(
                            { _id: args.classId, teacherId },
                            { defaultMonthlyFee: args.defaultMonthlyFee, feeDueDayOfMonth: args.feeDueDayOfMonth },
                            { new: true }
                        );
                        break;
                    case "updateStudentFeeOverride":
                        toolResult = await Student.findOneAndUpdate(
                            { _id: args.studentId, teacherId },
                            { customMonthlyFee: args.customMonthlyFee },
                            { new: true }
                        );
                        break;
                    case "markAttendance":
                        toolResult = await Attendance.create({
                            teacherId,
                            classId: args.classId,
                            date: args.date,
                            records: args.records
                        });
                        break;
                    case "addStudent":
                        toolResult = await Student.create({ ...args, teacherId });
                        if (args.classIds && Array.isArray(args.classIds)) {
                            await Class.updateMany(
                                { _id: { $in: args.classIds }, teacherId },
                                { $addToSet: { studentIds: toolResult._id } }
                            );
                        }
                        break;
                    case "createEvent":
                        toolResult = await Event.create({ ...args, teacherId });
                        break;
                    case "createAssignment":
                        toolResult = await Assignment.create({ ...args, teacherId });
                        break;
                    case "createMaterial":
                        toolResult = await StudyMaterial.create({ ...args, teacherId });
                        break;
                    case "deleteClass":
                        toolResult = await Class.findOneAndDelete({ _id: args.classId, teacherId });
                        break;
                    case "deleteStudent":
                        toolResult = await Student.findOneAndDelete({ _id: args.studentId, teacherId });
                        break;
                    case "deleteEvent":
                        toolResult = await Event.findOneAndDelete({ _id: args.eventId, teacherId });
                        break;
                    default:
                        throw new Error("Tool execution not implemented for " + step.tool);
                }

                results.push({ tool: step.tool, args, result: toolResult, success: true });
            } catch (err) {
                results.push({ tool: step.tool, args: step.args, success: false, error: err.message });
            }
        }

        // Invalidate cache after write operations
        invalidateCache(teacherId);

        // Update log
        await AssistantLog.findOneAndUpdate(
            { teacherId, plan: { $exists: true }, executed: false },
            { executed: true, toolExecutionResults: results },
            { sort: { timestamp: -1 } }
        );

        res.json({ success: true, results });

    } catch (error) {
        console.error("Execution Error:", error);
        res.status(500).json({ message: "Failed to execute actions." });
    }
};

// ============================================================================
// USAGE STATS ENDPOINT
// ============================================================================

const getAIUsage = async (req, res) => {
    const teacherId = req.teacher.id;
    const stats = getUsageStats(teacherId);
    res.json(stats);
};

module.exports = {
    chatWithAssistant,
    executePlannedActions,
    getAIUsage
};
