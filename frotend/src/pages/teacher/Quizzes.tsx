import { useState, useEffect } from 'react';
import axios from 'axios';
import {
    Plus, CheckSquare, Clock, ChevronRight,
    Trash2, X, HelpCircle, List,
    Save, AlertCircle
} from 'lucide-react';
import { clsx } from 'clsx';

const Quizzes = () => {
    const [quizzes, setQuizzes] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [currentStep, setCurrentStep] = useState(1);

    const [quizData, setQuizData] = useState({
        classId: '',
        title: '',
        description: '',
        duration: 30,
        passingScore: 40,
        type: 'practice',
        dueDate: '',
        questions: [] as any[]
    });

    const [currentQuestion, setCurrentQuestion] = useState({
        questionText: '',
        questionType: 'mcq',
        options: ['', '', '', ''],
        correctAnswer: '',
        explanation: '',
        difficulty: 'medium',
        points: 5
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [quizzesRes, classesRes] = await Promise.all([
                axios.get('http://localhost:3001/api/quizzes'),
                axios.get('http://localhost:3001/api/classes')
            ]);
            setQuizzes(quizzesRes.data);
            setClasses(classesRes.data);
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this quiz?')) return;
        try {
            await axios.delete(`http://localhost:3001/api/quizzes/${id}`);
            setQuizzes(quizzes.filter(q => q._id !== id));
        } catch (error) {
            console.error('Error deleting quiz:', error);
        }
    };

    const addQuestion = () => {
        if (!currentQuestion.questionText || !currentQuestion.correctAnswer) return;
        setQuizData({
            ...quizData,
            questions: [...quizData.questions, currentQuestion]
        });
        setCurrentQuestion({
            questionText: '',
            questionType: 'mcq',
            options: ['', '', '', ''],
            correctAnswer: '',
            explanation: '',
            difficulty: 'medium',
            points: 5
        });
    };

    const handleCreate = async () => {
        try {
            const res = await axios.post('http://localhost:3001/api/quizzes', quizData);
            setQuizzes([res.data, ...quizzes]);
            setShowCreateModal(false);
            setQuizData({
                classId: '', title: '', description: '', duration: 30,
                passingScore: 40, type: 'practice', dueDate: '', questions: []
            });
            setCurrentStep(1);
        } catch (error) {
            console.error('Error creating quiz:', error);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-6 rounded-xl border border-neutral-border shadow-sm">
                <div>
                    <h1 className="text-2xl font-bold text-neutral-text">Quizzes & Tests</h1>
                    <p className="text-neutral-textSecondary text-sm">Create interactive assessments and track student performance.</p>
                </div>
                <button
                    onClick={() => setShowCreateModal(true)}
                    className="btn-primary flex items-center space-x-2 px-6 py-2.5"
                >
                    <Plus size={20} />
                    <span>Create Quiz</span>
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {quizzes.map(quiz => (
                    <div key={quiz._id} className="bg-white rounded-xl border border-neutral-border p-5 hover:border-primary transition-all shadow-sm group">
                        <div className="flex justify-between items-start mb-4">
                            <span className={clsx(
                                "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                                quiz.type === 'practice' ? "bg-green-50 text-green-600" :
                                    quiz.type === 'mock' ? "bg-purple-50 text-purple-600" :
                                        "bg-red-50 text-red-600"
                            )}>
                                {quiz.type}
                            </span>
                            <div className="flex items-center space-x-1 text-neutral-textSecondary text-[10px] font-bold uppercase">
                                <Clock size={12} />
                                <span>{quiz.duration} mins</span>
                            </div>
                        </div>
                        <h3 className="font-bold text-neutral-text mb-2 group-hover:text-primary transition-colors">{quiz.title}</h3>
                        <div className="flex items-center space-x-4 mb-4">
                            <div className="flex flex-col">
                                <span className="text-[10px] font-bold text-neutral-textSecondary uppercase">Questions</span>
                                <span className="text-sm font-bold text-neutral-text">{quiz.questions.length}</span>
                            </div>
                            <div className="flex flex-col">
                                <span className="text-[10px] font-bold text-neutral-textSecondary uppercase">Class</span>
                                <span className="text-sm font-bold text-neutral-text overflow-hidden text-ellipsis max-w-[120px]">
                                    {typeof quiz.classId === 'object'
                                        ? quiz.classId.className
                                        : (classes.find(c => c._id === quiz.classId)?.className || 'All')}
                                </span>
                            </div>
                        </div>
                        <div className="pt-4 border-t border-neutral-border flex justify-between items-center">
                            <div className="flex items-center space-x-1 text-primary">
                                <span className="text-xs font-bold uppercase tracking-wider">{quiz.questions?.length || 0} Qs</span>
                            </div>
                            <div className="flex space-x-1">
                                <button
                                    onClick={() => handleDelete(quiz._id)}
                                    className="p-1.5 text-neutral-textSecondary hover:text-danger hover:bg-danger/5 rounded-lg transition-all"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        </div>
                    </div>
                ))}

                {quizzes.length === 0 && !loading && (
                    <div className="md:col-span-3 py-20 text-center bg-white rounded-xl border border-dashed border-neutral-border">
                        <CheckSquare className="mx-auto text-neutral-border mb-4" size={48} />
                        <h3 className="text-lg font-bold text-neutral-text">No quizzes yet</h3>
                        <p className="text-neutral-textSecondary mb-6">Create a quiz to test student knowledge and track progress.</p>
                        <button onClick={() => setShowCreateModal(true)} className="btn-primary-outline mx-auto">
                            Start Building
                        </button>
                    </div>
                )}
            </div>

            {/* Create Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-neutral-text/40 backdrop-blur-sm" onClick={() => setShowCreateModal(false)} />
                    <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl relative z-10 overflow-hidden flex flex-col h-[85vh]">
                        <div className="bg-primary p-6 text-white flex justify-between items-center">
                            <div>
                                <h3 className="text-xl font-bold">Quiz Builder</h3>
                                <p className="text-white/80 text-xs">Step {currentStep} of 2: {currentStep === 1 ? 'General Info' : 'Add Questions'}</p>
                            </div>
                            <button onClick={() => setShowCreateModal(false)} className="hover:rotate-90 transition-all p-1">
                                <X size={24} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto">
                            <div className="flex border-b border-neutral-border sticky top-0 bg-white z-20">
                                <button
                                    onClick={() => setCurrentStep(1)}
                                    className={clsx(
                                        "flex-1 py-4 text-xs font-bold uppercase tracking-widest border-b-2 transition-all",
                                        currentStep === 1 ? "border-primary text-primary bg-primary/5" : "border-transparent text-neutral-textSecondary hover:text-neutral-text"
                                    )}
                                >
                                    1. Basic Info
                                </button>
                                <button
                                    onClick={() => quizData.title && quizData.classId && setCurrentStep(2)}
                                    className={clsx(
                                        "flex-1 py-4 text-xs font-bold uppercase tracking-widest border-b-2 transition-all",
                                        currentStep === 2 ? "border-primary text-primary bg-primary/5" : "border-transparent text-neutral-textSecondary hover:text-neutral-text",
                                        (!quizData.title || !quizData.classId) && "opacity-50 cursor-not-allowed"
                                    )}
                                >
                                    2. Questions Builder
                                </button>
                            </div>

                            <div className="p-6">
                                {currentStep === 1 ? (
                                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
                                        <div className="bg-neutral-bg/50 p-6 rounded-2xl border border-neutral-border space-y-5">
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Target Class / Student Group</label>
                                                <select
                                                    required
                                                    className="w-full bg-white border border-neutral-border p-3.5 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 transition-all font-medium"
                                                    value={quizData.classId}
                                                    onChange={e => setQuizData({ ...quizData, classId: e.target.value })}
                                                >
                                                    <option value="">Choose Class</option>
                                                    {classes.map(c => (
                                                        <option key={c._id} value={c._id}>{c.className}</option>
                                                    ))}
                                                </select>
                                                {!quizData.classId && <p className="text-[10px] text-danger font-medium flex items-center mt-1"><AlertCircle size={10} className="mr-1" /> Required for publishing</p>}
                                            </div>

                                            <div className="space-y-1.5">
                                                <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Quiz Title</label>
                                                <input
                                                    required
                                                    className="w-full bg-white border border-neutral-border p-3.5 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                                                    placeholder="e.g. Chapter 1: Differential Equations"
                                                    value={quizData.title}
                                                    onChange={e => setQuizData({ ...quizData, title: e.target.value })}
                                                />
                                            </div>

                                            <div className="space-y-1.5">
                                                <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Brief Instructions (Optional)</label>
                                                <textarea
                                                    className="w-full bg-white border border-neutral-border p-3.5 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 transition-all resize-none h-24"
                                                    placeholder="Tell students what to expect..."
                                                    value={quizData.description}
                                                    onChange={e => setQuizData({ ...quizData, description: e.target.value })}
                                                />
                                            </div>

                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest flex items-center"><Clock size={12} className="mr-1" /> Duration (mins)</label>
                                                    <input
                                                        type="number"
                                                        className="w-full bg-white border border-neutral-border p-3.5 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                                                        value={quizData.duration}
                                                        onChange={e => setQuizData({ ...quizData, duration: parseInt(e.target.value) })}
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Passing Score (%)</label>
                                                    <input
                                                        type="number"
                                                        className="w-full bg-white border border-neutral-border p-3.5 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                                                        value={quizData.passingScore}
                                                        onChange={e => setQuizData({ ...quizData, passingScore: parseInt(e.target.value) })}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 pb-20">
                                        <div className="bg-white p-6 rounded-2xl border-2 border-primary/20 shadow-lg shadow-primary/5 space-y-6">
                                            <div className="flex justify-between items-center">
                                                <h4 className="font-bold text-neutral-text flex items-center"><HelpCircle size={18} className="mr-2 text-primary" /> New Question</h4>
                                                <div className="flex bg-neutral-bg p-1 rounded-lg">
                                                    {['mcq', 'tf'].map(type => (
                                                        <button
                                                            key={type}
                                                            type="button"
                                                            onClick={() => setCurrentQuestion({ ...currentQuestion, questionType: type, options: type === 'tf' ? ['True', 'False'] : ['', '', '', ''] })}
                                                            className={clsx(
                                                                "px-3 py-1 text-[10px] font-bold uppercase rounded-md transition-all",
                                                                currentQuestion.questionType === type ? "bg-white text-primary shadow-sm" : "text-neutral-textSecondary"
                                                            )}
                                                        >
                                                            {type}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="space-y-1.5">
                                                <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest text-[10px]">What is the question?</label>
                                                <textarea
                                                    className="w-full bg-neutral-bg border border-neutral-border p-4 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 transition-all resize-none"
                                                    placeholder="Type your question here..."
                                                    rows={3}
                                                    value={currentQuestion.questionText}
                                                    onChange={e => setCurrentQuestion({ ...currentQuestion, questionText: e.target.value })}
                                                />
                                            </div>

                                            <div className="space-y-3">
                                                <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest text-[10px]">Options & Correct Choice</label>
                                                <div className="grid grid-cols-1 gap-3">
                                                    {currentQuestion.options.map((opt, idx) => (
                                                        <div key={idx} className="flex items-center space-x-3">
                                                            <button
                                                                type="button"
                                                                onClick={() => setCurrentQuestion({ ...currentQuestion, correctAnswer: opt })}
                                                                className={clsx(
                                                                    "w-10 h-10 flex items-center justify-center rounded-xl border-2 transition-all font-bold text-sm",
                                                                    currentQuestion.correctAnswer === opt && opt !== ""
                                                                        ? "bg-primary border-primary text-white shadow-md"
                                                                        : "bg-white border-neutral-border text-neutral-textSecondary hover:border-primary/50"
                                                                )}
                                                            >
                                                                {String.fromCharCode(65 + idx)}
                                                            </button>
                                                            <input
                                                                className="flex-1 bg-neutral-bg border border-neutral-border p-3 rounded-xl text-sm outline-none focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all"
                                                                placeholder={`Option ${idx + 1}`}
                                                                value={opt}
                                                                onChange={e => {
                                                                    const newOpts = [...currentQuestion.options];
                                                                    newOpts[idx] = e.target.value;
                                                                    setCurrentQuestion({ ...currentQuestion, options: newOpts });
                                                                }}
                                                            />
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={addQuestion}
                                                disabled={!currentQuestion.questionText || !currentQuestion.correctAnswer}
                                                className="w-full btn-primary py-4 rounded-xl flex items-center justify-center space-x-2 shadow-lg shadow-primary/20 disabled:opacity-50 disabled:shadow-none"
                                            >
                                                <Plus size={20} />
                                                <span>Add Question to List</span>
                                            </button>
                                        </div>

                                        <div className="space-y-4">
                                            <div className="flex justify-between items-center px-1">
                                                <h4 className="text-sm font-bold text-neutral-text uppercase tracking-widest">Question Bank ({quizData.questions.length})</h4>
                                                {quizData.questions.length > 0 && <span className="text-[10px] font-bold text-primary uppercase">Ready to publish</span>}
                                            </div>
                                            <div className="space-y-3">
                                                {quizData.questions.length === 0 ? (
                                                    <div className="p-8 text-center border-2 border-dashed border-neutral-border rounded-2xl opacity-40">
                                                        <List size={24} className="mx-auto mb-2 text-neutral-textSecondary" />
                                                        <p className="text-xs font-bold uppercase tracking-wider">No questions added yet</p>
                                                    </div>
                                                ) : (
                                                    quizData.questions.map((q, idx) => (
                                                        <div key={idx} className="p-4 bg-white border border-neutral-border rounded-2xl flex justify-between items-center group hover:border-primary transition-all">
                                                            <div className="flex items-center space-x-4">
                                                                <div className="w-8 h-8 rounded-full bg-neutral-bg flex items-center justify-center shrink-0 border border-neutral-border">
                                                                    <span className="text-xs font-bold text-neutral-textSecondary">{idx + 1}</span>
                                                                </div>
                                                                <div className="overflow-hidden">
                                                                    <p className="text-sm font-bold text-neutral-text line-clamp-1">{q.questionText}</p>
                                                                    <p className="text-[10px] font-bold text-green-600 uppercase">Ans: {q.correctAnswer}</p>
                                                                </div>
                                                            </div>
                                                            <button
                                                                onClick={() => {
                                                                    const newQs = [...quizData.questions];
                                                                    newQs.splice(idx, 1);
                                                                    setQuizData({ ...quizData, questions: newQs });
                                                                }}
                                                                className="text-neutral-textSecondary hover:text-danger p-2 hover:bg-danger/5 rounded-lg transition-all"
                                                            >
                                                                <Trash2 size={18} />
                                                            </button>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="p-6 border-t border-neutral-border flex justify-between items-center bg-white shadow-[0_-4px_20px_-5px_rgba(0,0,0,0.05)] shrink-0">
                            {currentStep === 2 ? (
                                <button onClick={() => setCurrentStep(1)} className="text-xs font-bold text-neutral-textSecondary hover:text-neutral-text transition-all uppercase tracking-widest flex items-center px-4 py-2 hover:bg-neutral-bg rounded-lg">
                                    ← Back to basics
                                </button>
                            ) : (
                                <div />
                            )}
                            <div className="flex space-x-3">
                                {currentStep === 1 ? (
                                    <button
                                        onClick={() => setCurrentStep(2)}
                                        disabled={!quizData.classId || !quizData.title}
                                        className="btn-primary px-8 py-3 rounded-xl shadow-lg shadow-primary/20 flex items-center space-x-2"
                                    >
                                        <span>Build Questions</span>
                                        <ChevronRight size={18} />
                                    </button>
                                ) : (
                                    <button
                                        onClick={handleCreate}
                                        disabled={quizData.questions.length === 0}
                                        className="btn-primary px-10 py-3 rounded-xl shadow-lg shadow-primary/30 flex items-center space-x-2"
                                    >
                                        <Save size={18} />
                                        <span>Publish Quiz Now</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Quizzes;
