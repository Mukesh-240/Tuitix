import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import { Calendar, CheckCircle, XCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { clsx } from 'clsx';

const StudentAttendance = () => {
    const { user } = useAuth();
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [attendanceData, setAttendanceData] = useState<any[]>([]);
    const [stats, setStats] = useState({ present: 0, absent: 0, total: 0 });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchAttendance();
        const interval = setInterval(fetchAttendance, 10000);
        return () => clearInterval(interval);
    }, [currentMonth]);

    const fetchAttendance = async () => {
        setLoading(true);
        try {
            const res = await axios.get('http://localhost:3001/api/attendance');
            const allRecords = res.data;

            // Filter for current month and format for display
            const monthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
            const monthEnd = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);

            let mPresent = 0;
            let mAbsent = 0;

            const formatted = allRecords
                .filter((att: any) => {
                    const d = new Date(att.date);
                    return d >= monthStart && d <= monthEnd;
                })
                .map((att: any) => {
                    const myRecord = att.records.find((r: any) => {
                        const rId = r.studentId?._id || r.studentId;
                        const uId = user?._id;
                        return rId && uId && rId.toString() === uId.toString();
                    });
                    if (myRecord) {
                        if (myRecord.status === 'present') mPresent++;
                        else mAbsent++;
                        return {
                            date: att.date,
                            status: myRecord.status,
                            class: att.classId?.className || 'Tuition Class'
                        };
                    }
                    return null;
                })
                .filter(Boolean);

            setAttendanceData(formatted);
            setStats({ present: mPresent, absent: mAbsent, total: mPresent + mAbsent });
        } catch (error) {
            console.error('Error fetching attendance:', error);
        } finally {
            setLoading(false);
        }
    };

    const nextMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
    const prevMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-5 rounded-lg border border-neutral-border shadow-sm">
                <div>
                    <h1 className="text-2xl font-bold text-neutral-text">My Attendance</h1>
                    <p className="text-neutral-textSecondary text-sm">Track your presence across all enrolled classes.</p>
                </div>

                <div className="flex items-center bg-neutral-bg border border-neutral-border rounded-lg p-1 shadow-inner">
                    <button onClick={prevMonth} className="p-2 hover:bg-white rounded-md transition shadow-sm"><ChevronLeft size={18} /></button>
                    <span className="px-4 font-bold text-neutral-text min-w-[140px] text-center">
                        {currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
                    </span>
                    <button onClick={nextMonth} className="p-2 hover:bg-white rounded-md transition shadow-sm"><ChevronRight size={18} /></button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                {/* Stats Sidebar */}
                <div className="space-y-4">
                    <div className="bg-white p-6 rounded-xl border border-neutral-border shadow-sm">
                        <h3 className="text-sm font-bold text-neutral-textSecondary uppercase tracking-widest mb-6">Monthly Score</h3>
                        <div className="flex flex-col items-center">
                            <div className="relative w-32 h-32 flex items-center justify-center mb-4">
                                <svg className="w-full h-full transform -rotate-90">
                                    <circle cx="64" cy="64" r="60" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-neutral-hover" />
                                    <circle cx="64" cy="64" r="60" stroke="currentColor" strokeWidth="8" fill="transparent" strokeDasharray={376.8} strokeDashoffset={376.8 * (1 - (stats.total > 0 ? stats.present / stats.total : 0))} className="text-primary transition-all duration-1000" />
                                </svg>
                                <span className="absolute text-2xl font-extrabold text-neutral-text">{stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0}%</span>
                            </div>
                            <p className="text-xs text-neutral-textSecondary text-center">
                                {stats.total > 0
                                    ? `You've attended ${stats.present} out of ${stats.total} sessions this month.`
                                    : "No sessions recorded for this month."}
                            </p>
                        </div>
                    </div>

                    <div className="bg-white p-5 rounded-xl border border-neutral-border shadow-sm space-y-3">
                        <div className="flex items-center justify-between text-sm">
                            <span className="flex items-center text-success"><CheckCircle size={14} className="mr-2" /> Present</span>
                            <span className="font-bold">{stats.present}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                            <span className="flex items-center text-danger"><XCircle size={14} className="mr-2" /> Absent</span>
                            <span className="font-bold">{stats.absent}</span>
                        </div>
                    </div>
                </div>

                {/* Detailed Logs */}
                <div className="lg:col-span-3 bg-white rounded-xl border border-neutral-border shadow-sm overflow-hidden flex flex-col min-h-[400px]">
                    <div className="p-4 bg-neutral-bg border-b border-neutral-border flex justify-between items-center">
                        <h3 className="font-bold text-neutral-text">Detailed Logs</h3>
                    </div>

                    <div className="flex-1 overflow-x-auto overflow-y-auto">
                        {loading ? (
                            <div className="p-12 text-center text-primary font-medium">Loading records...</div>
                        ) : attendanceData.length === 0 ? (
                            <div className="p-16 text-center text-neutral-textSecondary flex flex-col items-center justify-center h-full">
                                <Calendar size={32} className="mb-3 opacity-50" />
                                <h3 className="text-lg font-medium text-neutral-text">No Records Found</h3>
                                <p className="max-w-xs mt-1">No attendance records found for this month.</p>
                            </div>
                        ) : (
                            <table className="w-full text-left">
                                <thead className="bg-neutral-bg border-b border-neutral-border text-xs font-bold text-neutral-textSecondary uppercase sticky top-0">
                                    <tr>
                                        <th className="px-6 py-4">Date</th>
                                        <th className="px-6 py-4">Class Name</th>
                                        <th className="px-6 py-4">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-neutral-border">
                                    {[...attendanceData].reverse().map((record, i) => (
                                        <tr key={i} className="hover:bg-neutral-hover transition-colors">
                                            <td className="px-6 py-4 text-sm font-mono text-neutral-text">
                                                {new Date(record.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="font-bold text-sm text-neutral-text">{record.class}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={clsx(
                                                    "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                                                    record.status === 'present' ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                                                )}>
                                                    {record.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StudentAttendance;
