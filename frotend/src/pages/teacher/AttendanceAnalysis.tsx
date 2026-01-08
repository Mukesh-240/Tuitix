import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    ChevronLeft, Calendar, TrendingUp,
    ArrowUpRight, ArrowDownRight, Search, X
} from 'lucide-react';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, BarChart, Bar, Legend
} from 'recharts';
import { clsx } from 'clsx';
import { format, subDays, startOfMonth } from 'date-fns';

const TEAL_COLOR = '#0891B2';

const AttendanceAnalysis = () => {
    const { classId } = useParams();
    const navigate = useNavigate();

    const [rangeType, setRangeType] = useState('this-month');
    const [customRange, setCustomRange] = useState({
        start: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
        end: format(new Date(), 'yyyy-MM-dd')
    });

    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' }>({ key: 'attendancePercent', direction: 'desc' });

    const [selectedStudent, setSelectedStudent] = useState<any>(null);
    const [showModal, setShowModal] = useState(false);

    const dateRange = useMemo(() => {
        const now = new Date();
        switch (rangeType) {
            case 'last-7':
                return { start: format(subDays(now, 7), 'yyyy-MM-dd'), end: format(now, 'yyyy-MM-dd') };
            case 'last-30':
                return { start: format(subDays(now, 30), 'yyyy-MM-dd'), end: format(now, 'yyyy-MM-dd') };
            case 'this-month':
                return { start: format(startOfMonth(now), 'yyyy-MM-dd'), end: format(now, 'yyyy-MM-dd') };
            case 'custom':
                return customRange;
            default:
                return { start: format(startOfMonth(now), 'yyyy-MM-dd'), end: format(now, 'yyyy-MM-dd') };
        }
    }, [rangeType, customRange]);

    useEffect(() => {
        fetchAnalysis();
    }, [dateRange, classId]);

    const fetchAnalysis = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`http://localhost:3001/api/attendance/analysis/${classId}`, {
                params: {
                    startDate: dateRange.start,
                    endDate: dateRange.end
                }
            });
            setData(res.data);
        } catch (error) {
            console.error("Error fetching analysis:", error);
        } finally {
            setLoading(false);
        }
    };

    const sortedTableData = useMemo(() => {
        if (!data?.fullTable) return [];
        let filtered = data.fullTable.filter((s: any) =>
            s.name.toLowerCase().includes(searchTerm.toLowerCase())
        );

        return filtered.sort((a: any, b: any) => {
            if (a[sortConfig.key] < b[sortConfig.key]) return sortConfig.direction === 'asc' ? -1 : 1;
            if (a[sortConfig.key] > b[sortConfig.key]) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }, [data, searchTerm, sortConfig]);

    const requestSort = (key: string) => {
        let direction: 'asc' | 'desc' = 'desc';
        if (sortConfig.key === key && sortConfig.direction === 'desc') {
            direction = 'asc';
        }
        setSortConfig({ key, direction });
    };

    if (loading && !data) return <div className="flex items-center justify-center h-screen text-primary">Loading analysis...</div>;

    return (
        <div className="space-y-8 pb-12 animate-fade-in">
            {/* Header & Filters */}
            <div className="bg-white p-6 rounded-2xl border border-neutral-border shadow-sm">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center space-x-4">
                        <button
                            onClick={() => navigate(-1)}
                            className="p-2 hover:bg-neutral-bg rounded-full transition-colors text-neutral-textSecondary"
                        >
                            <ChevronLeft size={24} />
                        </button>
                        <div>
                            <h1 className="text-2xl font-black text-neutral-text tracking-tight">Attendance Analysis</h1>
                            <p className="text-neutral-textSecondary text-sm">Real-time statistics and patterns.</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex bg-neutral-bg p-1 rounded-xl border border-neutral-border">
                            {['last-7', 'last-30', 'this-month', 'custom'].map((type) => (
                                <button
                                    key={type}
                                    onClick={() => setRangeType(type)}
                                    className={clsx(
                                        "px-4 py-2 rounded-lg text-xs font-bold transition-all uppercase tracking-wider",
                                        rangeType === type
                                            ? "bg-white text-primary shadow-sm ring-1 ring-neutral-border"
                                            : "text-neutral-textSecondary hover:text-neutral-text"
                                    )}
                                >
                                    {type.replace('-', ' ')}
                                </button>
                            ))}
                        </div>

                        {rangeType === 'custom' && (
                            <div className="flex items-center space-x-2 animate-scale-up">
                                <input
                                    type="date"
                                    value={customRange.start}
                                    onChange={(e) => setCustomRange({ ...customRange, start: e.target.value })}
                                    className="input-field py-2 text-xs"
                                />
                                <span className="text-neutral-border">→</span>
                                <input
                                    type="date"
                                    value={customRange.end}
                                    onChange={(e) => setCustomRange({ ...customRange, end: e.target.value })}
                                    className="input-field py-2 text-xs"
                                />
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <KPICard
                    title="Overall Attendance"
                    value={`${data?.kpis?.overallPct}%`}
                    icon={<TrendingUp size={20} />}
                    trend={data?.kpis?.overallPct > 75 ? 'positive' : 'negative'}
                    color="teal"
                />
                <KPICard
                    title="Total Sessions"
                    value={data?.kpis?.totalSessions}
                    icon={<Calendar size={20} />}
                    color="neutral"
                />
                <KPICard
                    title="Highest Attendance"
                    value={`${data?.kpis?.topStudent?.attendancePercent || 0}%`}
                    subtitle={data?.kpis?.topStudent?.name || 'N/A'}
                    icon={<ArrowUpRight size={20} />}
                    trend="positive"
                    color="green"
                />
                <KPICard
                    title="Lowest Attendance"
                    value={`${data?.kpis?.bottomStudent?.attendancePercent || 0}%`}
                    subtitle={data?.kpis?.bottomStudent?.name || 'N/A'}
                    icon={<ArrowDownRight size={20} />}
                    trend="negative"
                    color="red"
                />
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Line Chart - Trend */}
                <ChartWrapper title="Daily Attendance Trend">
                    <ResponsiveContainer width="100%" height={300}>
                        <LineChart data={data?.trends}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis
                                dataKey="date"
                                fontSize={10}
                                tickFormatter={(val) => format(new Date(val), 'dd MMM')}
                                axisLine={false}
                                tickLine={false}
                                dy={10}
                            />
                            <YAxis
                                domain={[0, 100]}
                                fontSize={10}
                                axisLine={false}
                                tickLine={false}
                                tickFormatter={(val) => `${val}%`}
                            />
                            <Tooltip
                                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                labelFormatter={(val) => format(new Date(val), 'dd MMM yyyy')}
                                formatter={(val) => val !== undefined ? [`${val}%`, 'Attendance'] : ['N/A', 'Attendance']}
                            />
                            <Line
                                type="monotone"
                                dataKey="attendance"
                                stroke={TEAL_COLOR}
                                strokeWidth={3}
                                dot={{ r: 4, fill: TEAL_COLOR, strokeWidth: 2, stroke: '#fff' }}
                                activeDot={{ r: 6, strokeWidth: 0 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </ChartWrapper>

                {/* Donut Chart - Present vs Absent */}
                <ChartWrapper title="Present vs Absent Breakdown">
                    <div className="flex flex-col md:flex-row items-center justify-center">
                        <ResponsiveContainer width="100%" height={300}>
                            <PieChart>
                                <Pie
                                    data={data?.breakdown}
                                    innerRadius={80}
                                    outerRadius={100}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {data?.breakdown?.map((_: any, index: number) => (
                                        <Cell key={`cell-${index}`} fill={index === 0 ? TEAL_COLOR : '#F1F5F9'} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend verticalAlign="bottom" height={36} />
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="text-center md:absolute">
                            <p className="text-3xl font-black text-neutral-text">{data?.kpis?.overallPct}%</p>
                            <p className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest">Average</p>
                        </div>
                    </div>
                </ChartWrapper>

                {/* Bar Chart - Weekday Pattern */}
                <ChartWrapper title="Attendance by Weekday" className="lg:col-span-2">
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={data?.patterns}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis
                                dataKey="day"
                                axisLine={false}
                                tickLine={false}
                                fontSize={12}
                                fontVariant="bold"
                                dy={10}
                            />
                            <YAxis
                                domain={[0, 100]}
                                axisLine={false}
                                tickLine={false}
                                fontSize={10}
                                tickFormatter={(val) => `${val}%`}
                            />
                            <Tooltip cursor={{ fill: '#f8fafc' }} />
                            <Bar
                                dataKey="attendance"
                                fill={TEAL_COLOR}
                                radius={[6, 6, 0, 0]}
                                barSize={40}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                </ChartWrapper>
            </div>

            {/* Students Data section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Ranking Lists */}
                <div className="lg:col-span-1 space-y-6">
                    <RankingCard title="Lowest Attendance (Top 5)" data={data?.rankings?.lowest} type="low" />
                    <RankingCard title="Highest Attendance (Top 5)" data={data?.rankings?.highest} type="high" />
                </div>

                {/* Full Table */}
                <div className="lg:col-span-2 bg-white rounded-2xl border border-neutral-border shadow-sm overflow-hidden flex flex-col">
                    <div className="p-6 border-b border-neutral-border flex flex-col md:flex-row justify-between items-center gap-4 bg-neutral-bg/30">
                        <h3 className="font-black text-neutral-text uppercase tracking-tight">Full Student Analytics</h3>
                        <div className="relative w-full md:w-64">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-textSecondary" />
                            <input
                                type="text"
                                placeholder="Search student..."
                                className="input-field pl-10 py-2 text-sm"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-neutral-bg/50">
                                    <th className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border">Student</th>
                                    <th className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border text-center">Present</th>
                                    <th className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border text-center">Absent</th>
                                    <th
                                        className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border text-right cursor-pointer hover:text-primary transition-colors"
                                        onClick={() => requestSort('attendancePercent')}
                                    >
                                        Attendance % {sortConfig.key === 'attendancePercent' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-border">
                                {sortedTableData.map((student: any) => (
                                    <tr
                                        key={student.id}
                                        className="hover:bg-neutral-hover cursor-pointer transition-colors group"
                                        onClick={() => {
                                            setSelectedStudent(student);
                                            setShowModal(true);
                                        }}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center space-x-3">
                                                <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-black">
                                                    {student.name.charAt(0)}
                                                </div>
                                                <span className="font-bold text-neutral-text group-hover:text-primary transition-colors">{student.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-center font-mono text-sm text-success">{student.present}</td>
                                        <td className="px-6 py-4 text-center font-mono text-sm text-danger">{student.absent}</td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end space-x-2">
                                                <div className="w-16 h-1.5 bg-neutral-border rounded-full overflow-hidden">
                                                    <div
                                                        className={clsx(
                                                            "h-full rounded-full",
                                                            student.attendancePercent > 80 ? "bg-success" : student.attendancePercent > 60 ? "bg-warning" : "bg-danger"
                                                        )}
                                                        style={{ width: `${student.attendancePercent}%` }}
                                                    />
                                                </div>
                                                <span className="font-black text-neutral-text min-w-[3rem]">{student.attendancePercent}%</span>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Student Detail Modal */}
            {showModal && selectedStudent && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-scale-up">
                        <div className="p-8 pb-4 flex justify-between items-start">
                            <div className="flex items-center space-x-4">
                                <div className="w-16 h-16 rounded-2xl bg-primary text-white flex items-center justify-center text-2xl font-black">
                                    {selectedStudent.name.charAt(0)}
                                </div>
                                <div>
                                    <h3 className="text-2xl font-black text-neutral-text tracking-tight">{selectedStudent.name}</h3>
                                    <p className="text-neutral-textSecondary font-medium">Student Performance Detail</p>
                                </div>
                            </div>
                            <button onClick={() => setShowModal(false)} className="p-2 hover:bg-neutral-bg rounded-full transition-colors">
                                <X size={24} className="text-neutral-textSecondary" />
                            </button>
                        </div>

                        <div className="p-8 pt-6 space-y-6">
                            <div className="bg-neutral-bg rounded-2xl p-6 flex items-center justify-between border border-neutral-border">
                                <div className="text-center flex-1">
                                    <p className="text-3xl font-black text-neutral-text">{selectedStudent.attendancePercent}%</p>
                                    <p className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest mt-1">Attendance Rate</p>
                                </div>
                                <div className="w-px h-12 bg-neutral-border" />
                                <div className="text-center flex-1">
                                    <p className="text-3xl font-black text-primary">{data?.kpis?.totalSessions}</p>
                                    <p className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest mt-1">Total Classes</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-4 rounded-xl border border-neutral-border bg-white flex flex-col items-center">
                                    <span className="text-success font-black text-2xl">{selectedStudent.present}</span>
                                    <span className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest">Sessions Present</span>
                                </div>
                                <div className="p-4 rounded-xl border border-neutral-border bg-white flex flex-col items-center">
                                    <span className="text-danger font-black text-2xl">{selectedStudent.absent}</span>
                                    <span className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest">Sessions Absent</span>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between items-center text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest">
                                    <span>Progress Goal (75%)</span>
                                    <span>{selectedStudent.attendancePercent}%</span>
                                </div>
                                <div className="w-full h-3 bg-neutral-border rounded-full overflow-hidden">
                                    <div
                                        className={clsx(
                                            "h-full rounded-full transition-all duration-1000",
                                            selectedStudent.attendancePercent >= 75 ? "bg-success" : "bg-danger"
                                        )}
                                        style={{ width: `${selectedStudent.attendancePercent}%` }}
                                    />
                                </div>
                                <p className="text-[10px] text-neutral-textSecondary leading-relaxed text-center px-4">
                                    {selectedStudent.attendancePercent >= 75
                                        ? "Great! This student is maintaining a healthy attendance record."
                                        : "Attention required: Attendance has fallen below the recommended threshold."}
                                </p>
                            </div>

                            <button
                                onClick={() => setShowModal(false)}
                                className="w-full btn-primary py-4 rounded-2xl font-black"
                            >
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// Components
const KPICard = ({ title, value, icon, trend, subtitle, color }: any) => (
    <div className="bg-white p-6 rounded-2xl border border-neutral-border shadow-sm flex flex-col justify-between group hover:border-primary transition-all duration-300 animate-pulse-subtle">
        <div className="flex justify-between items-start mb-4">
            <div className={clsx(
                "p-3 rounded-xl",
                color === 'teal' ? "bg-primary/10 text-primary" :
                    color === 'green' ? "bg-success/10 text-success" :
                        color === 'red' ? "bg-danger/10 text-danger" : "bg-neutral-bg text-neutral-textSecondary"
            )}>
                {icon}
            </div>
            {trend && (
                <div className={clsx(
                    "flex items-center text-[10px] font-black uppercase tracking-tighter px-2 py-1 rounded-full",
                    trend === 'positive' ? "bg-success/10 text-success" : "bg-danger/10 text-danger"
                )}>
                    {trend === 'positive' ? 'Great' : 'Needs Alert'}
                </div>
            )}
        </div>
        <div>
            <h3 className="text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest mb-1">{title}</h3>
            <p className="text-3xl font-black text-neutral-text tracking-tighter">{value}</p>
            {subtitle && <p className="text-xs font-bold text-neutral-textSecondary mt-1 truncate">{subtitle}</p>}
        </div>
    </div>
);

const ChartWrapper = ({ title, children, className }: any) => (
    <div className={clsx("bg-white p-6 rounded-2xl border border-neutral-border shadow-sm", className)}>
        <h3 className="font-black text-neutral-textSecondary text-[10px] uppercase tracking-widest mb-6 flex items-center">
            <TrendingUp size={14} className="mr-2 text-primary" />
            {title}
        </h3>
        <div className="h-[300px]">
            {children}
        </div>
    </div>
);

const RankingCard = ({ title, data, type }: any) => (
    <div className="bg-white rounded-2xl border border-neutral-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-neutral-border bg-neutral-bg/30">
            <h4 className="text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest">{title}</h4>
        </div>
        <div className="divide-y divide-neutral-border">
            {data?.length > 0 ? data.map((item: any, idx: number) => (
                <div key={idx} className="p-4 flex items-center justify-between hover:bg-neutral-hover transition-colors">
                    <div className="flex items-center space-x-3">
                        <span className="text-xs font-black text-neutral-textSecondary w-4">#{idx + 1}</span>
                        <span className="font-bold text-sm text-neutral-text">{item.name}</span>
                    </div>
                    <span className={clsx(
                        "font-black text-sm px-2 py-0.5 rounded-lg",
                        type === 'low' ? "bg-danger/10 text-danger" : "bg-success/10 text-success"
                    )}>{item.attendancePercent}%</span>
                </div>
            )) : (
                <p className="p-8 text-center text-xs text-neutral-textSecondary">No data available for this range.</p>
            )}
        </div>
    </div>
);

export default AttendanceAnalysis;
