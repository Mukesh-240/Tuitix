import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    ChevronLeft, TrendingUp, TrendingDown, Award, AlertTriangle,
    Users, Target, Download, Share2, Calendar, Brain, ArrowUp, ArrowDown, Minus
} from 'lucide-react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    Cell, Legend
} from 'recharts';
import { clsx } from 'clsx';
import { format } from 'date-fns';

const TEAL_COLOR = '#0891B2';

const PerformanceAnalysis = () => {
    const { testId } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [showAllStudents, setShowAllStudents] = useState(false);

    useEffect(() => {
        fetchAnalysis();
    }, [testId]);

    const fetchAnalysis = async () => {
        try {
            const res = await axios.get(`http://localhost:3001/api/tests/${testId}/analysis`);
            setData(res.data);
        } catch (error) {
            console.error('Error fetching analysis:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
            </div>
        );
    }

    if (!data) {
        return (
            <div className="flex items-center justify-center h-screen">
                <p className="text-neutral-textSecondary">Test not found</p>
            </div>
        );
    }

    const { test, stats, distribution, topPerformers, strugglingStudents, allStudents } = data;

    return (
        <div className="space-y-8 pb-12 animate-fade-in">
            {/* Header */}
            <div className="bg-white p-6 rounded-2xl border border-neutral-border shadow-sm">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center space-x-4">
                        <button
                            onClick={() => navigate('/teacher/gradebook')}
                            className="p-2 hover:bg-neutral-bg rounded-full transition-colors text-neutral-textSecondary"
                        >
                            <ChevronLeft size={24} />
                        </button>
                        <div>
                            <h1 className="text-2xl font-black text-neutral-text tracking-tight">{test.testName}</h1>
                            <p className="text-neutral-textSecondary text-sm flex items-center gap-3 mt-1">
                                <span>{test.subject}</span>
                                <span>•</span>
                                <span>{test.classId?.className}</span>
                                <span>•</span>
                                <span className="flex items-center gap-1">
                                    <Calendar size={14} />
                                    {format(new Date(test.testDate), 'dd MMM yyyy')}
                                </span>
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <button className="btn-secondary px-4 py-2.5 flex items-center gap-2">
                            <Download size={18} />
                            <span className="hidden md:inline">Download PDF</span>
                        </button>
                        <button className="btn-secondary px-4 py-2.5 flex items-center gap-2">
                            <Share2 size={18} />
                            <span className="hidden md:inline">Share</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <KPICard
                    title="Class Average"
                    value={`${stats.classAverage}%`}
                    icon={<Target size={20} />}
                    trend={stats.classAverage >= 60 ? 'positive' : 'negative'}
                    color="teal"
                />
                <KPICard
                    title="Pass Rate"
                    value={`${stats.passRate}%`}
                    subtitle={`${stats.presentStudents - Math.round((100 - stats.passRate) * stats.presentStudents / 100)}/${stats.presentStudents} passed`}
                    icon={<Users size={20} />}
                    trend={stats.passRate >= 70 ? 'positive' : 'negative'}
                    color="green"
                />
                <KPICard
                    title="Highest Score"
                    value={`${stats.highestMarks}/${test.maxMarks}`}
                    subtitle={topPerformers[0]?.name}
                    icon={<TrendingUp size={20} />}
                    trend="positive"
                    color="gold"
                />
                <KPICard
                    title="Lowest Score"
                    value={`${stats.lowestMarks}/${test.maxMarks}`}
                    subtitle={strugglingStudents[strugglingStudents.length - 1]?.name}
                    icon={<TrendingDown size={20} />}
                    trend="negative"
                    color="red"
                />
            </div>

            {/* Charts & Rankings */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Distribution Chart */}
                <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-neutral-border shadow-sm">
                    <h3 className="font-black text-neutral-textSecondary text-[10px] uppercase tracking-widest mb-6 flex items-center">
                        <TrendingUp size={14} className="mr-2 text-primary" />
                        Marks Distribution
                    </h3>
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={distribution}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="range" axisLine={false} tickLine={false} fontSize={12} dy={10} />
                            <YAxis axisLine={false} tickLine={false} fontSize={10} />
                            <Tooltip
                                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                formatter={(value) => [value, 'Students']}
                            />
                            <Bar dataKey="count" radius={[6, 6, 0, 0]} barSize={50}>
                                {distribution.map((entry: any, index: number) => (
                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                    <div className="flex justify-center gap-6 mt-4 text-xs">
                        <span className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-[#EF4444]" /> Below 50%</span>
                        <span className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-[#F59E0B]" /> 50-75%</span>
                        <span className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-[#10B981]" /> 75-90%</span>
                        <span className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-[#FBBF24]" /> 90%+</span>
                    </div>
                </div>

                {/* Top Performers */}
                <div className="bg-white rounded-2xl border border-neutral-border shadow-sm overflow-hidden">
                    <div className="p-4 border-b border-neutral-border bg-success/5">
                        <h4 className="text-[10px] font-black text-success uppercase tracking-widest flex items-center gap-2">
                            <Award size={14} />
                            Top Performers
                        </h4>
                    </div>
                    <div className="divide-y divide-neutral-border">
                        {topPerformers.map((student: any, idx: number) => (
                            <div key={student.id} className="p-4 flex items-center justify-between hover:bg-neutral-hover transition-colors">
                                <div className="flex items-center gap-3">
                                    <span className={clsx(
                                        "w-8 h-8 rounded-full flex items-center justify-center text-xs font-black",
                                        idx === 0 ? "bg-amber-100 text-amber-700" :
                                            idx === 1 ? "bg-neutral-200 text-neutral-700" :
                                                idx === 2 ? "bg-orange-100 text-orange-700" :
                                                    "bg-neutral-bg text-neutral-textSecondary"
                                    )}>
                                        #{idx + 1}
                                    </span>
                                    <div>
                                        <span className="font-bold text-neutral-text block">{student.name}</span>
                                        {student.isRisingStar && (
                                            <span className="text-xs text-success flex items-center gap-1">
                                                🔥 Rising Star
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className="text-right">
                                    <span className="font-black text-success">{student.marks}/{test.maxMarks}</span>
                                    <RankChange change={student.rankChange} />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Struggling Students & AI Insights */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Struggling Students */}
                <div className="bg-white rounded-2xl border border-neutral-border shadow-sm overflow-hidden">
                    <div className="p-4 border-b border-neutral-border bg-danger/5">
                        <h4 className="text-[10px] font-black text-danger uppercase tracking-widest flex items-center gap-2">
                            <AlertTriangle size={14} />
                            Needs Attention ({strugglingStudents.length})
                        </h4>
                    </div>
                    <div className="divide-y divide-neutral-border">
                        {strugglingStudents.length === 0 ? (
                            <p className="p-8 text-center text-neutral-textSecondary">No struggling students! 🎉</p>
                        ) : (
                            strugglingStudents.slice(0, 5).map((student: any) => (
                                <div
                                    key={student.id}
                                    className="p-4 flex items-center justify-between hover:bg-neutral-hover transition-colors cursor-pointer"
                                    onClick={() => navigate(`/teacher/students/${student.id}/analysis`)}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-danger/10 text-danger flex items-center justify-center font-bold">
                                            {student.name.charAt(0)}
                                        </div>
                                        <div>
                                            <span className="font-bold text-neutral-text">{student.name}</span>
                                            <span className="text-xs text-danger block">
                                                {student.percentage}% - {student.grade}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <span className="font-black text-danger">{student.marks}/{test.maxMarks}</span>
                                        <RankChange change={student.rankChange} />
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* AI Insights */}
                <div className="bg-gradient-to-br from-primary/5 to-purple-50 rounded-2xl border border-primary/20 shadow-sm p-6">
                    <h4 className="text-[10px] font-black text-primary uppercase tracking-widest flex items-center gap-2 mb-4">
                        <Brain size={14} />
                        AI Insights
                    </h4>
                    <div className="space-y-4">
                        <InsightCard
                            icon="💡"
                            text={`Class average is ${stats.classAverage}%. ${stats.classAverage < 60 ? 'Consider revisiting core concepts.' : 'Good performance overall!'}`}
                        />
                        <InsightCard
                            icon="📊"
                            text={`${strugglingStudents.length} students scored below 60%. ${strugglingStudents.length > 3 ? 'Schedule a remedial class.' : 'Individual attention may help.'}`}
                        />
                        {topPerformers.some((p: any) => p.isRisingStar) && (
                            <InsightCard
                                icon="🔥"
                                text={`Rising stars detected! ${topPerformers.filter((p: any) => p.isRisingStar).map((p: any) => p.name).join(', ')} showed significant improvement.`}
                            />
                        )}
                        <button
                            onClick={() => navigate('/teacher/ai-insights')}
                            className="w-full btn-primary py-3 mt-4"
                        >
                            View Detailed AI Report
                        </button>
                    </div>
                </div>
            </div>

            {/* Full Student Table */}
            <div className="bg-white rounded-2xl border border-neutral-border shadow-sm overflow-hidden">
                <div className="p-6 border-b border-neutral-border bg-neutral-bg/30 flex justify-between items-center">
                    <h3 className="font-black text-neutral-text uppercase tracking-tight">All Students</h3>
                    <button
                        onClick={() => setShowAllStudents(!showAllStudents)}
                        className="text-sm text-primary font-bold"
                    >
                        {showAllStudents ? 'Show Less' : 'Show All'}
                    </button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-neutral-bg/50">
                                <th className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border">Rank</th>
                                <th className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border">Student</th>
                                <th className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border text-center">Marks</th>
                                <th className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border text-center">Grade</th>
                                <th className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border text-center">Change</th>
                                <th className="px-6 py-4 text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest border-b border-neutral-border text-right">Percentile</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-border">
                            {(showAllStudents ? allStudents : allStudents.slice(0, 10)).map((student: any) => (
                                <tr key={student.id} className="hover:bg-neutral-hover transition-colors">
                                    <td className="px-6 py-4">
                                        {student.status === 'absent' ? (
                                            <span className="text-neutral-textSecondary">-</span>
                                        ) : (
                                            <span className="font-black text-neutral-text">#{student.rank}</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-black">
                                                {student.name?.charAt(0)}
                                            </div>
                                            <span className={clsx(
                                                "font-bold",
                                                student.status === 'absent' ? 'text-neutral-textSecondary' : 'text-neutral-text'
                                            )}>
                                                {student.name}
                                                {student.status === 'absent' && <span className="text-xs text-danger ml-2">(Absent)</span>}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        {student.status === 'absent' ? (
                                            <span className="text-neutral-textSecondary">-</span>
                                        ) : (
                                            <span className="font-black">{student.marks}/{test.maxMarks}</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        {student.grade && (
                                            <span className={clsx(
                                                "px-2 py-1 rounded-lg text-xs font-black",
                                                student.grade.startsWith('A') ? 'bg-success/10 text-success' :
                                                    student.grade.startsWith('B') ? 'bg-primary/10 text-primary' :
                                                        student.grade.startsWith('C') ? 'bg-warning/10 text-warning' :
                                                            'bg-danger/10 text-danger'
                                            )}>
                                                {student.grade}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <RankChange change={student.rankChange} showLabel />
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        {student.percentile ? (
                                            <span className="font-bold text-neutral-text">{Math.round(student.percentile)}%</span>
                                        ) : '-'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

// Components
const KPICard = ({ title, value, icon, trend, subtitle, color }: any) => (
    <div className="bg-white p-6 rounded-2xl border border-neutral-border shadow-sm">
        <div className="flex justify-between items-start mb-4">
            <div className={clsx(
                "p-3 rounded-xl",
                color === 'teal' ? "bg-primary/10 text-primary" :
                    color === 'green' ? "bg-success/10 text-success" :
                        color === 'red' ? "bg-danger/10 text-danger" :
                            color === 'gold' ? "bg-amber-50 text-amber-600" :
                                "bg-neutral-bg text-neutral-textSecondary"
            )}>
                {icon}
            </div>
            {trend && (
                <span className={clsx(
                    "text-[10px] font-black uppercase px-2 py-1 rounded-full",
                    trend === 'positive' ? "bg-success/10 text-success" : "bg-danger/10 text-danger"
                )}>
                    {trend === 'positive' ? 'Good' : 'Alert'}
                </span>
            )}
        </div>
        <h3 className="text-[10px] font-black text-neutral-textSecondary uppercase tracking-widest mb-1">{title}</h3>
        <p className="text-3xl font-black text-neutral-text tracking-tighter">{value}</p>
        {subtitle && <p className="text-xs font-bold text-neutral-textSecondary mt-1 truncate">{subtitle}</p>}
    </div>
);

const RankChange = ({ change, showLabel = false }: { change: number; showLabel?: boolean }) => {
    if (!change || change === 0) {
        return (
            <span className="text-xs text-neutral-textSecondary flex items-center justify-end gap-1">
                <Minus size={12} />
                {showLabel && 'No change'}
            </span>
        );
    }
    if (change > 0) {
        return (
            <span className="text-xs text-success flex items-center justify-end gap-1">
                <ArrowUp size={12} />
                {showLabel && `Up ${change}`}
            </span>
        );
    }
    return (
        <span className="text-xs text-danger flex items-center justify-end gap-1">
            <ArrowDown size={12} />
            {showLabel && `Down ${Math.abs(change)}`}
        </span>
    );
};

const InsightCard = ({ icon, text }: { icon: string; text: string }) => (
    <div className="bg-white/80 backdrop-blur-sm p-4 rounded-xl border border-white/50">
        <span className="text-lg mr-2">{icon}</span>
        <span className="text-sm text-neutral-text">{text}</span>
    </div>
);

export default PerformanceAnalysis;
