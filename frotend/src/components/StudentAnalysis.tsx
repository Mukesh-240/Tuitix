import { useState, useEffect } from 'react';
import axios from 'axios';
import {
    X, TrendingUp, TrendingDown, BookOpen, Calendar, DollarSign,
    Award, AlertTriangle, Download, Share2, Bell, Brain, Minus
} from 'lucide-react';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    BarChart, Bar, Cell
} from 'recharts';
import { clsx } from 'clsx';

interface StudentAnalysisProps {
    studentId: string;
    onClose: () => void;
}

const SUBJECT_COLORS: Record<string, string> = {
    Math: '#3B82F6',
    Physics: '#8B5CF6',
    Chemistry: '#10B981',
    Biology: '#F59E0B',
    English: '#EC4899',
    'Social Science': '#6366F1',
    'Computer Science': '#14B8A6',
    Other: '#6B7280'
};

const StudentAnalysis = ({ studentId, onClose }: StudentAnalysisProps) => {
    const [data, setData] = useState<any>(null);
    const [aiAnalysis, setAiAnalysis] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [aiLoading, setAiLoading] = useState(false);
    const [viewMode, setViewMode] = useState<'teacher' | 'parent'>('teacher');

    useEffect(() => {
        fetchData();
    }, [studentId]);

    const fetchData = async () => {
        try {
            const res = await axios.get(`http://localhost:3001/api/tests/student/${studentId}/performance`);
            setData(res.data);
        } catch (error) {
            console.error('Error fetching student data:', error);
        } finally {
            setLoading(false);
        }
    };

    const generateAIAnalysis = async () => {
        setAiLoading(true);
        try {
            const res = await axios.get(`http://localhost:3001/api/tests/student/${studentId}/ai-analysis`);
            setAiAnalysis(res.data.aiAnalysis);
        } catch (error) {
            console.error('Error generating AI analysis:', error);
        } finally {
            setAiLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[200]">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
            </div>
        );
    }

    const { student, overallPercentage, subjectBreakdown, trendData, attendancePercent, feeStatus, currentRank, testCount } = data || {};

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl my-8 overflow-hidden animate-scale-up">
                {/* Header */}
                <div className="bg-gradient-to-r from-primary to-purple-600 p-6 text-white">
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-4">
                            <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-3xl font-black">
                                {student?.name?.charAt(0)}
                            </div>
                            <div>
                                <h2 className="text-2xl font-black">🎓 {student?.name}</h2>
                                <p className="text-white/80">AI-Powered Analysis</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="bg-white/20 backdrop-blur-sm rounded-xl p-1 flex">
                                <button
                                    onClick={() => setViewMode('teacher')}
                                    className={clsx(
                                        "px-4 py-2 rounded-lg text-sm font-bold transition-all",
                                        viewMode === 'teacher' ? 'bg-white text-primary' : 'text-white/80 hover:text-white'
                                    )}
                                >
                                    Teacher View
                                </button>
                                <button
                                    onClick={() => setViewMode('parent')}
                                    className={clsx(
                                        "px-4 py-2 rounded-lg text-sm font-bold transition-all",
                                        viewMode === 'parent' ? 'bg-white text-primary' : 'text-white/80 hover:text-white'
                                    )}
                                >
                                    Parent Report
                                </button>
                            </div>
                            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-full">
                                <X size={24} />
                            </button>
                        </div>
                    </div>
                </div>

                <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
                    {/* Quick Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <StatCard
                            label="Overall Score"
                            value={`${overallPercentage || 0}%`}
                            icon={<Award size={18} />}
                            color={overallPercentage >= 60 ? 'success' : 'danger'}
                        />
                        <StatCard
                            label="Current Rank"
                            value={currentRank ? `#${currentRank}` : 'N/A'}
                            icon={<TrendingUp size={18} />}
                            color="primary"
                        />
                        <StatCard
                            label="Attendance"
                            value={`${attendancePercent || 0}%`}
                            icon={<Calendar size={18} />}
                            color={attendancePercent >= 75 ? 'success' : 'warning'}
                        />
                        <StatCard
                            label="Fee Status"
                            value={feeStatus || 'Unknown'}
                            icon={<DollarSign size={18} />}
                            color={feeStatus === 'paid' ? 'success' : feeStatus === 'overdue' ? 'danger' : 'warning'}
                        />
                    </div>

                    {/* Performance Trend Chart */}
                    <div className="bg-neutral-bg/30 rounded-2xl border border-neutral-border p-6">
                        <h3 className="font-black text-neutral-text uppercase tracking-tight text-sm mb-4 flex items-center gap-2">
                            <TrendingUp size={16} className="text-primary" />
                            Performance Trend ({testCount || 0} tests)
                        </h3>
                        {trendData && trendData.length > 0 ? (
                            <ResponsiveContainer width="100%" height={200}>
                                <LineChart data={trendData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="testName" fontSize={10} axisLine={false} tickLine={false} />
                                    <YAxis domain={[0, 100]} fontSize={10} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
                                    <Tooltip
                                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                        formatter={(value) => [`${value}%`, 'Score']}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="percentage"
                                        stroke="#0891B2"
                                        strokeWidth={3}
                                        dot={{ r: 5, fill: '#0891B2', strokeWidth: 2, stroke: '#fff' }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        ) : (
                            <p className="text-center text-neutral-textSecondary py-8">No test data available</p>
                        )}
                    </div>

                    {/* Subject Breakdown */}
                    <div className="bg-neutral-bg/30 rounded-2xl border border-neutral-border p-6">
                        <h3 className="font-black text-neutral-text uppercase tracking-tight text-sm mb-4 flex items-center gap-2">
                            <BookOpen size={16} className="text-primary" />
                            Subject Breakdown
                        </h3>
                        {subjectBreakdown && subjectBreakdown.length > 0 ? (
                            <div className="space-y-4">
                                {subjectBreakdown.map((subject: any) => (
                                    <div key={subject.subject} className="flex items-center gap-4">
                                        <span className="w-24 text-sm font-bold text-neutral-text truncate">{subject.subject}</span>
                                        <div className="flex-1 h-6 bg-neutral-border rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2"
                                                style={{
                                                    width: `${subject.percentage}%`,
                                                    backgroundColor: SUBJECT_COLORS[subject.subject] || '#6B7280'
                                                }}
                                            >
                                                <span className="text-[10px] font-black text-white">{subject.percentage}%</span>
                                            </div>
                                        </div>
                                        <StatusBadge percentage={subject.percentage} />
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-center text-neutral-textSecondary py-4">No subject data available</p>
                        )}
                    </div>

                    {/* AI Insights Section */}
                    <div className="bg-gradient-to-br from-primary/5 to-purple-50 rounded-2xl border border-primary/20 p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-black text-primary uppercase tracking-tight text-sm flex items-center gap-2">
                                <Brain size={16} />
                                AI Insights
                            </h3>
                            {!aiAnalysis && (
                                <button
                                    onClick={generateAIAnalysis}
                                    disabled={aiLoading}
                                    className="btn-primary px-4 py-2 text-sm disabled:opacity-50"
                                >
                                    {aiLoading ? 'Analyzing...' : 'Generate AI Analysis'}
                                </button>
                            )}
                        </div>

                        {aiLoading && (
                            <div className="flex items-center justify-center py-8 gap-3">
                                <Brain className="text-primary animate-pulse" size={24} />
                                <span className="text-neutral-textSecondary">AI is analyzing student performance...</span>
                            </div>
                        )}

                        {aiAnalysis && (
                            <div className="space-y-4">
                                {viewMode === 'parent' && aiAnalysis.parentSummary && (
                                    <div className="bg-white/80 p-4 rounded-xl border border-white/50 mb-4">
                                        <p className="text-neutral-text">{aiAnalysis.parentSummary}</p>
                                    </div>
                                )}

                                {viewMode === 'teacher' && (
                                    <>
                                        {/* Strengths & Weaknesses */}
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="bg-success/10 p-4 rounded-xl">
                                                <h4 className="font-bold text-success mb-2 flex items-center gap-2">
                                                    <TrendingUp size={16} /> Strengths
                                                </h4>
                                                <ul className="space-y-1">
                                                    {aiAnalysis.strengths?.map((s: string, i: number) => (
                                                        <li key={i} className="text-sm text-neutral-text">• {s}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                            <div className="bg-danger/10 p-4 rounded-xl">
                                                <h4 className="font-bold text-danger mb-2 flex items-center gap-2">
                                                    <AlertTriangle size={16} /> Areas to Improve
                                                </h4>
                                                <ul className="space-y-1">
                                                    {aiAnalysis.weaknesses?.map((w: string, i: number) => (
                                                        <li key={i} className="text-sm text-neutral-text">• {w}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </div>

                                        {/* Predictions */}
                                        {aiAnalysis.predictions && (
                                            <div className="bg-primary/10 p-4 rounded-xl">
                                                <h4 className="font-bold text-primary mb-2">📊 Predictions</h4>
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div>
                                                        <p className="text-xs text-neutral-textSecondary">Next Test Estimate</p>
                                                        <p className="font-black text-neutral-text">{aiAnalysis.predictions.nextTestScore}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-neutral-textSecondary">Risk Level</p>
                                                        <span className={clsx(
                                                            "font-black",
                                                            aiAnalysis.predictions.riskLevel === 'low' ? 'text-success' :
                                                                aiAnalysis.predictions.riskLevel === 'medium' ? 'text-warning' : 'text-danger'
                                                        )}>
                                                            {aiAnalysis.predictions.riskLevel?.toUpperCase()}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {/* Recommendations */}
                                        {aiAnalysis.recommendations && (
                                            <div className="bg-white/80 p-4 rounded-xl">
                                                <h4 className="font-bold text-neutral-text mb-2">💡 Recommendations</h4>
                                                <ul className="space-y-2">
                                                    {aiAnalysis.recommendations.map((r: string, i: number) => (
                                                        <li key={i} className="text-sm text-neutral-text flex items-start gap-2">
                                                            <span className="text-primary font-bold">{i + 1}.</span>
                                                            {r}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        )}

                        {!aiAnalysis && !aiLoading && (
                            <p className="text-center text-neutral-textSecondary py-4">
                                Click "Generate AI Analysis" to get personalized insights
                            </p>
                        )}
                    </div>
                </div>

                {/* Footer Actions */}
                <div className="p-6 bg-neutral-bg/30 border-t border-neutral-border flex flex-wrap gap-3 justify-end">
                    <button className="btn-secondary px-4 py-2.5 flex items-center gap-2">
                        <Download size={18} />
                        Download PDF
                    </button>
                    <button className="btn-secondary px-4 py-2.5 flex items-center gap-2">
                        <Share2 size={18} />
                        Share with Parent
                    </button>
                    <button className="btn-secondary px-4 py-2.5 flex items-center gap-2">
                        <Bell size={18} />
                        Set Alert
                    </button>
                    <button onClick={onClose} className="btn-primary px-6 py-2.5">
                        Done
                    </button>
                </div>
            </div>
        </div>
    );
};

// Helper Components
const StatCard = ({ label, value, icon, color }: { label: string; value: string; icon: React.ReactNode; color: string }) => (
    <div className={clsx(
        "p-4 rounded-xl border",
        color === 'success' ? 'bg-success/5 border-success/20' :
            color === 'danger' ? 'bg-danger/5 border-danger/20' :
                color === 'warning' ? 'bg-warning/5 border-warning/20' :
                    'bg-primary/5 border-primary/20'
    )}>
        <div className="flex items-center gap-2 mb-2">
            <span className={clsx(
                color === 'success' ? 'text-success' :
                    color === 'danger' ? 'text-danger' :
                        color === 'warning' ? 'text-warning' : 'text-primary'
            )}>
                {icon}
            </span>
            <span className="text-xs text-neutral-textSecondary">{label}</span>
        </div>
        <p className="text-xl font-black text-neutral-text">{value}</p>
    </div>
);

const StatusBadge = ({ percentage }: { percentage: number }) => {
    if (percentage >= 90) return <span className="text-xs font-bold text-success">🌟 Excellent</span>;
    if (percentage >= 75) return <span className="text-xs font-bold text-primary">⭐ Good</span>;
    if (percentage >= 60) return <span className="text-xs font-bold text-warning">📈 Average</span>;
    return <span className="text-xs font-bold text-danger">⚠️ Needs Attention</span>;
};

export default StudentAnalysis;
