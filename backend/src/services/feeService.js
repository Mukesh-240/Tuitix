const Class = require('../models/Class');
const Student = require('../models/Student');

let lastResetDate = null; // Memory-based check to prevent multiple runs per day

/**
 * Checks for classes having a fee due date today and resets student fee status.
 */
const checkFeeResets = async () => {
    try {
        const today = new Date();
        const currentDateString = today.toDateString();
        const currentDayOfMonth = today.getDate();

        // Only run once per day
        if (lastResetDate === currentDateString) {
            return;
        }

        console.log(`[Fee Service] Running daily check for Day ${currentDayOfMonth}...`);

        // 1. Find all classes that have fees due today
        // Note: Classes with feeDueDayOfMonth = currentDayOfMonth
        const classesDueToday = await Class.find({ feeDueDayOfMonth: currentDayOfMonth }).select('studentIds');

        if (classesDueToday.length === 0) {
            console.log(`[Fee Service] No classes have fees due on day ${currentDayOfMonth}.`);
            lastResetDate = currentDateString;
            return;
        }

        // 2. Extract all students from these classes
        const studentIdsToReset = new Set();
        classesDueToday.forEach(cls => {
            cls.studentIds.forEach(id => {
                studentIdsToReset.add(id.toString());
            });
        });

        if (studentIdsToReset.size > 0) {
            const studentArray = Array.from(studentIdsToReset);

            // 3. Reset fee status for these students
            // We set feesStatus to false (Unchecked)
            const result = await Student.updateMany(
                { _id: { $in: studentArray } },
                { $set: { feesStatus: false } }
            );

            console.log(`[Fee Service] Successfully reset feesStatus for ${result.modifiedCount} students across ${classesDueToday.length} classes.`);
        } else {
            console.log(`[Fee Service] No students found in classes with due dates today.`);
        }

        // 4. Mark as run for today
        lastResetDate = currentDateString;

    } catch (error) {
        console.error('[Fee Service] Error during fee status reset:', error);
    }
};

module.exports = { checkFeeResets };
