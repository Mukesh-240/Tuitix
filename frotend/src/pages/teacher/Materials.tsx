import { useState, useEffect } from 'react';
import axios from 'axios';
import {
    Plus, Library, FileText, Link as LinkIcon,
    ExternalLink, Download,
    Bookmark, PlayCircle, BookOpen, Trash2,
    Upload, X, CheckCircle, Loader2
} from 'lucide-react';
import { clsx } from 'clsx';

interface UploadProgress {
    fileName: string;
    progress: number;
    status: 'pending' | 'uploading' | 'done' | 'error';
}

const Materials = () => {
    const [materials, setMaterials] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreateModal, setShowCreateModal] = useState(false);

    const [formData, setFormData] = useState({
        classId: '',
        title: '',
        description: '',
        type: 'pdf',
        url: '',
        subject: '',
        topic: '',
        isPinned: false
    });
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const [uploadProgress, setUploadProgress] = useState<UploadProgress[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [selectedSubject, setSelectedSubject] = useState('All');

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [materialsRes, classesRes] = await Promise.all([
                axios.get('http://localhost:3001/api/materials'),
                axios.get('http://localhost:3001/api/classes')
            ]);
            setMaterials(materialsRes.data);
            setClasses(classesRes.data);
        } catch (error) {
            console.error('Error fetching materials:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleFilesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        setSelectedFiles(prev => [...prev, ...files]);
    };

    const removeFile = (index: number) => {
        setSelectedFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();

        // For link/video/text types (single URL)
        if (formData.type !== 'pdf' || selectedFiles.length === 0) {
            const data = new FormData();
            Object.entries(formData).forEach(([key, value]) => {
                data.append(key, value as any);
            });

            try {
                const res = await axios.post('http://localhost:3001/api/materials', data, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                setMaterials([res.data, ...materials]);
                setShowCreateModal(false);
                resetForm();
            } catch (error) {
                console.error('Error creating material:', error);
            }
            return;
        }

        // Multi-file PDF upload
        setIsUploading(true);
        setUploadProgress(selectedFiles.map(f => ({ fileName: f.name, progress: 0, status: 'pending' })));

        const newMaterials: any[] = [];

        for (let i = 0; i < selectedFiles.length; i++) {
            const file = selectedFiles[i];
            setUploadProgress(prev => prev.map((p, idx) => idx === i ? { ...p, status: 'uploading' } : p));

            const data = new FormData();
            data.append('classId', formData.classId);
            data.append('title', selectedFiles.length > 1 ? file.name.replace(/\.[^/.]+$/, '') : formData.title);
            data.append('description', formData.description);
            data.append('type', 'pdf');
            data.append('subject', formData.subject);
            data.append('topic', formData.topic);
            data.append('isPinned', String(formData.isPinned));
            data.append('file', file);

            try {
                const res = await axios.post('http://localhost:3001/api/materials', data, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                    onUploadProgress: (progressEvent) => {
                        const percent = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
                        setUploadProgress(prev => prev.map((p, idx) => idx === i ? { ...p, progress: percent } : p));
                    }
                });
                newMaterials.push(res.data);
                setUploadProgress(prev => prev.map((p, idx) => idx === i ? { ...p, status: 'done', progress: 100 } : p));
            } catch (error) {
                console.error(`Error uploading ${file.name}:`, error);
                setUploadProgress(prev => prev.map((p, idx) => idx === i ? { ...p, status: 'error' } : p));
            }
        }

        setMaterials([...newMaterials, ...materials]);
        setIsUploading(false);

        // Auto-close after a brief delay
        setTimeout(() => {
            setShowCreateModal(false);
            resetForm();
        }, 1500);
    };

    const resetForm = () => {
        setFormData({
            classId: '', title: '', description: '', type: 'pdf', url: '',
            subject: '', topic: '', isPinned: false
        });
        setSelectedFiles([]);
        setUploadProgress([]);
    };

    const uniqueSubjects = ['All', ...new Set(materials.map(m => m.subject || 'General'))];
    const filteredMaterials = (selectedSubject === 'All')
        ? materials
        : materials.filter(m => (m.subject || 'General') === selectedSubject);

    const getTypeIcon = (type: string) => {
        switch (type) {
            case 'pdf': return <FileText size={20} className="text-red-500" />;
            case 'video': return <PlayCircle size={20} className="text-blue-500" />;
            case 'link': return <LinkIcon size={20} className="text-green-500" />;
            case 'text': return <BookOpen size={20} className="text-amber-500" />;
            default: return <FileText size={20} />;
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-6 rounded-xl border border-neutral-border shadow-sm">
                <div>
                    <h1 className="text-2xl font-bold text-neutral-text">Study Materials</h1>
                    <p className="text-neutral-textSecondary text-sm">Upload notes, videos, and links for your students.</p>
                </div>
                <button
                    onClick={() => setShowCreateModal(true)}
                    className="btn-primary flex items-center space-x-2 px-6 py-2.5"
                >
                    <Plus size={20} />
                    <span>Add Material</span>
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="md:col-span-1 space-y-6">
                    <div className="bg-white p-5 rounded-xl border border-neutral-border shadow-sm">
                        <h3 className="font-bold text-neutral-text mb-4 text-sm uppercase tracking-wider">Filters</h3>
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-[10px] font-bold text-neutral-textSecondary uppercase p-1">By Subject</label>
                                <select
                                    className="w-full bg-neutral-bg border border-neutral-border p-2 rounded-lg text-sm outline-none"
                                    value={selectedSubject}
                                    onChange={(e) => setSelectedSubject(e.target.value)}
                                >
                                    {uniqueSubjects.map(sub => (
                                        <option key={sub} value={sub}>{sub}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="md:col-span-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {filteredMaterials.map(item => (
                            <div key={item._id} className="bg-white p-4 rounded-xl border border-neutral-border hover:border-primary transition-all shadow-sm group">
                                <div className="flex justify-between items-start mb-3">
                                    <div className="p-2 bg-neutral-bg rounded-lg">
                                        {getTypeIcon(item.type)}
                                    </div>
                                    {item.isPinned && <Bookmark size={16} className="text-primary fill-primary" />}
                                </div>
                                <h4 className="font-bold text-neutral-text mb-1 group-hover:text-primary transition-colors">{item.title}</h4>
                                <div className="flex flex-wrap gap-2 mb-4">
                                    <span className="text-[10px] bg-neutral-bg text-neutral-textSecondary px-2 py-0.5 rounded-full border border-neutral-border uppercase font-bold">
                                        {item.subject || 'General'}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between pt-3 border-t border-neutral-border">
                                    <div className="flex items-center space-x-2 text-neutral-textSecondary">
                                        <FileText size={14} />
                                        <span className="text-xs uppercase font-bold tracking-tight">{item.type}</span>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        <a
                                            href={item.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-1.5 text-neutral-textSecondary hover:text-primary hover:bg-primary/5 rounded-lg transition-all"
                                        >
                                            <ExternalLink size={16} />
                                        </a>
                                        <button className="p-1.5 text-neutral-textSecondary hover:text-danger hover:bg-danger/5 rounded-lg transition-all">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {filteredMaterials.length === 0 && !loading && (
                        <div className="py-20 text-center bg-white rounded-xl border border-dashed border-neutral-border">
                            <Library className="mx-auto text-neutral-border mb-4" size={48} />
                            <h3 className="text-lg font-bold text-neutral-text">Library is empty</h3>
                            <p className="text-neutral-textSecondary mb-6">Start by adding your first study resource.</p>
                            <button onClick={() => setShowCreateModal(true)} className="btn-primary-outline mx-auto">
                                Add Content
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Create Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-neutral-text/40 backdrop-blur-sm" onClick={() => setShowCreateModal(false)} />
                    <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl relative z-10 overflow-hidden flex flex-col h-[90vh]">
                        <div className="bg-primary p-6 text-white flex justify-between items-center shrink-0">
                            <div>
                                <h3 className="text-xl font-bold">Add Study Material</h3>
                                <p className="text-white/80 text-xs">Share resources with your classes.</p>
                            </div>
                            <button onClick={() => setShowCreateModal(false)} className="hover:rotate-90 transition-all p-1">
                                <Plus className="rotate-45" size={24} />
                            </button>
                        </div>
                        <form onSubmit={handleCreate} className="p-6 space-y-4 overflow-y-auto flex-1">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Target Class</label>
                                <select
                                    required
                                    className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-xl outline-none"
                                    value={formData.classId}
                                    onChange={e => setFormData({ ...formData, classId: e.target.value })}
                                >
                                    <option value="">Choose Class</option>
                                    {classes.map(c => (
                                        <option key={c._id} value={c._id}>{c.className}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Material Type</label>
                                <div className="grid grid-cols-2 gap-2">
                                    {['pdf', 'video', 'link', 'text'].map(t => (
                                        <button
                                            key={t}
                                            type="button"
                                            onClick={() => setFormData({ ...formData, type: t })}
                                            className={clsx(
                                                "p-3 rounded-xl border text-sm font-medium flex items-center justify-center space-x-2 transition-all",
                                                formData.type === t
                                                    ? "bg-primary text-white border-primary shadow-md"
                                                    : "bg-neutral-bg text-neutral-textSecondary border-neutral-border hover:border-primary/50"
                                            )}
                                        >
                                            {t === 'pdf' && <FileText size={16} />}
                                            {t === 'video' && <PlayCircle size={16} />}
                                            {t === 'link' && <LinkIcon size={16} />}
                                            {t === 'text' && <BookOpen size={16} />}
                                            <span className="capitalize">{t}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Material Title</label>
                                <input
                                    required
                                    className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-xl outline-none"
                                    placeholder="e.g. Introduction to Calculus"
                                    value={formData.title}
                                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                                />
                            </div>

                            {formData.type === 'pdf' ? (
                                <div className="space-y-3">
                                    <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">
                                        Upload Files (PDF, PPT, DOC, etc.)
                                    </label>
                                    <div className="relative group">
                                        <input
                                            type="file"
                                            accept=".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.txt"
                                            multiple
                                            onChange={handleFilesSelect}
                                            className="hidden"
                                            id="file-upload"
                                            disabled={isUploading}
                                        />
                                        <label
                                            htmlFor="file-upload"
                                            className={clsx(
                                                "flex flex-col items-center justify-center w-full p-6 border-2 border-dashed rounded-2xl transition-all cursor-pointer",
                                                isUploading
                                                    ? "border-neutral-border bg-neutral-bg opacity-50 cursor-not-allowed"
                                                    : "border-neutral-border hover:border-primary hover:bg-primary/5 group"
                                            )}
                                        >
                                            <Upload size={32} className="text-neutral-textSecondary group-hover:text-primary mb-2" />
                                            <span className="text-sm font-medium text-neutral-text">
                                                Click to select files or drag and drop
                                            </span>
                                            <span className="text-xs text-neutral-textSecondary mt-1">
                                                Select multiple files at once • Max 10MB each
                                            </span>
                                        </label>
                                    </div>

                                    {/* Selected Files List */}
                                    {selectedFiles.length > 0 && !isUploading && (
                                        <div className="space-y-2 max-h-40 overflow-y-auto">
                                            <p className="text-xs font-bold text-neutral-textSecondary uppercase">
                                                {selectedFiles.length} file(s) selected
                                            </p>
                                            {selectedFiles.map((file, idx) => (
                                                <div key={idx} className="flex items-center justify-between p-2 bg-neutral-bg rounded-lg border border-neutral-border">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <FileText size={16} className="text-red-500 shrink-0" />
                                                        <span className="text-sm text-neutral-text truncate">{file.name}</span>
                                                        <span className="text-xs text-neutral-textSecondary">({(file.size / 1024 / 1024).toFixed(1)} MB)</span>
                                                    </div>
                                                    <button type="button" onClick={() => removeFile(idx)} className="p-1 hover:bg-danger/10 rounded text-neutral-textSecondary hover:text-danger">
                                                        <X size={14} />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Upload Progress */}
                                    {isUploading && uploadProgress.length > 0 && (
                                        <div className="space-y-2">
                                            <p className="text-xs font-bold text-primary uppercase">Uploading...</p>
                                            {uploadProgress.map((p, idx) => (
                                                <div key={idx} className="p-2 bg-neutral-bg rounded-lg border border-neutral-border">
                                                    <div className="flex items-center justify-between mb-1">
                                                        <span className="text-xs text-neutral-text truncate max-w-[200px]">{p.fileName}</span>
                                                        <span className="text-xs font-bold">
                                                            {p.status === 'done' && <CheckCircle size={14} className="text-success" />}
                                                            {p.status === 'uploading' && <Loader2 size={14} className="text-primary animate-spin" />}
                                                            {p.status === 'error' && <X size={14} className="text-danger" />}
                                                            {p.status === 'pending' && `${p.progress}%`}
                                                        </span>
                                                    </div>
                                                    <div className="h-1.5 bg-neutral-border rounded-full overflow-hidden">
                                                        <div
                                                            className={clsx(
                                                                "h-full transition-all duration-300",
                                                                p.status === 'done' ? 'bg-success' : p.status === 'error' ? 'bg-danger' : 'bg-primary'
                                                            )}
                                                            style={{ width: `${p.progress}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">External Link / URL</label>
                                    <input
                                        required
                                        className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-xl outline-none"
                                        placeholder="https://..."
                                        value={formData.url}
                                        onChange={e => setFormData({ ...formData, url: e.target.value })}
                                    />
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Subject</label>
                                <input
                                    className="w-full bg-neutral-bg border border-neutral-border p-3 rounded-xl outline-none"
                                    placeholder="e.g. Mathematics"
                                    value={formData.subject}
                                    onChange={e => setFormData({ ...formData, subject: e.target.value })}
                                />
                            </div>

                            <button type="submit" className="w-full btn-primary py-4 rounded-xl mt-4 shadow-lg shadow-primary/20 shrink-0">
                                Publish Material
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Materials;
