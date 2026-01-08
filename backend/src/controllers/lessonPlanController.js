const LessonPlan = require('../models/LessonPlan');
const Event = require('../models/Event');
const { Mistral } = require('@mistralai/mistralai');

const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

// Helper: Call Mistral AI with structured output
const callMistralForLessonPlan = async (prompt) => {
    try {
        const response = await mistral.chat.complete({
            model: 'mistral-small-latest',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.3, // Lower temperature for more consistent structured output
            responseFormat: { type: 'json_object' }
        });

        const content = response.choices[0].message.content;
        return JSON.parse(content);
    } catch (error) {
        console.error('[LessonPlan AI] Mistral error:', error);
        throw new Error('AI generation failed');
    }
};

// Helper: Map depth level to description
const getDepthDescription = (level) => {
    const descriptions = {
        1: 'Basic/Introductory level - focus on foundational concepts only',
        2: 'Elementary level - cover basics with some application',
        3: 'Intermediate level - balanced theory and application',
        4: 'Advanced level - include complex concepts and analysis',
        5: 'Expert level - deep dive with advanced applications and critical thinking'
    };
    return descriptions[level] || descriptions[3];
};

// Helper: Map pace level to description
const getPaceDescription = (level) => {
    const descriptions = {
        1: 'Very slow pace with extensive scaffolding, repetition, and practice time',
        2: 'Slow pace with good scaffolding and review sessions',
        3: 'Moderate pace with balanced new content and practice',
        4: 'Fast pace covering more content per class',
        5: 'Very fast pace for advanced students, minimal repetition'
    };
    return descriptions[level] || descriptions[3];
};

