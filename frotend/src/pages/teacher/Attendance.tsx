import { useState, useEffect } from 'react';
import axios from 'axios';
import { Calendar, Save, CheckCircle, XCircle } from 'lucide-react';
import { clsx } from 'clsx';

const Attendance = () => {
    const [classes, setClasses] = useState<any[]>([]);
    const [selectedClass, setSelectedClass] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [students, setStudents] = useState<any[]>([]);
    const [attendance, setAttendance] = useState<{ [key: string]: boolean }>({});
    const [loading, setLoading] = useState(false);
    const [loadingStudents, setLoadingStudents] = useState(false);
    const [isRecorded, setIsRecorded] = useState(false);

    useEffect(() => {
        fetchClasses();
    }, []);

    useEffect(() => {
        if (selectedClass && date) {
            fetchStudents(selectedClass);
        }
    }, [selectedClass, date]);

    const fetchClasses = async () => {
        try {
            const res = await axios.get('http://localhost:3001/api/classes');
            setClasses(res.data);
            if (res.data.length > 0) setSelectedClass(res.data[0]._id);
        } catch (error) {
            console.error(error);
        }
    };

    const fetchStudents = async (classId: string) => {
        setLoadingStudents(true);
        try {
            // First get the class to know which students are in it
            const classRes = await axios.get(`http://localhost:3001/api/classes/${classId}`);

            if (!classRes.data || !classRes.data.studentIds) {
                setStudents([]);
                return;
            }

            // Since getClass now populates studentIds, we can use them directly
            const enrolledStudents = classRes.data.studentIds;
            setStudents(enrolledStudents);

            // Initialize attendance (default to present)
            const initialAttendance: any = {};
            enrolledStudents.forEach((s: any) => initialAttendance[s._id] = true);

            setAttendance(initialAttendance);
            setIsRecorded(false);

            // Check if attendance already exists for this date using query params
            try {
                const attendanceRes = await axios.get(`http://localhost:3001/api/attendance?classId=${classId}&date=${date}`);
                if (attendanceRes.data && attendanceRes.data.length > 0) {
                    setIsRecorded(true);
                    const existingRecord = attendanceRes.data[0];
                    // Merge existing attendance
                    enrolledStudents.forEach((s: any) => {
                        const record = existingRecord.records.find((r: any) =>
                            (r.studentId?._id || r.studentId) === s._id
                        );
                        if (record) {
                            initialAttendance[s._id] = record.status === 'present';
                        }
                    });
                }
            } catch (err) {
                console.error("Error fetching existing attendance:", err);
            }

            setAttendance(initialAttendance);

        } catch (error) {
            console.error(error);
        } finally {
            setLoadingStudents(false);
        }
    };

    const toggleAttendance = (studentId: string) => {
        setAttendance(prev => ({
            ...prev,
            [studentId]: !prev[studentId]
        }));
    };

    const saveAttendance = async () => {
        setLoading(true);
        try {
            const records = Object.entries(attendance).map(([studentId, isPresent]) => ({
                studentId,
                status: isPresent ? 'present' : 'absent'
            }));

            await axios.post('http://localhost:3001/api/attendance', {
                classId: selectedClass,
                date,
                records
            });

            setIsRecorded(true);
            alert('Attendance saved successfully!');
        } catch (error) {
            console.error(error);
            alert('Error saving attendance');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="bg-white p-5 rounded-lg border border-neutral-border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center space-x-4">
                    <div>
                        <h1 className="text-2xl font-extrabold text-neutral-text">Attendance</h1>
                        <p className="text-neutral-textSecondary text-sm">Mark daily attendance.</p>
                    </div>
                    {isRecorded && (
                        <span className="px-3 py-1 bg-green-100 text-green-700 text-[10px] font-bold uppercase tracking-wider rounded-full border border-green-200">
                            Already Recorded
                        </span>
                    )}
                </div>

                <div className="flex flex-col md:flex-row gap-3">
                    <div className="relative">
                        <select
                            value={selectedClass}
                            onChange={(e) => setSelectedClass(e.target.value)}
                            className="input-field pr-8 w-48 font-medium"
                        >
                            <option value="" disabled>Select Class</option>
                            {classes.map(cls => (
                                <option key={cls._id} value={cls._id}>{cls.className}</option>
                            ))}
                        </select>
                    </div>

                    <div className="relative">
                        <input
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            className="input-field w-40"
                        />
                    </div>

                    <button
                        onClick={saveAttendance}
                        disabled={loading || students.length === 0}
                        className="btn-primary"
                    >
                        {loading ? 'Saving...' : 'Save Record'}
                        <Save size={18} className="ml-2" />
                    </button>
                </div>
            </div>

            <div className="bg-white border border-neutral-border rounded-[8px] overflow-hidden shadow-elevation-1">
                {loadingStudents ? (
                    <div className="p-12 text-center text-primary font-medium">Loading students...</div>
                ) : students.length === 0 ? (
                    <div className="p-16 text-center text-neutral-textSecondary flex flex-col items-center">
                        <Calendar size={32} className="mb-3 opacity-50" />
                        <h3 className="text-lg font-medium text-neutral-text">No Students Found</h3>
                        <p className="max-w-xs mt-1">Select a valid class containing enrolled students to mark attendance.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-6 bg-neutral-bg">
                        {students.map(student => (
                            <div
                                key={student._id}
                                onClick={() => toggleAttendance(student._id)}
                                className={clsx(
                                    "cursor-pointer flex items-center justify-between p-4 rounded-[8px] border transition-all duration-200 shadow-sm",
                                    attendance[student._id]
                                        ? "bg-white border-green-200 hover:border-green-400"
                                        : "bg-red-50 border-red-200 hover:border-red-400"
                                )}
                            >
                                <div className="flex items-center space-x-3">
                                    <div className={clsx(
                                        "w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm",
                                        attendance[student._id] ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                                    )}>
                                        {student.name.charAt(0)}
                                    </div>
                                    <div>
                                        <h4 className="font-semibold text-neutral-text">{student.name}</h4>
                                        <p className="text-xs text-neutral-textSecondary font-mono">{student.phoneNumber}</p>
                                    </div>
                                </div>

                                <div>
                                    {attendance[student._id] ? (
                                        <CheckCircle size={24} className="text-success" />
                                    ) : (
                                        <XCircle size={24} className="text-danger" />
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Attendance;
