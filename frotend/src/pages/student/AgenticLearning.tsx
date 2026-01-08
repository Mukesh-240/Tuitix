import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
    Brain, Target, BookOpen, Trophy, ArrowRight, CheckCircle2,
    AlertCircle, Timer, Zap, Award, ChevronRight, Search,
    GraduationCap, Flame, Sparkles, BookMarked, PenTool,
    ChevronLeft, Star, TrendingUp, RefreshCw, History, Play, Eye
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { clsx } from 'clsx';
import confetti from 'canvas-confetti';
import 'katex/dist/katex.min.css';
import { InlineMath, BlockMath } from 'react-katex';

const API_URL = 'http://localhost:3001/api/agentic';

// Types
interface Lesson {
    lessonNumber: number;
    title: string;
    subConcept: string;
    content: string;
    formulas: { name: string; latex: string; explanation: string }[];
    keyPoints: string[];
    examples: { problem: string; solution: string; difficulty: string }[];
    estimatedTime: number;
    isCompleted: boolean;
}

interface Question {
    _id: string;
    text: string;
    type: string;
    options: string[];
    difficulty: string;
    source: string;
    pyqYear?: number;
}

interface QuizResult {
    questionId: string;
    text: string;
    options: string[];
    correctAnswer: string;
    userAnswer?: string;
    isCorrect?: boolean;
    explanation?: string;
}

interface SessionSummary {
    topicsLearned: string[];
    conceptsMastered: string[];
    formulasLearned: string[];
    overallScore: number;
    strengthAreas: string[];
    improvementAreas: string[];
    nextTopics: { topic: string; reason: string; priority: string }[];
    examReadiness?: { estimatedScore: number; topicMastery: number; practiceRecommendation: string };
}

interface SessionHistory {
    _id: string;
    topic: string;
    learnerType: string;
    depth: string;
    status: string;
    currentLessonIndex: number;
    createdAt: string;
    completedAt?: string;
    curriculum?: { totalLessons: number };
}

// Stages
const STAGES = [
    { id: 'input', name: 'Setup', icon: <Brain size={20} /> },
    { id: 'curriculum', name: 'Curriculum', icon: <Target size={20} /> },
    { id: 'lesson', name: 'Lesson', icon: <BookOpen size={20} /> },
    { id: 'quiz', name: 'Quiz', icon: <PenTool size={20} /> },
    { id: 'summary', name: 'Summary', icon: <Trophy size={20} /> }
];

// LaTeX Rendering Component
const RenderMath = ({ text }: { text: string }) => {
    if (!text) return null;

    // Split by display math ($$...$$) and inline math ($...$)
    const parts = text.split(/(\$\$[\s\S]*?\$\$|\$[^\$]+?\$)/g);

    return (
        <>
            {parts.map((part, idx) => {
                if (part.startsWith('$$') && part.endsWith('$$')) {
                    const latex = part.slice(2, -2).trim();
                    try {
                        return <BlockMath key={idx} math={latex} />;
                    } catch {
                        return <code key={idx} className="bg-red-100 text-red-600 px-2 py-1 rounded">{latex}</code>;
                    }
                } else if (part.startsWith('$') && part.endsWith('$')) {
                    const latex = part.slice(1, -1).trim();
                    try {
                        return <InlineMath key={idx} math={latex} />;
                    } catch {
                        return <code key={idx} className="bg-red-100 text-red-600 px-1 rounded">{latex}</code>;
                    }
                }
                // Regular text - preserve line breaks
                return <span key={idx}>{part.split('\n').map((line, i) => (
                    <span key={i}>
                        {line}
                        {i < part.split('\n').length - 1 && <br />}
                    </span>
                ))}</span>;
            })}
        </>
    );
};

