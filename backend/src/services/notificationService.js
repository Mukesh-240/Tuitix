const Event = require('../models/Event');
const Notification = require('../models/Notification');
const Class = require('../models/Class');

// Check for upcoming events every minute
const checkUpcomingEvents = async () => {
    try {
        const now = new Date();
        const tenMinutesFromNow = new Date(now.getTime() + 10 * 60000);

        // Find events that haven't been notified yet
        // We need to be careful with "Date" + "Time" logic. 
        // We'll fetch upcoming events for today/tomorrow and filter in JS for precision

        // Optimization: Filter by date range (today and tomorrow to handle midnight crossover)
        const startOfDay = new Date(now);
        startOfDay.setHours(0, 0, 0, 0);

        const endOfTomorrow = new Date(now);
        endOfTomorrow.setDate(endOfTomorrow.getDate() + 1);
        endOfTomorrow.setHours(23, 59, 59, 999);

        const events = await Event.find({
            notificationSent: false,
            date: { $gte: startOfDay, $lte: endOfTomorrow }
        }).populate('classId');

        for (const event of events) {
            const eventDateTime = getEventDateTime(event.date, event.startTime);

            // If event is within next 10 minutes (and not in past by more than 5 mins to avoid spamming old ones if server restarts)
            if (eventDateTime > now && eventDateTime <= tenMinutesFromNow) {

                // 1. Notify Teacher
                await Notification.create({
                    userId: event.teacherId,
                    message: `Upcoming Event: ${event.title} starts in 10 minutes at ${event.startTime}`,
                    type: 'event_reminder',
                    relatedId: event._id
                });

                // 2. Notify Students (if class specific)
                if (event.classId && event.classId.studentIds && event.classId.studentIds.length > 0) {
                    const studentNotifications = event.classId.studentIds.map(studentId => ({
                        userId: studentId,
                        message: `Class Reminder: ${event.title} starts in 10 minutes`,
                        type: 'event_reminder',
                        relatedId: event._id
                    }));

                    if (studentNotifications.length > 0) {
                        await Notification.insertMany(studentNotifications);
                    }
                }

                // Mark as sent
                event.notificationSent = true;
                await event.save();
                console.log(`[Notification] Sent reminders for event: ${event.title}`);
            }
        }
    } catch (error) {
        console.error('[NotificationService] Error checking events:', error);
    }
};

const getEventDateTime = (dateObj, timeStr) => {
    if (!dateObj || !timeStr) return null;
    const d = new Date(dateObj);
    const [hours, minutes] = timeStr.split(':').map(Number);
    d.setHours(hours, minutes, 0, 0);
    return d;
};

module.exports = { checkUpcomingEvents };
