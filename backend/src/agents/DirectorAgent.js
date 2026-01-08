const { Mistral } = require("@mistralai/mistralai");

// Initialize Mistral
const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });
const MODEL = "mistral-small-latest";

/**
 * Director Agent - Main orchestrator for the Agentic Learning System
 * Analyzes input, determines sub-concepts based on depth, and routes to appropriate agent
 */
class DirectorAgent {
    constructor() {
        this.depthConfig = {
            low: { minLessons: 3, maxLessons: 4, coverage: 'basic' },
            medium: { minLessons: 5, maxLessons: 7, coverage: 'comprehensive' },
            high: { minLessons: 8, maxLessons: 12, coverage: 'deep-mastery' }
        };
    }

    /**
     * Robust AI caller with retry and JSON repair
     */
    async callAI(prompt, maxRetries = 3) {
        let attempts = 0;
        let currentPrompt = prompt;
        let lastError = null;

        while (attempts < maxRetries) {
            try {
                console.log(`[DirectorAgent] AI call attempt ${attempts + 1}/${maxRetries}`);
                const response = await mistral.chat.complete({
                    model: MODEL,
                    messages: [
                        {
                            role: "system",
                            content: `You are the Director Agent of an advanced educational AI system. 
You analyze learning topics and create structured curricula.
ALWAYS respond with valid, parseable JSON only.
Do NOT include markdown formatting like \`\`\`json.
Be thorough, accurate, and pedagogically sound.`
                        },
                        { role: "user", content: currentPrompt }
                    ],
                    responseFormat: { type: "json_object" },
                    temperature: 0.3
                });

                let content = response.choices[0].message.content.trim();

                // Clean markdown if it slips through
                if (content.startsWith('```')) {
                    content = content.replace(/^```json\s?/, '').replace(/^```\s?/, '').replace(/```$/, '').trim();
                }

                return JSON.parse(content);
            } catch (error) {
                lastError = error;
                console.warn(`[DirectorAgent] Attempt ${attempts + 1} failed: ${error.message}`);
                currentPrompt = `Previous attempt failed with error: ${error.message}.\n\nPlease correct and return ONLY valid JSON for:\n\n${prompt}`;
                attempts++;
                await new Promise(r => setTimeout(r, 1000 * attempts));
            }
        }

        throw new Error(`AI failed after ${maxRetries} attempts: ${lastError.message}`);
    }

    /**
     * Analyze topic and determine curriculum structure
     */
    async analyze(topic, learnerType, depth) {
        console.log(`[DirectorAgent] Analyzing topic: "${topic}" for ${learnerType} at ${depth} depth`);

        const config = this.depthConfig[depth];

        const prompt = `Analyze the educational topic: "${topic}"

Learner Type: ${learnerType === 'jee-neet' ? 'JEE/NEET Competitive Exam Aspirant' : 'General/Common Learner'}
Depth Level: ${depth.toUpperCase()} (${config.coverage})
Required Lessons: ${config.minLessons} to ${config.maxLessons}

CRITICAL REQUIREMENTS:
1. ALL lessons MUST be DIRECTLY related to "${topic}" - NO unrelated topics
2. Each lesson title MUST clearly indicate what specific aspect of "${topic}" it covers
3. For small/specific concepts, go IN-DEPTH into that concept only
4. DO NOT include topics outside the scope of "${topic}"
5. Lessons should progress logically from basics to advanced aspects of "${topic}"

${learnerType === 'jee-neet' ? `
For JEE/NEET:
- Reference official JEE/NEET syllabus for "${topic}"
- Each lesson should cover a specific sub-topic of "${topic}" as per syllabus
- Include numerical problem-solving aspects of "${topic}"
- Cover all exam-relevant aspects of "${topic}" only
` : `
For General Learner:
- Focus on conceptual understanding of "${topic}"
- Include real-world applications of "${topic}"
- Progress from basics to advanced within "${topic}" scope only
`}

EXAMPLE for topic "Newton's Laws of Motion":
- Lesson 1: "First Law of Motion (Inertia)" - NOT "Kinematics" or "Friction"
- Lesson 2: "Second Law of Motion (F=ma)"
- Lesson 3: "Third Law of Motion (Action-Reaction)"
etc.

Respond with JSON:
{
    "topic": "${topic}",
    "subject": "physics|chemistry|mathematics|biology|other",
    "syllabusCoverage": ["list of syllabus topics WITHIN ${topic}"],
    "prerequisites": ["required prior knowledge"],
    "subConcepts": [
        {
            "lessonNumber": 1,
            "title": "Clear title indicating which part of ${topic} this covers",
            "subConcept": "Specific sub-concept of ${topic} ONLY",
            "keyTopics": ["topic1 related to ${topic}", "topic2 related to ${topic}"],
            "hasFormulas": true/false,
            "estimatedTime": minutes
        }
    ],
    "totalEstimatedTime": total_minutes,
    "examRelevance": {
        "jeeMain": 0-100,
        "jeeAdvanced": 0-100,
        "neet": 0-100
    },
    "difficulty": "beginner|intermediate|advanced"
}`;

        const analysis = await this.callAI(prompt);

        // Validate and ensure we have the right number of lessons
        if (!analysis.subConcepts || !Array.isArray(analysis.subConcepts)) {
            throw new Error('Invalid analysis: missing subConcepts array');
        }

        // Ensure lesson count is within depth bounds
        const lessonCount = analysis.subConcepts.length;
        if (lessonCount < config.minLessons) {
            console.warn(`[DirectorAgent] Only ${lessonCount} lessons, expected min ${config.minLessons}`);
        }

        return {
            ...analysis,
            depth,
            learnerType,
            lessonCount: analysis.subConcepts.length
        };
    }

    /**
     * Generate curriculum structure from analysis
     */
    generateCurriculum(analysis) {
        // Safely extract subConcepts with defaults
        const subConcepts = Array.isArray(analysis?.subConcepts) ? analysis.subConcepts : [];

        // Map outline with null-safe property access
        const outline = subConcepts.map((sc, idx) => ({
            lessonNumber: idx + 1,
            title: sc?.title || `Lesson ${idx + 1}`,
            subConcept: sc?.subConcept || sc?.title || `Sub-concept ${idx + 1}`,
            keyTopics: Array.isArray(sc?.keyTopics) ? sc.keyTopics : [],
            hasFormulas: sc?.hasFormulas || false,
            estimatedTime: sc?.estimatedTime || 15,
            hasQuiz: true
        }));

        console.log(`[DirectorAgent] Generated curriculum with ${outline.length} lessons:`,
            outline.map(l => l.title).join(', '));

        return {
            totalLessons: outline.length,
            estimatedTotalTime: analysis?.totalEstimatedTime ||
                outline.reduce((sum, s) => sum + (s.estimatedTime || 15), 0),
            outline,
            topic: analysis?.topic || 'Unknown Topic',
            syllabusTopics: Array.isArray(analysis?.syllabusCoverage) ? analysis.syllabusCoverage : [],
            examRelevance: analysis?.examRelevance || { jeeMain: 0, jeeAdvanced: 0, neet: 0 },
            generatedAt: new Date()
        };
    }

    /**
     * Route to appropriate specialist agent
     */
    getSpecialistAgent(learnerType) {
        // Import dynamically to avoid circular dependencies
        if (learnerType === 'jee-neet') {
            const JEENEETAgent = require('./JEENEETAgent');
            return new JEENEETAgent();
        }
        const CommonLearnerAgent = require('./CommonLearnerAgent');
        return new CommonLearnerAgent();
    }
}

module.exports = DirectorAgent;
