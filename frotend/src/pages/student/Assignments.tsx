import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
    FileText, Calendar, ChevronRight,
    CheckCircle, AlertCircle, Send, Plus, Award, Upload, X, Loader2
} from 'lucide-react';
import { clsx } from 'clsx';

const StudentAssignments = () => {
    const [assignments, setAssignments] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('pending');
    const [selectedAssignment, setSelectedAssignment] = useState<any>(null);
    const [submissionContent, setSubmissionContent] = useState('');
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [mySubmissions, setMySubmissions] = useState<{ [key: string]: any }>({});

    useEffect(() => {
        fetchAssignments();
    }, []);

    const fetchAssignments = async () => {
        try {
            const res = await axios.get('http://localhost:3001/api/assignments');
            setAssignments(res.data);

            // Also fetch my submissions to track what I've already submitted
            const subRes = await axios.get('http://localhost:3001/api/assignments/my-submissions');
            const subsMap: { [key: string]: any } = {};
            (subRes.data || []).forEach((sub: any) => {
                subsMap[sub.assignmentId] = sub;
            });
            setMySubmissions(subsMap);
        } catch (error) {
            console.error('Error fetching assignments:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;

        // Check if file is required but not provided
        if (selectedAssignment.requiresFileUpload && !selectedFile) {
            alert('This assignment requires a file upload.');
            return;
        }

        setIsSubmitting(true);

        try {
            const formData = new FormData();
            formData.append('content', submissionContent);
            if (selectedFile) {
                formData.append('file', selectedFile);
            }

            await axios.post(
                `http://localhost:3001/api/assignments/${selectedAssignment._id}/submit`,
                formData,
                { headers: { 'Content-Type': 'multipart/form-data' } }
            );

            fetchAssignments();
            setSelectedAssignment(null);
            setSubmissionContent('');
            setSelectedFile(null);
        } catch (error: any) {
            console.error('Error submitting assignment:', error);
            if (error.response?.data?.message) {
                alert(error.response.data.message);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const hasSubmitted = (assignmentId: string) => !!mySubmissions[assignmentId];

    const filteredAssignments = assignments.filter(item => {
        const submitted = hasSubmitted(item._id);
        if (filter === 'pending') return !submitted;
        if (filter === 'submitted') return submitted && mySubmissions[item._id].status === 'submitted';
        if (filter === 'graded') return submitted && mySubmissions[item._id].status === 'graded';
        return true;
    });

    return (
        <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-neutral-border shadow-elevation-1 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-neutral-text">My Assignments</h1>
                    <p className="text-neutral-textSecondary text-sm">Stay on top of your tasks and track your grades.</p>
                </div>
                <div className="flex bg-neutral-bg p-1 rounded-xl border border-neutral-border w-fit">
                    {['pending', 'submitted', 'graded'].map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setFilter(tab)}
                            className={clsx(
                                "px-4 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all",
                                filter === tab ? "bg-white text-primary shadow-sm" : "text-neutral-textSecondary hover:text-neutral-text"
                            )}
                        >
                            {tab}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredAssignments.map(item => {
                    const submitted = hasSubmitted(item._id);
                    return (
                        <div
                            key={item._id}
                            className={clsx(
                                "bg-white rounded-2xl border shadow-elevation-1 transition-all cursor-pointer group",
                                submitted ? "border-success/30 bg-success/5" : "border-neutral-border hover:border-primary"
                            )}
                            onClick={() => !submitted && setSelectedAssignment(item)}
                        >
                            <div className="p-5">
                                <div className="flex justify-between items-start mb-4">
                                    <div className="p-2 bg-primary/5 rounded-lg text-primary">
                                        <FileText size={20} />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {item.requiresFileUpload && (
                                            <span className="px-2 py-0.5 bg-amber-50 text-amber-600 text-[10px] font-bold rounded-full flex items-center gap-1">
                                                <Upload size={10} /> File Required
                                            </span>
                                        )}
                                        <div className="flex items-center space-x-1 text-neutral-textSecondary text-[10px] font-bold uppercase">
                                            <Calendar size={12} />
                                            <span>Due {new Date(item.dueDate).toLocaleDateString()}</span>
                                        </div>
                                    </div>
                                </div>
                                <h3 className="font-bold text-neutral-text mb-2 group-hover:text-primary transition-colors">{item.title}</h3>
                                <p className="text-sm text-neutral-textSecondary line-clamp-2 mb-4">{item.description}</p>

                                <div className="flex items-center justify-between pt-4 border-t border-neutral-border">
                                    <div className="flex items-center space-x-1 text-amber-500">
                                        <Award size={14} />
                                        <span className="text-xs font-bold">{item.maxMarks} XP</span>
                                    </div>
                                    {submitted ? (
                                        <div className="flex items-center gap-2 text-success">
                                            <CheckCircle size={16} />
                                            <span className="text-xs font-bold">Submitted</span>
                                        </div>
                                    ) : (
                                        <button className="text-primary font-bold text-xs flex items-center group-hover:translate-x-1 transition-transform">
                                            View <ChevronRight size={14} className="ml-1" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}

                {filteredAssignments.length === 0 && !loading && (
                    <div className="md:col-span-3 py-20 text-center">
                        <div className="w-20 h-20 bg-neutral-bg rounded-full flex items-center justify-center mx-auto mb-4">
                            <CheckCircle size={32} className="text-neutral-textSecondary opacity-30" />
                        </div>
                        <h3 className="text-lg font-bold text-neutral-text">All caught up!</h3>
                        <p className="text-neutral-textSecondary">You don't have any assignments in this category.</p>
                    </div>
                )}
            </div>

            {/* Submission Modal */}
            {selectedAssignment && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-neutral-text/40 backdrop-blur-sm" onClick={() => setSelectedAssignment(null)} />
                    <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl relative z-10 overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="bg-primary p-6 text-white flex justify-between items-center">
                            <div className="flex items-center space-x-4">
                                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                                    <FileText size={24} />
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold">{selectedAssignment.title}</h3>
                                    <p className="text-white/70 text-xs">Max Marks: {selectedAssignment.maxMarks} • Due: {new Date(selectedAssignment.dueDate).toLocaleDateString()}</p>
                                </div>
                            </div>
                            <button onClick={() => setSelectedAssignment(null)} className="p-1 hover:bg-white/10 rounded-lg transition-colors">
                                <Plus className="rotate-45" size={24} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-8 space-y-6">
                            <div className="space-y-4">
                                <h4 className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Description & Instructions</h4>
                                <div className="bg-neutral-bg p-5 rounded-2xl border border-neutral-border text-sm text-neutral-text leading-relaxed whitespace-pre-wrap">
                                    {selectedAssignment.description}
                                </div>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-6">
                                {/* File Upload Section */}
                                {selectedAssignment.requiresFileUpload && (
                                    <div className="space-y-2">
                                        <h4 className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest flex items-center gap-2">
                                            <Upload size={14} />
                                            Upload Your Work <span className="text-danger">*</span>
                                        </h4>
                                        <div className="relative">
                                            <input
                                                type="file"
                                                onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                                                className="hidden"
                                                id="submission-file"
                                                required={selectedAssignment.requiresFileUpload}
                                            />
                                            <label
                                                htmlFor="submission-file"
                                                className={clsx(
                                                    "flex flex-col items-center justify-center w-full p-6 border-2 border-dashed rounded-2xl transition-all cursor-pointer",
                                                    selectedFile ? "border-success bg-success/5" : "border-neutral-border hover:border-primary hover:bg-primary/5"
                                                )}
                                            >
                                                {selectedFile ? (
                                                    <div className="flex items-center gap-3">
                                                        <FileText size={24} className="text-success" />
                                                        <div>
                                                            <p className="font-bold text-neutral-text">{selectedFile.name}</p>
                                                            <p className="text-xs text-neutral-textSecondary">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSelectedFile(null); }}
                                                            className="p-1 hover:bg-danger/10 rounded text-neutral-textSecondary hover:text-danger"
                                                        >
                                                            <X size={16} />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <Upload size={32} className="text-neutral-textSecondary mb-2" />
                                                        <span className="text-sm font-medium text-neutral-text">Click to select file</span>
                                                        <span className="text-xs text-neutral-textSecondary mt-1">PDF, DOC, ZIP accepted</span>
                                                    </>
                                                )}
                                            </label>
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <h4 className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">
                                        {selectedAssignment.requiresFileUpload ? 'Additional Notes (Optional)' : 'Submit Your Work'}
                                    </h4>
                                    <textarea
                                        required={!selectedAssignment.requiresFileUpload}
                                        className="w-full bg-white border-2 border-neutral-border p-5 rounded-2xl outline-none focus:border-primary transition-all h-40 text-sm"
                                        placeholder={selectedAssignment.requiresFileUpload ? "Add any notes for your teacher..." : "Type your submission here, or paste links to your projects..."}
                                        value={submissionContent}
                                        onChange={e => setSubmissionContent(e.target.value)}
                                    />
                                </div>

                                <div className="flex items-center justify-between p-4 bg-primary/5 rounded-2xl border border-primary/10">
                                    <div className="flex items-center space-x-2 text-primary">
                                        <AlertCircle size={16} />
                                        <span className="text-xs font-medium">
                                            {hasSubmitted(selectedAssignment._id) ? "You have already turned in this assignment." : "You can only submit once."}
                                        </span>
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={isSubmitting || (selectedAssignment.requiresFileUpload && !selectedFile) || hasSubmitted(selectedAssignment._id)}
                                        className={clsx(
                                            "btn-primary py-3 px-8 shadow-lg shadow-primary/20 flex items-center space-x-2",
                                            (isSubmitting || (selectedAssignment.requiresFileUpload && !selectedFile) || hasSubmitted(selectedAssignment._id)) && "opacity-50 cursor-not-allowed"
                                        )}
                                    >
                                        {isSubmitting ? (
                                            <>
                                                <Loader2 size={18} className="animate-spin" />
                                                <span>Submitting...</span>
                                            </>
                                        ) : hasSubmitted(selectedAssignment._id) ? (
                                            <>
                                                <CheckCircle size={18} />
                                                <span>Turned In</span>
                                            </>
                                        ) : (
                                            <>
                                                <Send size={18} />
                                                <span>Turn In</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentAssignments;
