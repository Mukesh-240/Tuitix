const Event = require('../models/Event');

// @desc    Get events
// @route   GET /api/events
// @access  Private
const getEvents = async (req, res) => {
    try {
        // If teacher, get all events created by teacher
        if (req.teacher) {
            const events = await Event.find({ teacherId: req.teacher.id }).populate('classId', 'className classColor');
            res.status(200).json(events);
        } else if (req.student) {
            // If student, get events for classes they are in
            // student.classIds is an array of IDs
            const events = await Event.find({ classId: { $in: req.student.classIds } }).populate('classId', 'className classColor');
            res.status(200).json(events);
        } else {
            res.status(401).json({ message: 'Not authorized' });
        }
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Create event
// @route   POST /api/events
// @access  Private
const createEvent = async (req, res) => {
    const { classId, eventType, title, date, startTime, endTime, venue, description, notificationSent } = req.body;

    if (!classId || !eventType || !title || !date || !startTime || !endTime) {
        return res.status(400).json({ message: 'Please add all required fields' });
    }

    try {
        const event = await Event.create({
            teacherId: req.teacher.id,
            classId,
            eventType,
            title,
            description,
            date,
            startTime,
            endTime,
            venue,
            notificationSent: notificationSent || false,
        });
        res.status(201).json(event);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Delete event
// @route   DELETE /api/events/:id
// @access  Private
const deleteEvent = async (req, res) => {
    try {
        const event = await Event.findById(req.params.id);

        if (!event) {
            return res.status(404).json({ message: 'Event not found' });
        }

        if (event.teacherId.toString() !== req.teacher.id) {
            return res.status(401).json({ message: 'User not authorized' });
        }

        await event.deleteOne();
        res.status(200).json({ id: req.params.id });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getEvents,
    createEvent,
    deleteEvent,
};