// Helper: Calculate end time (add 45 minutes)
const calculateEndTime = (startTime) => {
    const [hours, minutes] = startTime.split(':').map(Number);
    const endMinutes = minutes + 45;
    const endHours = hours + Math.floor(endMinutes / 60);
    return `${String(endHours % 24).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;
};

// ============================================================================
// GENERATE LESSON PLAN
// ============================================================================
const generateLessonPlan = async (req, res) => {
    const teacherId = req.teacher.id;
    const {
        topic,
        subject,
        grade,
        customInstructions,
        numberOfClasses,
        depth,
        pace,
        assessmentFrequency,
        resourceTypes,
        subtopics,
        constraints
    } = req.body;

    // Validation
    if (!topic || !subject || !grade) {
        return res.status(400).json({ message: 'Topic, subject, and grade are required.' });
    }

    try {
        // Build comprehensive prompt
        const prompt = `You are an expert curriculum designer and experienced teacher. Create a detailed, practical lesson plan.

INPUTS:
- Topic: "${topic}"
- Subject: ${subject}
- Age Range / Grade Level: ${grade}
- Number of Classes: ${numberOfClasses || 5}
- Depth Level: ${getDepthDescription(depth || 3)}
- Pace: ${getPaceDescription(pace || 3)}
- Assessment Frequency: ${assessmentFrequency || 3}/5 (1=minimal assessments, 5=assessment every class)
- Preferred Resources: ${(resourceTypes || []).join(', ') || 'Any appropriate resources'}
${subtopics?.length ? `- Specific Subtopics to Cover: ${subtopics.join(', ')}` : ''}
${customInstructions ? `- Teacher's Custom Instructions: ${customInstructions}` : ''}
${constraints ? `- Constraints/Considerations: ${constraints}` : ''}

REQUIREMENTS:
1. Create exactly ${numberOfClasses || 5} class sessions
2. Each class should be approximately 45 minutes
3. Include clear, measurable learning objectives
4. Suggest engaging activities appropriate for ${grade} students
5. Include homework assignments for deeper learning
6. Create assessments based on the frequency parameter
7. Provide practical teacher notes with tips

RESPOND WITH THIS EXACT JSON STRUCTURE:
{
    "overview": "A 2-3 sentence overview of the entire lesson plan",
    "learningOutcomes": ["outcome1", "outcome2", "outcome3"],
    "classes": [
        {
            "classNumber": 1,
            "title": "Class title",
            "duration": "45 minutes",
            "objectives": ["Students will be able to...", "..."],
            "topics": ["subtopic1", "subtopic2"],
            "activities": [
                {
                    "type": "lecture",
                    "description": "Brief intro to concept X",
                    "duration": "10 min"
                },
                {
                    "type": "activity",
                    "description": "Hands-on exercise doing Y",
                    "duration": "20 min"
                }
            ],
            "resources": [
                {
                    "type": "video",
                    "title": "Resource title",
                    "description": "What this resource covers",
                    "searchQuery": "YouTube search query for this resource"
                }
            ],
            "homework": "Assignment description if any",
            "teacherNotes": "Tips for delivering this class effectively"
        }
    ],
    "assessments": [
        {
            "title": "Quiz 1: Topic Name",
            "type": "quiz",
            "afterClass": 3,
            "topics": ["topic1", "topic2"],
            "description": "Brief quiz description",
            "suggestedQuestions": ["Sample question 1?", "Sample question 2?"]
        }
    ]
}

Activity types: lecture, discussion, activity, practice, lab, project
Resource types: video, worksheet, simulation, reading, quiz, other
Assessment types: quiz, test, project, presentation, homework, classwork

Ensure all content is age-appropriate, pedagogically sound, and practical for real classroom use.`;

        console.log('[LessonPlan] Generating plan for:', topic, subject, grade);

        // Call AI
        const aiResponse = await callMistralForLessonPlan(prompt);

        // Validate response structure
        if (!aiResponse.classes || !Array.isArray(aiResponse.classes)) {
            throw new Error('Invalid AI response structure');
        }

        // Create lesson plan document
        const lessonPlan = await LessonPlan.create({
            teacherId,
            topic,
            subject,
            grade,
            customInstructions,
            parameters: {
                numberOfClasses: numberOfClasses || 5,
                depth: depth || 3,
                pace: pace || 3,
                assessmentFrequency: assessmentFrequency || 3
            },
            resourceTypes: resourceTypes || [],
            subtopics: subtopics || [],
            constraints,
            overview: aiResponse.overview || '',
            learningOutcomes: aiResponse.learningOutcomes || [],
            classes: aiResponse.classes,
            assessments: aiResponse.assessments || [],
            status: 'draft',
            generatedAt: new Date()
        });

        console.log('[LessonPlan] Plan generated successfully:', lessonPlan._id);

        res.json({
            message: 'Lesson plan generated successfully',
            lessonPlan: {
                _id: lessonPlan._id,
                topic: lessonPlan.topic,
                subject: lessonPlan.subject,
                grade: lessonPlan.grade,
                overview: lessonPlan.overview,
                learningOutcomes: lessonPlan.learningOutcomes,
                classes: lessonPlan.classes,
                assessments: lessonPlan.assessments,
                parameters: lessonPlan.parameters,
                status: lessonPlan.status
            }
        });

    } catch (error) {
        console.error('[LessonPlan] Generation error:', error);
        res.status(500).json({
            message: 'Failed to generate lesson plan',
            error: error.message
        });
    }
};

// ============================================================================
// SAVE/CONFIRM LESSON PLAN
// ============================================================================
const confirmLessonPlan = async (req, res) => {
    const { id } = req.params;
    const teacherId = req.teacher.id;
    const {
        classes, // Allow inline edits
        assessments, // Allow inline edits
        scheduleConfig // { startDate, daysOfWeek, defaultTime }
    } = req.body;

    try {
        const lessonPlan = await LessonPlan.findOne({ _id: id, teacherId });
        if (!lessonPlan) {
            return res.status(404).json({ message: 'Lesson plan not found' });
        }

        // Update classes if edited
        if (classes && Array.isArray(classes)) {
            lessonPlan.classes = classes;
        }

        // Update assessments if edited
        if (assessments && Array.isArray(assessments)) {
            lessonPlan.assessments = assessments;
        }

        let createdEvents = [];

        // Create calendar events
        if (scheduleConfig && scheduleConfig.startDate && scheduleConfig.daysOfWeek?.length) {
            lessonPlan.scheduleConfig = scheduleConfig;

            const events = [];
            // Parse start date explicitly to avoid timezone issues
            const [y, m, d] = scheduleConfig.startDate.split('-').map(Number);
            // Create date at 12:00 PM UTC to prevent date shifting
            let currentDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

            let classIndex = 0;
            const startTime = scheduleConfig.defaultTime || '09:00';
            const endTime = calculateEndTime(startTime);

            // Schedule all class sessions
            while (classIndex < lessonPlan.classes.length) {
                const dayOfWeek = currentDate.getUTCDay(); // Use UTC day
                if (scheduleConfig.daysOfWeek.includes(dayOfWeek)) {
                    const classSession = lessonPlan.classes[classIndex];

                    // Create Event document
                    const event = await Event.create({
                        teacherId,
                        lessonPlanId: lessonPlan._id,
                        eventType: 'lesson',
                        title: `${lessonPlan.topic}: ${classSession.title}`,
                        description: classSession.objectives?.join(', ') || '',
                        date: currentDate, // Mongoose will save this as is (UTC)
                        startTime,
                        endTime
                    });

                    events.push({
                        classNumber: classIndex + 1,
                        date: new Date(currentDate),
                        startTime,
                        endTime,
                        eventId: event._id.toString()
                    });

                    createdEvents.push(event);
                    classIndex++;
                }
                currentDate.setUTCDate(currentDate.getUTCDate() + 1); // Increment UTC day

                // Safety: don't go more than 90 days out
                if (events.length > 0 &&
                    (currentDate - new Date(scheduleConfig.startDate)) > 90 * 24 * 60 * 60 * 1000) {
                    break;
                }
            }

            // Schedule assessments/quizzes based on their afterClass value
            for (const assessment of lessonPlan.assessments) {
                const afterClassEvent = events.find(e => e.classNumber === assessment.afterClass);
                if (afterClassEvent) {
                    // Schedule quiz for the day after the class
                    const quizDate = new Date(afterClassEvent.date);
                    quizDate.setUTCDate(quizDate.getUTCDate() + 1);

                    const quizEvent = await Event.create({
                        teacherId,
                        lessonPlanId: lessonPlan._id,
                        eventType: 'quiz',
                        title: assessment.title,
                        description: assessment.description || assessment.topics?.join(', ') || '',
                        date: quizDate,
                        startTime,
                        endTime
                    });

                    createdEvents.push(quizEvent);
                }
            }

            lessonPlan.calendarEvents = events;
        }

        lessonPlan.status = 'confirmed';
        lessonPlan.confirmedAt = new Date();
        await lessonPlan.save();

        console.log('[LessonPlan] Confirmed with', createdEvents.length, 'calendar events');

        res.json({
            message: 'Lesson plan confirmed',
            lessonPlan,
            scheduledClasses: lessonPlan.calendarEvents.length,
            totalEventsCreated: createdEvents.length
        });

    } catch (error) {
        console.error('[LessonPlan] Confirm error:', error);
        res.status(500).json({ message: 'Failed to confirm lesson plan' });
    }
};

// ============================================================================
// GET MY LESSON PLANS
// ============================================================================
const getMyLessonPlans = async (req, res) => {
    const teacherId = req.teacher.id;
    const { status } = req.query;

    try {
        const query = { teacherId };
        if (status) query.status = status;

        const lessonPlans = await LessonPlan.find(query)
            .sort({ createdAt: -1 })
            .select('topic subject grade status parameters createdAt confirmedAt')
            .lean();

        res.json({ lessonPlans });

    } catch (error) {
        console.error('[LessonPlan] Get plans error:', error);
        res.status(500).json({ message: 'Failed to fetch lesson plans' });
    }
};

// ============================================================================
// GET SINGLE LESSON PLAN
// ============================================================================
const getLessonPlan = async (req, res) => {
    const { id } = req.params;
    const teacherId = req.teacher.id;

    try {
        const lessonPlan = await LessonPlan.findOne({ _id: id, teacherId });
        if (!lessonPlan) {
            return res.status(404).json({ message: 'Lesson plan not found' });
        }

        res.json({ lessonPlan });

    } catch (error) {
        console.error('[LessonPlan] Get plan error:', error);
        res.status(500).json({ message: 'Failed to fetch lesson plan' });
    }
};

// ============================================================================
// UPDATE LESSON PLAN (Inline edits)
// ============================================================================
const updateLessonPlan = async (req, res) => {
    const { id } = req.params;
    const teacherId = req.teacher.id;
    const updates = req.body;

    try {
        const lessonPlan = await LessonPlan.findOneAndUpdate(
            { _id: id, teacherId },
            { $set: updates },
            { new: true }
        );

        if (!lessonPlan) {
            return res.status(404).json({ message: 'Lesson plan not found' });
        }

        res.json({ lessonPlan });

    } catch (error) {
        console.error('[LessonPlan] Update error:', error);
        res.status(500).json({ message: 'Failed to update lesson plan' });
    }
};

// ============================================================================
// DELETE LESSON PLAN
// ============================================================================
const deleteLessonPlan = async (req, res) => {
    const { id } = req.params;
    const teacherId = req.teacher.id;

    try {
        const lessonPlan = await LessonPlan.findOneAndDelete({ _id: id, teacherId });
        if (!lessonPlan) {
            return res.status(404).json({ message: 'Lesson plan not found' });
        }

        res.json({ message: 'Lesson plan deleted' });

    } catch (error) {
        console.error('[LessonPlan] Delete error:', error);
        res.status(500).json({ message: 'Failed to delete lesson plan' });
    }
};

module.exports = {
    generateLessonPlan,
    confirmLessonPlan,
    getMyLessonPlans,
    getLessonPlan,
    updateLessonPlan,
    deleteLessonPlan
};