const AgenticLearning = () => {
    const { user } = useAuth();
    const headers = useMemo(() => ({ Authorization: `Bearer ${user?.token}` }), [user?.token]);

    // State
    const [stage, setStage] = useState<string>('input');
    const [loading, setLoading] = useState(false);
    const [statusMsg, setStatusMsg] = useState('');
    const [error, setError] = useState('');

    // Session History State
    const [sessionHistory, setSessionHistory] = useState<SessionHistory[]>([]);
    const [showHistory, setShowHistory] = useState(false);

    // Input state
    const [topic, setTopic] = useState('');
    const [learnerType, setLearnerType] = useState<'common' | 'jee-neet'>('common');
    const [depth, setDepth] = useState<'low' | 'medium' | 'high'>('medium');

    // Session state
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [curriculum, setCurriculum] = useState<any>(null);
    const [currentLessonIndex, setCurrentLessonIndex] = useState(0);
    const [currentLesson, setCurrentLesson] = useState<Lesson | null>(null);

    // Quiz state
    const [quizQuestions, setQuizQuestions] = useState<Question[]>([]);
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [quizAnswers, setQuizAnswers] = useState<{ questionId: string; answer: string; timeSpent: number }[]>([]);
    const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
    const [quizScore, setQuizScore] = useState<number | null>(null);
    const [questionStartTime, setQuestionStartTime] = useState(Date.now());

    // Summary state
    const [sessionSummary, setSessionSummary] = useState<SessionSummary | null>(null);

    // Fetch session history on mount
    useEffect(() => {
        fetchSessionHistory();
    }, []);

    const fetchSessionHistory = async () => {
        try {
            const res = await axios.get(`${API_URL}/history`, { headers });
            setSessionHistory(res.data);
        } catch (err) {
            console.error('Failed to fetch history:', err);
        }
    };

    // Helpers
    const triggerConfetti = () => {
        confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#0891B2', '#06B6D4', '#10B981', '#F59E0B']
        });
    };

    // Resume Session
    const resumeSession = async (session: SessionHistory) => {
        setLoading(true);
        setStatusMsg('Resuming your session...');
        setError('');
        setSessionId(session._id);

        try {
            // Fetch curriculum
            const currRes = await axios.get(`${API_URL}/${session._id}/curriculum`, { headers });
            setCurriculum(currRes.data.curriculum);
            setCurrentLessonIndex(session.currentLessonIndex || 0);

            if (session.status === 'completed') {
                // View completed session summary
                const summaryRes = await axios.get(`${API_URL}/${session._id}/summary`, { headers });
                setSessionSummary(summaryRes.data.summary);
                setStage('summary');
            } else {
                setStage('curriculum');
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to resume session');
        } finally {
            setLoading(false);
        }
    };

    // API Calls
    const startSession = async () => {
        if (!topic.trim()) return;
        setLoading(true);
        setStatusMsg('Initializing your learning session...');
        setError('');

        try {
            const res = await axios.post(`${API_URL}/start`, {
                topic: topic.trim(),
                learnerType,
                depth
            }, { headers });

            setSessionId(res.data.sessionId);

            if (res.data.isResume) {
                setStatusMsg('Resuming your session...');
                setCurrentLessonIndex(res.data.currentLessonIndex || 0);
            }
            await fetchCurriculum(res.data.sessionId);
            fetchSessionHistory(); // Refresh history
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to start session');
            setLoading(false);
        }
    };

    const fetchCurriculum = async (sid: string) => {
        setStatusMsg('AI is generating your personalized curriculum...');
        try {
            const res = await axios.get(`${API_URL}/${sid}/curriculum`, { headers });
            setCurriculum(res.data.curriculum);
            setStage('curriculum');
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to generate curriculum');
        } finally {
            setLoading(false);
        }
    };

    const fetchLesson = async (index: number) => {
        setLoading(true);
        setStatusMsg('AI is preparing your lesson notes...');
        try {
            const res = await axios.get(`${API_URL}/${sessionId}/lesson/${index}`, { headers });
            setCurrentLesson(res.data.lesson);
            setCurrentLessonIndex(index);
            setStage('lesson');
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to fetch lesson');
        } finally {
            setLoading(false);
        }
    };

    const completeLesson = async () => {
        setLoading(true);
        try {
            await axios.post(`${API_URL}/${sessionId}/lesson/${currentLessonIndex}/complete`, {}, { headers });
            await fetchQuiz(currentLessonIndex);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to complete lesson');
            setLoading(false);
        }
    };

    const fetchQuiz = async (index: number) => {
        setStatusMsg('AI is generating your quiz...');
        try {
            const res = await axios.get(`${API_URL}/${sessionId}/quiz/${index}`, { headers });

            if (res.data.alreadyCompleted) {
                proceedAfterQuiz();
                return;
            }

            setQuizQuestions(res.data.quiz.questions);
            setCurrentQuestionIndex(0);
            setQuizAnswers([]);
            setQuizResults([]);
            setQuizScore(null);
            setQuestionStartTime(Date.now());
            setStage('quiz');
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to fetch quiz');
        } finally {
            setLoading(false);
        }
    };

    const handleQuizAnswer = (answer: string) => {
        const timeSpent = Math.round((Date.now() - questionStartTime) / 1000);
        const newAnswer = {
            questionId: quizQuestions[currentQuestionIndex]._id,
            answer,
            timeSpent
        };

        const updatedAnswers = [...quizAnswers, newAnswer];
        setQuizAnswers(updatedAnswers);

        if (currentQuestionIndex + 1 < quizQuestions.length) {
            setCurrentQuestionIndex(currentQuestionIndex + 1);
            setQuestionStartTime(Date.now());
        } else {
            submitQuiz(updatedAnswers);
        }
    };

    const submitQuiz = async (answers: typeof quizAnswers) => {
        setLoading(true);
        setStatusMsg('Evaluating your answers...');
        try {
            const res = await axios.post(
                `${API_URL}/${sessionId}/quiz/${currentLessonIndex}/submit`,
                { answers },
                { headers }
            );

            setQuizScore(res.data.score);
            setQuizResults(res.data.results);

            if (res.data.score >= 70) {
                triggerConfetti();
            }
            fetchSessionHistory(); // Refresh history
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to submit quiz');
        } finally {
            setLoading(false);
        }
    };

    const proceedAfterQuiz = () => {
        const totalLessons = curriculum?.totalLessons || 0;
        if (currentLessonIndex + 1 < totalLessons) {
            setCurrentLessonIndex(currentLessonIndex + 1);
            setStage('curriculum');
        } else {
            fetchSummary();
        }
    };

    const fetchSummary = async () => {
        setLoading(true);
        setStatusMsg('Generating your learning summary...');
        try {
            const res = await axios.get(`${API_URL}/${sessionId}/summary`, { headers });
            setSessionSummary(res.data.summary);
            setStage('summary');
            triggerConfetti();
            fetchSessionHistory(); // Refresh history
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to generate summary');
        } finally {
            setLoading(false);
        }
    };

    const resetSession = () => {
        setStage('input');
        setTopic('');
        setSessionId(null);
        setCurriculum(null);
        setCurrentLesson(null);
        setQuizQuestions([]);
        setSessionSummary(null);
        setError('');
        setCurrentLessonIndex(0);
        fetchSessionHistory();
    };

    // Render functions
    const renderLoading = () => (
        <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
            <div className="relative mb-6">
                <div className="w-16 h-16 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
            </div>
            <h3 className="text-xl font-bold text-neutral-text mb-1">{statusMsg}</h3>
            <p className="text-neutral-textSecondary text-sm">Our AI agents are working...</p>
        </div>
    );

    const renderStageIndicator = () => (
        <div className="flex justify-between items-center mb-8 px-2">
            {STAGES.map((s, idx) => (
                <div key={s.id} className="flex flex-col items-center relative flex-1">
                    <div
                        className={clsx(
                            "w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 z-10",
                            stage === s.id ? "bg-primary text-white shadow-lg scale-110" :
                                STAGES.findIndex(st => st.id === stage) > idx ? "bg-success text-white" :
                                    "bg-white text-neutral-textSecondary border border-neutral-border"
                        )}
                    >
                        {STAGES.findIndex(st => st.id === stage) > idx ? <CheckCircle2 size={20} /> : s.icon}
                    </div>
                    <span className={clsx(
                        "text-[10px] font-bold mt-2 uppercase tracking-wider",
                        stage === s.id ? "text-neutral-text" : "text-neutral-textSecondary"
                    )}>
                        {s.name}
                    </span>
                    {idx < STAGES.length - 1 && (
                        <div className={clsx(
                            "absolute left-[calc(50%+20px)] top-5 h-[2px] w-[calc(100%-40px)]",
                            STAGES.findIndex(st => st.id === stage) > idx ? "bg-success" : "bg-neutral-border"
                        )} />
                    )}
                </div>
            ))}
        </div>
    );

    const renderSessionHistory = () => {
        const inProgressSessions = sessionHistory.filter(s => s.status !== 'completed');
        const completedSessions = sessionHistory.filter(s => s.status === 'completed');

        return (
            <div className="bg-white rounded-2xl p-6 border border-neutral-border shadow-lg space-y-6">
                <div className="flex items-center justify-between">
                    <h3 className="font-bold text-lg text-neutral-text flex items-center gap-2">
                        <History className="text-primary" size={20} />
                        Your Learning History
                    </h3>
                    <button
                        onClick={() => setShowHistory(!showHistory)}
                        className="text-sm text-primary hover:underline"
                    >
                        {showHistory ? 'Hide' : 'Show All'}
                    </button>
                </div>

                {/* In Progress Sessions */}
                {inProgressSessions.length > 0 && (
                    <div>
                        <h4 className="text-xs font-bold text-amber-600 uppercase tracking-wider mb-3 flex items-center gap-2">
                            <Play size={14} />
                            Resume Learning
                        </h4>
                        <div className="space-y-2">
                            {inProgressSessions.slice(0, showHistory ? 10 : 3).map((session) => (
                                <div
                                    key={session._id}
                                    className="flex items-center justify-between p-4 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 transition-colors cursor-pointer"
                                    onClick={() => resumeSession(session)}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-lg bg-amber-500 text-white flex items-center justify-center">
                                            <Brain size={20} />
                                        </div>
                                        <div>
                                            <p className="font-bold text-neutral-text">{session.topic}</p>
                                            <p className="text-xs text-neutral-textSecondary">
                                                Lesson {(session.currentLessonIndex || 0) + 1}/{session.curriculum?.totalLessons || '?'} • {session.learnerType === 'jee-neet' ? 'JEE/NEET' : 'General'}
                                            </p>
                                        </div>
                                    </div>
                                    <button className="btn-primary px-4 py-2 text-sm flex items-center gap-2">
                                        <Play size={16} />
                                        Resume
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Completed Sessions */}
                {showHistory && completedSessions.length > 0 && (
                    <div>
                        <h4 className="text-xs font-bold text-success uppercase tracking-wider mb-3 flex items-center gap-2">
                            <CheckCircle2 size={14} />
                            Completed Sessions
                        </h4>
                        <div className="space-y-2">
                            {completedSessions.slice(0, 5).map((session) => (
                                <div
                                    key={session._id}
                                    className="flex items-center justify-between p-4 bg-success/5 border border-success/20 rounded-xl hover:bg-success/10 transition-colors cursor-pointer"
                                    onClick={() => resumeSession(session)}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-lg bg-success text-white flex items-center justify-center">
                                            <Trophy size={20} />
                                        </div>
                                        <div>
                                            <p className="font-bold text-neutral-text">{session.topic}</p>
                                            <p className="text-xs text-neutral-textSecondary">
                                                Completed {new Date(session.completedAt!).toLocaleDateString()} • {session.curriculum?.totalLessons || '?'} lessons
                                            </p>
                                        </div>
                                    </div>
                                    <button className="px-4 py-2 text-sm flex items-center gap-2 text-success hover:bg-success/10 rounded-lg transition-colors">
                                        <Eye size={16} />
                                        View
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {sessionHistory.length === 0 && (
                    <p className="text-center text-neutral-textSecondary py-4">No learning sessions yet. Start your first one!</p>
                )}
            </div>
        );
    };

    const renderInputStage = () => (
        <div className="max-w-2xl mx-auto space-y-6 animate-scale-up">
            {/* Header */}
            <div className="bg-white p-6 rounded-2xl border border-neutral-border shadow-lg flex items-center justify-between overflow-hidden relative group">
                <div className="flex items-center space-x-5 relative z-10">
                    <div className="w-16 h-16 bg-gradient-to-br from-primary to-cyan-400 rounded-2xl flex items-center justify-center text-white transform group-hover:rotate-6 transition-transform">
                        <Brain size={32} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-neutral-text">Agentic Learning</h1>
                        <p className="text-neutral-textSecondary text-sm">Multi-Agent AI Learning System</p>
                    </div>
                </div>
                <div className="absolute -right-20 -top-20 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
            </div>

            {/* Session History */}
            {renderSessionHistory()}

            {/* Input Form */}
            <div className="bg-white rounded-2xl p-8 border border-neutral-border shadow-lg space-y-8">
                <h3 className="text-lg font-bold text-neutral-text">Start New Learning Session</h3>

                {/* Topic Input */}
                <div>
                    <label className="block text-xs font-bold text-neutral-textSecondary mb-2 uppercase tracking-widest">
                        What concept do you want to learn?
                    </label>
                    <div className="relative">
                        <input
                            type="text"
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            placeholder="e.g. Laws of Motion, Organic Chemistry, Calculus..."
                            className="input-field py-4 px-5 text-lg"
                        />
                        <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-textSecondary" size={20} />
                    </div>
                </div>

                {/* Learner Type */}
                <div>
                    <label className="block text-xs font-bold text-neutral-textSecondary mb-4 uppercase tracking-widest">
                        Who are you?
                    </label>
                    <div className="grid grid-cols-2 gap-4">
                        <button
                            onClick={() => setLearnerType('common')}
                            className={clsx(
                                "p-5 rounded-xl border-2 transition-all flex flex-col items-center gap-3 group",
                                learnerType === 'common'
                                    ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                                    : "border-neutral-border hover:border-primary/50"
                            )}
                        >
                            <div className={clsx(
                                "w-14 h-14 rounded-xl flex items-center justify-center transition-all",
                                learnerType === 'common'
                                    ? "bg-primary text-white"
                                    : "bg-neutral-bg text-neutral-textSecondary group-hover:bg-primary/10 group-hover:text-primary"
                            )}>
                                <BookMarked size={28} />
                            </div>
                            <div className="text-center">
                                <p className="font-bold text-neutral-text">Common Learner</p>
                                <p className="text-xs text-neutral-textSecondary mt-1">General understanding</p>
                            </div>
                        </button>

                        <button
                            onClick={() => setLearnerType('jee-neet')}
                            className={clsx(
                                "p-5 rounded-xl border-2 transition-all flex flex-col items-center gap-3 group",
                                learnerType === 'jee-neet'
                                    ? "border-amber-500 bg-amber-50 ring-2 ring-amber-200"
                                    : "border-neutral-border hover:border-amber-400"
                            )}
                        >
                            <div className={clsx(
                                "w-14 h-14 rounded-xl flex items-center justify-center transition-all",
                                learnerType === 'jee-neet'
                                    ? "bg-gradient-to-br from-amber-500 to-orange-500 text-white"
                                    : "bg-neutral-bg text-neutral-textSecondary group-hover:bg-amber-50 group-hover:text-amber-500"
                            )}>
                                <GraduationCap size={28} />
                            </div>
                            <div className="text-center">
                                <p className="font-bold text-neutral-text">JEE/NEET Aspirant</p>
                                <p className="text-xs text-neutral-textSecondary mt-1">40 years PYQ + Syllabus</p>
                            </div>
                        </button>
                    </div>
                </div>

                {/* Depth Selection */}
                <div>
                    <label className="block text-xs font-bold text-neutral-textSecondary mb-4 uppercase tracking-widest">
                        Lesson Depth
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                        {[
                            { value: 'low', label: 'Low', desc: '3-4 lessons', icon: <Zap size={20} /> },
                            { value: 'medium', label: 'Medium', desc: '5-7 lessons', icon: <Flame size={20} /> },
                            { value: 'high', label: 'High', desc: '8-12 lessons', icon: <Sparkles size={20} /> }
                        ].map((d) => (
                            <button
                                key={d.value}
                                onClick={() => setDepth(d.value as 'low' | 'medium' | 'high')}
                                className={clsx(
                                    "p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2",
                                    depth === d.value
                                        ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                                        : "border-neutral-border hover:border-primary/50"
                                )}
                            >
                                <div className={clsx(
                                    "w-10 h-10 rounded-lg flex items-center justify-center transition-all",
                                    depth === d.value ? "bg-primary text-white" : "bg-neutral-bg text-neutral-textSecondary"
                                )}>
                                    {d.icon}
                                </div>
                                <p className="font-bold text-neutral-text">{d.label}</p>
                                <p className="text-[10px] text-neutral-textSecondary">{d.desc}</p>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Error */}
                {error && (
                    <div className="p-4 bg-danger/10 border border-danger/20 rounded-xl flex items-center gap-3 text-danger">
                        <AlertCircle size={20} />
                        <span className="font-medium">{error}</span>
                    </div>
                )}

                {/* Start Button */}
                <button
                    onClick={startSession}
                    disabled={!topic.trim() || loading}
                    className="btn-primary w-full py-4 text-lg space-x-3 shadow-lg shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <span>Start Learning Journey</span>
                    <ArrowRight size={20} />
                </button>
            </div>
        </div>
    );

    const renderCurriculumStage = () => (
        <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
            {/* Header */}
            <div className="text-center">
                <h2 className="text-3xl font-bold text-neutral-text mb-2">Your Learning Path</h2>
                <p className="text-neutral-textSecondary">
                    {curriculum?.totalLessons} lessons • ~{curriculum?.estimatedTotalTime} minutes total
                </p>
            </div>

            {/* Lessons Grid */}
            <div className="grid gap-4">
                {curriculum?.outline?.map((lesson: any, idx: number) => {
                    const isCompleted = idx < currentLessonIndex;
                    const isCurrent = idx === currentLessonIndex;
                    const isLocked = idx > currentLessonIndex;

                    return (
                        <div
                            key={idx}
                            className={clsx(
                                "bg-white rounded-2xl p-6 border transition-all",
                                isCompleted ? "border-success/30 bg-success/5" :
                                    isCurrent ? "border-primary shadow-lg ring-2 ring-primary/20" :
                                        "border-neutral-border opacity-60"
                            )}
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className={clsx(
                                        "w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg",
                                        isCompleted ? "bg-success text-white" :
                                            isCurrent ? "bg-primary text-white" :
                                                "bg-neutral-bg text-neutral-textSecondary"
                                    )}>
                                        {isCompleted ? <CheckCircle2 size={24} /> : idx + 1}
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-lg text-neutral-text">{lesson.title}</h3>
                                        <p className="text-sm text-neutral-textSecondary">{lesson.subConcept}</p>
                                    </div>
                                </div>

                                {isCurrent && (
                                    <button
                                        onClick={() => fetchLesson(idx)}
                                        disabled={loading}
                                        className="btn-primary px-6 py-2.5 space-x-2"
                                    >
                                        <span>Start Lesson</span>
                                        <ArrowRight size={18} />
                                    </button>
                                )}

                                {isLocked && (
                                    <span className="text-xs font-medium text-neutral-textSecondary uppercase tracking-wider">
                                        Locked
                                    </span>
                                )}

                                {isCompleted && (
                                    <span className="px-3 py-1.5 bg-success/10 text-success text-xs font-bold rounded-lg uppercase">
                                        Completed
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );

    const renderLessonStage = () => {
        if (!currentLesson) return null;

        return (
            <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
                {/* Lesson Header */}
                <div className="bg-white rounded-2xl p-6 border border-neutral-border shadow-lg">
                    <div className="flex items-center justify-between mb-4">
                        <button
                            onClick={() => setStage('curriculum')}
                            className="flex items-center gap-2 text-neutral-textSecondary hover:text-primary transition-colors"
                        >
                            <ChevronLeft size={20} />
                            <span className="text-sm font-medium">Back to Curriculum</span>
                        </button>
                        <span className="px-3 py-1 bg-primary/10 text-primary text-xs font-bold rounded-lg">
                            Lesson {currentLessonIndex + 1}
                        </span>
                    </div>
                    <h1 className="text-2xl font-bold text-neutral-text mb-2">{currentLesson.title}</h1>
                    <p className="text-neutral-textSecondary">{currentLesson.subConcept}</p>
                    <div className="flex items-center gap-4 mt-4 text-sm text-neutral-textSecondary">
                        <span className="flex items-center gap-1">
                            <Timer size={16} />
                            {currentLesson.estimatedTime} min read
                        </span>
                    </div>
                </div>

                {/* Lesson Content with proper math rendering */}
                <div className="bg-white rounded-2xl p-8 border border-neutral-border shadow-lg prose prose-lg max-w-none">
                    <RenderMath text={currentLesson.content || ''} />
                </div>

                {/* Key Points */}
                {currentLesson.keyPoints?.length > 0 && (
                    <div className="bg-gradient-to-br from-primary/5 to-cyan-50 rounded-2xl p-6 border border-primary/20">
                        <h3 className="font-bold text-lg text-neutral-text mb-4 flex items-center gap-2">
                            <Star className="text-primary" size={20} />
                            Key Points
                        </h3>
                        <ul className="space-y-3">
                            {currentLesson.keyPoints.map((point, idx) => (
                                <li key={idx} className="flex items-start gap-3">
                                    <CheckCircle2 className="text-success mt-0.5 shrink-0" size={18} />
                                    <span className="text-neutral-text"><RenderMath text={point} /></span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {/* Formulas with KaTeX */}
                {currentLesson.formulas?.length > 0 && (
                    <div className="bg-white rounded-2xl p-6 border border-neutral-border shadow-lg">
                        <h3 className="font-bold text-lg text-neutral-text mb-4 flex items-center gap-2">
                            <Zap className="text-amber-500" size={20} />
                            Important Formulas
                        </h3>
                        <div className="grid gap-4">
                            {currentLesson.formulas.map((formula, idx) => (
                                <div key={idx} className="p-4 bg-neutral-bg rounded-xl">
                                    <p className="font-bold text-neutral-text mb-3">{formula.name}</p>
                                    <div className="text-center p-4 bg-white rounded-lg mb-3 overflow-x-auto">
                                        <BlockMath math={formula.latex} />
                                    </div>
                                    <p className="text-sm text-neutral-textSecondary">{formula.explanation}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Examples */}
                {currentLesson.examples?.length > 0 && (
                    <div className="bg-white rounded-2xl p-6 border border-neutral-border shadow-lg">
                        <h3 className="font-bold text-lg text-neutral-text mb-4 flex items-center gap-2">
                            <BookOpen className="text-primary" size={20} />
                            Worked Examples
                        </h3>
                        <div className="space-y-6">
                            {currentLesson.examples.map((example, idx) => (
                                <div key={idx} className="border-l-4 border-primary pl-4">
                                    <p className="font-bold text-neutral-text mb-2">Problem {idx + 1}</p>
                                    <div className="text-neutral-text mb-4">
                                        <RenderMath text={example.problem} />
                                    </div>
                                    <div className="bg-success/5 border border-success/20 rounded-lg p-4">
                                        <p className="font-medium text-success mb-2">Solution:</p>
                                        <div className="text-neutral-text">
                                            <RenderMath text={example.solution} />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Complete Button */}
                <div className="flex justify-center pt-4">
                    <button
                        onClick={completeLesson}
                        disabled={loading}
                        className="btn-primary px-10 py-4 text-lg space-x-3 shadow-xl shadow-primary/20"
                    >
                        <span>I've Read This - Take Quiz</span>
                        <ArrowRight size={20} />
                    </button>
                </div>
            </div>
        );
    };

    const renderQuizStage = () => {
        // Show results if quiz is submitted
        if (quizScore !== null) {
            return (
                <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
                    {/* Score Card */}
                    <div className={clsx(
                        "rounded-2xl p-8 text-center",
                        quizScore >= 70 ? "bg-gradient-to-br from-success to-emerald-500" : "bg-gradient-to-br from-amber-500 to-orange-500"
                    )}>
                        <div className="text-white/70 text-sm font-bold uppercase tracking-wider mb-2">Your Score</div>
                        <div className="text-6xl font-black text-white mb-2">{quizScore}%</div>
                        <p className="text-white/90">
                            {quizScore >= 90 ? "Excellent! You've mastered this topic!" :
                                quizScore >= 70 ? "Good job! You're ready to move on." :
                                    "Keep practicing to improve your understanding."}
                        </p>
                    </div>

                    {/* XP Breakdown Card */}
                    <div className="bg-white rounded-2xl p-6 border border-neutral-border">
                        <h3 className="font-bold text-lg text-neutral-text mb-4 flex items-center gap-2">
                            <Zap className="text-amber-500" size={20} />
                            XP Earned
                        </h3>
                        <div className="grid grid-cols-3 gap-4 text-center">
                            <div className="p-3 bg-success/10 rounded-xl">
                                <p className="text-2xl font-bold text-success">+{quizResults.filter(r => r.isCorrect).length * 4}</p>
                                <p className="text-xs text-neutral-textSecondary">{quizResults.filter(r => r.isCorrect).length} correct × 4 XP</p>
                            </div>
                            <div className="p-3 bg-danger/10 rounded-xl">
                                <p className="text-2xl font-bold text-danger">-{quizResults.filter(r => !r.isCorrect).length}</p>
                                <p className="text-xs text-neutral-textSecondary">{quizResults.filter(r => !r.isCorrect).length} wrong × -1 XP</p>
                            </div>
                            <div className="p-3 bg-primary/10 rounded-xl">
                                <p className="text-2xl font-bold text-primary">
                                    {Math.max(0, quizResults.filter(r => r.isCorrect).length * 4 - quizResults.filter(r => !r.isCorrect).length)}
                                </p>
                                <p className="text-xs text-neutral-textSecondary">Net XP Earned</p>
                            </div>
                        </div>
                    </div>

                    {/* Results */}
                    <div className="bg-white rounded-2xl p-6 border border-neutral-border space-y-4">
                        <h3 className="font-bold text-lg text-neutral-text">Review Answers</h3>
                        {quizResults.map((result, idx) => (
                            <div key={idx} className={clsx(
                                "p-4 rounded-xl border",
                                result.isCorrect ? "bg-success/5 border-success/20" : "bg-danger/5 border-danger/20"
                            )}>
                                <div className="flex items-start gap-3 mb-3">
                                    {result.isCorrect ? (
                                        <CheckCircle2 className="text-success shrink-0 mt-0.5" size={20} />
                                    ) : (
                                        <AlertCircle className="text-danger shrink-0 mt-0.5" size={20} />
                                    )}
                                    <div className="flex-1">
                                        <div className="font-medium text-neutral-text mb-2">
                                            <RenderMath text={result.text} />
                                        </div>
                                        <div className="flex items-center gap-2 text-xs">
                                            {result.isCorrect ? (
                                                <span className="px-2 py-1 bg-success/20 text-success rounded font-bold">+4 XP</span>
                                            ) : (
                                                <span className="px-2 py-1 bg-danger/20 text-danger rounded font-bold">-1 XP</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="ml-8 space-y-3 text-sm">
                                    {/* Always show student's answer */}
                                    <div className={clsx(
                                        "p-3 rounded-lg",
                                        result.isCorrect ? "bg-success/10" : "bg-danger/10"
                                    )}>
                                        <p className="text-xs font-bold uppercase tracking-wider text-neutral-textSecondary mb-1">Your Answer:</p>
                                        <p className={result.isCorrect ? "text-success font-medium" : "text-danger font-medium"}>
                                            <RenderMath text={result.userAnswer || 'Not answered'} />
                                        </p>
                                    </div>

                                    {/* Show correct answer if wrong */}
                                    {!result.isCorrect && (
                                        <div className="p-3 rounded-lg bg-success/10">
                                            <p className="text-xs font-bold uppercase tracking-wider text-neutral-textSecondary mb-1">Correct Answer:</p>
                                            <p className="text-success font-medium"><RenderMath text={result.correctAnswer} /></p>
                                        </div>
                                    )}

                                    {/* Explanation */}
                                    {result.explanation && (
                                        <div className="p-3 rounded-lg bg-neutral-bg">
                                            <p className="text-xs font-bold uppercase tracking-wider text-neutral-textSecondary mb-1">Explanation:</p>
                                            <p className="text-neutral-text"><RenderMath text={result.explanation} /></p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Continue Button */}
                    <div className="flex justify-center">
                        <button
                            onClick={proceedAfterQuiz}
                            className="btn-primary px-10 py-4 text-lg space-x-3"
                        >
                            <span>Continue Learning</span>
                            <ArrowRight size={20} />
                        </button>
                    </div>
                </div>
            );
        }

        // Quiz in progress
        const question = quizQuestions[currentQuestionIndex];
        if (!question) return null;

        return (
            <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
                <div className="bg-white rounded-2xl border border-neutral-border shadow-lg overflow-hidden">
                    {/* Progress Bar */}
                    <div className="h-1.5 bg-neutral-bg">
                        <div
                            className="h-full bg-primary transition-all duration-500"
                            style={{ width: `${((currentQuestionIndex + 1) / quizQuestions.length) * 100}%` }}
                        />
                    </div>

                    <div className="p-8">
                        <div className="flex justify-between items-center mb-8">
                            <div className="flex items-center gap-3">
                                <span className="px-3 py-1 bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider rounded-lg">
                                    Quiz
                                </span>
                                <span className="text-sm font-bold text-neutral-textSecondary">
                                    Q{currentQuestionIndex + 1} / {quizQuestions.length}
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className={clsx(
                                    "px-2 py-1 rounded text-xs font-bold uppercase",
                                    question.difficulty === 'easy' ? "bg-success/10 text-success" :
                                        question.difficulty === 'medium' ? "bg-amber-50 text-amber-600" :
                                            "bg-danger/10 text-danger"
                                )}>
                                    {question.difficulty}
                                </span>
                                {(question.source === 'similar-to-pyq' && question.pyqYear) ? (
                                    <span className="px-2 py-1 bg-amber-50 text-amber-600 rounded text-xs font-bold">
                                        PYQ Style {question.pyqYear}
                                    </span>
                                ) : (['pyq', 'similar-to-pyq', 'pyq-style'].includes(question.source || '')) && (
                                    <span className="px-2 py-1 bg-amber-50 text-amber-600 rounded text-xs font-bold">
                                        PYQ Pattern
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="text-xl font-bold text-neutral-text mb-10 leading-relaxed">
                            <RenderMath text={question.text} />
                        </div>

                        <div className="grid gap-4">
                            {question.options.map((opt, i) => (
                                <button
                                    key={i}
                                    onClick={() => handleQuizAnswer(opt)}
                                    className="w-full text-left p-5 rounded-xl border border-neutral-border hover:border-primary hover:bg-primary/5 transition-all flex items-center justify-between group"
                                >
                                    <span className="font-semibold text-neutral-text group-hover:text-primary transition-colors">
                                        <RenderMath text={opt} />
                                    </span>
                                    <ChevronRight className="text-neutral-textSecondary group-hover:text-primary opacity-30 group-hover:opacity-100 group-hover:translate-x-1 transition-all" size={18} />
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderSummaryStage = () => {
        if (!sessionSummary) return null;

        return (
            <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
                {/* Completion Banner */}
                <div className="bg-gradient-to-br from-primary via-cyan-500 to-teal-500 rounded-2xl p-8 text-center text-white relative overflow-hidden">
                    <Award className="mx-auto mb-4" size={48} />
                    <h1 className="text-3xl font-black mb-2">Congratulations!</h1>
                    <p className="text-white/90 text-lg mb-4">You've completed your learning journey on "{topic || curriculum?.topic}"</p>
                    <div className="text-5xl font-black">{sessionSummary.overallScore}%</div>
                    <p className="text-white/80 text-sm mt-2">Overall Score</p>
                    <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                    {/* Topics Learned */}
                    <div className="bg-white rounded-2xl p-6 border border-neutral-border">
                        <h3 className="font-bold text-lg text-neutral-text mb-4 flex items-center gap-2">
                            <CheckCircle2 className="text-success" size={20} />
                            Topics Learned
                        </h3>
                        <ul className="space-y-2">
                            {sessionSummary.topicsLearned.map((t, i) => (
                                <li key={i} className="flex items-center gap-2 text-neutral-text">
                                    <Star className="text-amber-400 shrink-0" size={16} />
                                    {t}
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Strengths */}
                    <div className="bg-white rounded-2xl p-6 border border-neutral-border">
                        <h3 className="font-bold text-lg text-neutral-text mb-4 flex items-center gap-2">
                            <TrendingUp className="text-success" size={20} />
                            Strength Areas
                        </h3>
                        <ul className="space-y-2">
                            {sessionSummary.strengthAreas.map((s, i) => (
                                <li key={i} className="flex items-center gap-2 text-neutral-text">
                                    <Zap className="text-success shrink-0" size={16} />
                                    {s}
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Areas to Improve */}
                    <div className="bg-white rounded-2xl p-6 border border-neutral-border">
                        <h3 className="font-bold text-lg text-neutral-text mb-4 flex items-center gap-2">
                            <RefreshCw className="text-amber-500" size={20} />
                            Areas to Improve
                        </h3>
                        <ul className="space-y-2">
                            {sessionSummary.improvementAreas.map((a, i) => (
                                <li key={i} className="flex items-center gap-2 text-neutral-text">
                                    <AlertCircle className="text-amber-500 shrink-0" size={16} />
                                    {a}
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Next Topics */}
                    <div className="bg-white rounded-2xl p-6 border border-neutral-border">
                        <h3 className="font-bold text-lg text-neutral-text mb-4 flex items-center gap-2">
                            <ArrowRight className="text-primary" size={20} />
                            What to Learn Next
                        </h3>
                        <div className="space-y-3">
                            {sessionSummary.nextTopics.map((t, i) => (
                                <div key={i} className="p-3 bg-neutral-bg rounded-lg">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="font-bold text-neutral-text">{t.topic}</span>
                                        <span className={clsx(
                                            "text-xs font-bold uppercase px-2 py-0.5 rounded",
                                            t.priority === 'high' ? "bg-danger/10 text-danger" :
                                                t.priority === 'medium' ? "bg-amber-50 text-amber-600" :
                                                    "bg-neutral-bg text-neutral-textSecondary"
                                        )}>
                                            {t.priority}
                                        </span>
                                    </div>
                                    <p className="text-sm text-neutral-textSecondary">{t.reason}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Exam Readiness (JEE/NEET) */}
                {sessionSummary.examReadiness && (
                    <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl p-6 border border-amber-200">
                        <h3 className="font-bold text-lg text-neutral-text mb-4 flex items-center gap-2">
                            <GraduationCap className="text-amber-500" size={20} />
                            JEE/NEET Exam Readiness
                        </h3>
                        <div className="grid grid-cols-2 gap-4 mb-4">
                            <div className="text-center p-4 bg-white rounded-xl">
                                <p className="text-3xl font-black text-amber-500">{sessionSummary.examReadiness.estimatedScore}%</p>
                                <p className="text-sm text-neutral-textSecondary">Estimated Exam Score</p>
                            </div>
                            <div className="text-center p-4 bg-white rounded-xl">
                                <p className="text-3xl font-black text-success">{sessionSummary.examReadiness.topicMastery}%</p>
                                <p className="text-sm text-neutral-textSecondary">Topic Mastery</p>
                            </div>
                        </div>
                        <p className="text-neutral-text">
                            <strong>Practice Recommendation:</strong> {sessionSummary.examReadiness.practiceRecommendation}
                        </p>
                    </div>
                )}

                {/* New Session Button */}
                <div className="flex justify-center pt-4">
                    <button
                        onClick={resetSession}
                        className="btn-primary px-10 py-4 text-lg space-x-3"
                    >
                        <span>Learn Something New</span>
                        <ArrowRight size={20} />
                    </button>
                </div>
            </div>
        );
    };

    // Main Render
    return (
        <div className="min-h-screen bg-neutral-bg">
            <div className="max-w-6xl mx-auto px-4 py-8">
                {stage !== 'input' && renderStageIndicator()}

                {loading && renderLoading()}

                {!loading && (
                    <>
                        {stage === 'input' && renderInputStage()}
                        {stage === 'curriculum' && renderCurriculumStage()}
                        {stage === 'lesson' && renderLessonStage()}
                        {stage === 'quiz' && renderQuizStage()}
                        {stage === 'summary' && renderSummaryStage()}
                    </>
                )}
            </div>
        </div>
    );
};

export default AgenticLearning;
