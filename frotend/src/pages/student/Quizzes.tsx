import { useState, useEffect } from 'react';
import axios from 'axios';
import {
    Clock, Trophy, ArrowRight,
    HelpCircle, ChevronRight, X,
    RotateCcw, Home
} from 'lucide-react';
import { clsx } from 'clsx';

const StudentQuizzes = () => {
    const [quizzes, setQuizzes] = useState<any[]>([]);
    const [activeQuiz, setActiveQuiz] = useState<any>(null);
    const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
    const [answers, setAnswers] = useState<string[]>([]);
    const [timeLeft, setTimeLeft] = useState(0);
    const [result, setResult] = useState<any>(null);

    useEffect(() => {
        fetchQuizzes();
    }, []);

    useEffect(() => {
        let timer: any;
        if (activeQuiz && timeLeft > 0 && !result) {
            timer = setInterval(() => {
                setTimeLeft(prev => prev - 1);
            }, 1000);
        } else if (timeLeft === 0 && activeQuiz && !result) {
            handleSubmit();
        }
        return () => clearInterval(timer);
    }, [activeQuiz, timeLeft, result]);

    const fetchQuizzes = async () => {
        try {
            const res = await axios.get('http://localhost:3001/api/quizzes');
            setQuizzes(res.data);
        } catch (error) {
            console.error('Error fetching quizzes:', error);
        }
    };

    const startQuiz = (quiz: any) => {
        setActiveQuiz(quiz);
        setCurrentQuestionIdx(0);
        setAnswers(new Array(quiz.questions.length).fill(''));
        setTimeLeft(quiz.duration * 60);
        setResult(null);
    };

    const handleAnswer = (answer: string) => {
        const newAnswers = [...answers];
        newAnswers[currentQuestionIdx] = answer;
        setAnswers(newAnswers);
    };

    const handleSubmit = async () => {
        try {
            const formattedAnswers = activeQuiz.questions.map((q: any, idx: number) => ({
                questionId: q._id,
                answer: answers[idx]
            }));

            const res = await axios.post(`http://localhost:3001/api/quizzes/${activeQuiz._id}/submit`, {
                answers: formattedAnswers
            });
            setResult(res.data);
            fetchQuizzes();
        } catch (error) {
            console.error('Error submitting quiz:', error);
        }
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    if (activeQuiz && !result) {
        const currentQuestion = activeQuiz.questions[currentQuestionIdx];
        return (
            <div className="fixed inset-0 z-[100] bg-neutral-bg flex flex-col">
                {/* Quiz Header */}
                <div className="bg-white border-b border-neutral-border p-4 flex justify-between items-center px-6">
                    <div className="flex items-center space-x-4">
                        <div className="bg-primary/10 p-2 rounded-lg text-primary font-bold">
                            Q{currentQuestionIdx + 1}/{activeQuiz.questions.length}
                        </div>
                        <h2 className="font-bold text-neutral-text hidden md:block">{activeQuiz.title}</h2>
                    </div>
                    <div className={clsx(
                        "flex items-center space-x-2 px-4 py-2 rounded-xl font-mono font-bold text-lg",
                        timeLeft < 60 ? "bg-red-50 text-red-500 animate-pulse" : "bg-neutral-bg text-neutral-text"
                    )}>
                        <Clock size={20} />
                        <span>{formatTime(timeLeft)}</span>
                    </div>
                    <button
                        onClick={() => { if (confirm('Cancel quiz? Progress will be lost.')) setActiveQuiz(null); }}
                        className="p-2 hover:bg-neutral-bg rounded-lg text-neutral-textSecondary"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Info Bar */}
                <div className="h-1 bg-neutral-border w-full">
                    <div
                        className="h-full bg-primary transition-all duration-300"
                        style={{ width: `${((currentQuestionIdx + 1) / activeQuiz.questions.length) * 100}%` }}
                    />
                </div>

                {/* Question Area */}
                <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center">
                    <div className="w-full max-w-2xl space-y-8">
                        <div className="space-y-4">
                            <h3 className="text-2xl font-bold text-neutral-text leading-tight">
                                {currentQuestion.questionText}
                            </h3>
                            <div className="flex space-x-2">
                                <span className="px-2 py-1 bg-neutral-bg text-[10px] font-bold uppercase rounded-md text-neutral-textSecondary">
                                    {currentQuestion.points} Points
                                </span>
                                <span className="px-2 py-1 bg-neutral-bg text-[10px] font-bold uppercase rounded-md text-neutral-textSecondary">
                                    {currentQuestion.difficulty}
                                </span>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4">
                            {currentQuestion.options.map((opt: string, idx: number) => (
                                <button
                                    key={idx}
                                    onClick={() => handleAnswer(opt)}
                                    className={clsx(
                                        "p-5 rounded-2xl border-2 text-left transition-all flex items-center space-x-4 group",
                                        answers[currentQuestionIdx] === opt
                                            ? "border-primary bg-primary/5 ring-4 ring-primary/10"
                                            : "border-neutral-border bg-white hover:border-neutral-textSecondary"
                                    )}
                                >
                                    <div className={clsx(
                                        "w-10 h-10 rounded-xl flex items-center justify-center font-bold transition-colors",
                                        answers[currentQuestionIdx] === opt ? "bg-primary text-white" : "bg-neutral-bg text-neutral-textSecondary"
                                    )}>
                                        {String.fromCharCode(65 + idx)}
                                    </div>
                                    <span className="font-medium">{opt}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Footer Controls */}
                <div className="bg-white border-t border-neutral-border p-6 flex justify-between items-center">
                    <button
                        disabled={currentQuestionIdx === 0}
                        onClick={() => setCurrentQuestionIdx(prev => prev - 1)}
                        className="px-6 py-2.5 rounded-xl font-bold text-neutral-textSecondary hover:bg-neutral-bg disabled:opacity-30"
                    >
                        Previous
                    </button>
                    {currentQuestionIdx === activeQuiz.questions.length - 1 ? (
                        <button
                            onClick={handleSubmit}
                            className="btn-primary px-10 py-3 shadow-lg shadow-primary/20"
                        >
                            Submit Quiz
                        </button>
                    ) : (
                        <button
                            onClick={() => setCurrentQuestionIdx(prev => prev + 1)}
                            className="bg-neutral-text text-white px-8 py-3 rounded-2xl font-bold flex items-center space-x-2 hover:scale-105 transition-transform"
                        >
                            <span>Next Question</span>
                            <ChevronRight size={18} />
                        </button>
                    )}
                </div>
            </div>
        );
    }

    if (result) {
        return (
            <div className="flex flex-col items-center justify-center space-y-8 p-10 min-h-[60vh]">
                <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center text-green-600 animate-bounce">
                    <Trophy size={48} />
                </div>
                <div className="text-center space-y-2">
                    <h2 className="text-3xl font-extrabold text-neutral-text">Quiz Completed!</h2>
                    <p className="text-neutral-textSecondary">Awesome work. You've earned some valuable XP.</p>
                </div>

                <div className="grid grid-cols-2 gap-6 w-full max-w-sm">
                    <div className="bg-white border border-neutral-border p-6 rounded-2xl text-center">
                        <p className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest mb-1">Your Score</p>
                        <h4 className="text-3xl font-black text-neutral-text">{result.score}%</h4>
                    </div>
                    <div className="bg-white border border-neutral-border p-6 rounded-2xl text-center">
                        <p className="text-[10px] font-bold text-neutral-textSecondary uppercase tracking-widest mb-1">XP Gained</p>
                        <h4 className="text-3xl font-black text-primary">+{result.score * 2}</h4>
                    </div>
                </div>

                <div className="flex space-x-4">
                    <button onClick={() => { setResult(null); setActiveQuiz(null); }} className="btn-primary-outline flex items-center space-x-2">
                        <Home size={18} />
                        <span>Back to Home</span>
                    </button>
                    <button onClick={() => startQuiz(activeQuiz)} className="btn-primary flex items-center space-x-2">
                        <RotateCcw size={18} />
                        <span>Try Again</span>
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-neutral-border shadow-elevation-1 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">Quiz Center</h1>
                    <p className="text-neutral-textSecondary text-sm">Challenge yourself and climb the leaderboard.</p>
                </div>
                <div className="flex items-center space-x-3 bg-primary/5 px-4 py-2 rounded-xl text-primary font-bold border border-primary/10">
                    <Trophy size={20} />
                    <span>Total Quizzes: {quizzes.length}</span>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {quizzes.map(quiz => (
                    <div key={quiz._id} className="bg-white rounded-2xl border border-neutral-border shadow-elevation-1 overflow-hidden group hover:border-primary transition-all flex flex-col">
                        <div className="p-6">
                            <div className="flex justify-between items-start mb-4">
                                <span className={clsx(
                                    "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                                    quiz.type === 'practice' ? "bg-green-50 text-green-600" : "bg-purple-50 text-purple-600"
                                )}>
                                    {quiz.type}
                                </span>
                                <div className="text-[10px] font-bold text-neutral-textSecondary uppercase flex items-center space-x-1">
                                    <Clock size={12} />
                                    <span>{quiz.duration} mins</span>
                                </div>
                            </div>
                            <h3 className="font-bold text-xl mb-3 group-hover:text-primary transition-colors">{quiz.title}</h3>
                            <div className="flex items-center space-x-4 text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">
                                <div className="flex items-center space-x-1">
                                    <HelpCircle size={14} />
                                    <span>{quiz.questions.length} Questions</span>
                                </div>
                            </div>
                        </div>
                        <div className="p-4 bg-neutral-bg/50 border-t border-neutral-border mt-auto">
                            <button
                                onClick={() => startQuiz(quiz)}
                                className="w-full py-3 bg-white border border-neutral-border rounded-xl font-bold text-sm text-neutral-text hover:bg-primary hover:text-white hover:border-primary transition-all flex items-center justify-center group/btn"
                            >
                                <span>Start Quiz</span>
                                <ArrowRight size={18} className="ml-2 group-hover/btn:translate-x-1 transition-transform" />
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default StudentQuizzes;
