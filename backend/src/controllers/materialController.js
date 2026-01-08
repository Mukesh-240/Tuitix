const StudyMaterial = require('../models/StudyMaterial');
const MaterialProgress = require('../models/MaterialProgress');
const { awardPoints } = require('../utils/gamificationEngine');
const logActivity = require('../utils/activityLogger');

// @desc    Create study material
// @route   POST /api/materials
// @access  Private (Teacher)
const createMaterial = async (req, res) => {
    const {
        classId, title, description, type, subject, topic, isPinned, tags
    } = req.body;

    // URL can come from body or be the path of uploaded file
    let url = req.body.url;
    if (req.file) {
        url = `http://localhost:5000/uploads/materials/${req.file.filename}`;
    }

    if (!classId || !title || !type || !url) {
        return res.status(400).json({ message: 'Please add all required fields' });
    }

    try {
        const material = await StudyMaterial.create({
            teacherId: req.teacher.id,
            classId,
            title,
            description,
            type,
            url,
            // Removed duration and difficulty requirement from creation form logic
            duration: req.body.duration || 0,
            subject: subject || 'General',
            topic,
            difficulty: req.body.difficulty || 'intermediate',
            tags: Array.isArray(tags) ? tags : [],
            isPinned: isPinned === 'true' || isPinned === true
        });

        res.status(201).json(material);

        // Log activity after sending response
        logActivity(
            req.teacher.id,
            'material_added',
            'New Material Uploaded',
            `Material "${title}" has been added to a class.`,
            material._id
        );
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get materials
// @route   GET /api/materials
// @access  Private
const getMaterials = async (req, res) => {
    const { classId, subject, type } = req.query;

    try {
        let query = {};
        if (req.teacher) {
            query.teacherId = req.teacher.id;
        } else if (req.student) {
            query.classId = { $in: req.student.classIds };
        }

        if (classId) query.classId = classId;
        if (subject) query.subject = subject;
        if (type) query.type = type;

        const materials = await StudyMaterial.find(query).sort({ isPinned: -1, createdAt: -1 });
        res.status(200).json(materials);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Update material progress
// @route   POST /api/materials/:id/progress
// @access  Private (Student)
const updateProgress = async (req, res) => {
    const { progressPercent, timeSpent, understanding, isBookmarked } = req.body;

    try {
        let progress = await MaterialProgress.findOne({
            materialId: req.params.id,
            studentId: req.student.id
        });

        if (progress) {
            progress.progressPercent = progressPercent !== undefined ? progressPercent : progress.progressPercent;
            progress.timeSpent = (progress.timeSpent || 0) + (timeSpent || 0);
            progress.understanding = understanding || progress.understanding;
            progress.isBookmarked = isBookmarked !== undefined ? isBookmarked : progress.isBookmarked;
            progress.lastAccessed = new Date();
            await progress.save();
        } else {
            progress = await MaterialProgress.create({
                materialId: req.params.id,
                studentId: req.student.id,
                progressPercent: progressPercent || 0,
                timeSpent: timeSpent || 0,
                understanding: understanding || 'not_rated',
                isBookmarked: isBookmarked || false,
                lastAccessed: new Date()
            });
        }

        if (progressPercent === 100 && (progress.progressPercent < 100 || !progress.progressPercent)) {
            await awardPoints(req.student.id, 5, 5, `Completed Material`, req.params.id);
        }

        res.status(200).json(progress);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get student progress for all materials in a class
// @route   GET /api/materials/progress/:classId
// @access  Private (Student)
const getMyProgress = async (req, res) => {
    try {
        const progress = await MaterialProgress.find({ studentId: req.student.id })
            .populate('materialId');
        res.status(200).json(progress);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    createMaterial,
    getMaterials,
    updateProgress,
    getMyProgress
};
