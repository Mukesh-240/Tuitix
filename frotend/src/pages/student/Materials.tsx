import { useState, useEffect } from 'react';
import axios from 'axios';
import {
    Library, FileText, PlayCircle, Link as LinkIcon,
    Search as SearchIcon, ExternalLink, Download,
    Clock, Tag
} from 'lucide-react';
import { clsx } from 'clsx';


const StudentMaterials = () => {
    const [materials, setMaterials] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        fetchMaterials();
    }, []);

    const fetchMaterials = async () => {
        try {
            const res = await axios.get('http://localhost:3001/api/materials');
            setMaterials(res.data);
        } catch (error) {
            console.error('Error fetching materials:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleProgress = async (id: string, percent: number) => {
        try {
            await axios.post(`http://localhost:3001/api/materials/${id}/progress`, {
                progressPercent: percent
            });
            // Update local state or re-fetch
        } catch (error) {
            console.error('Error updating progress:', error);
        }
    };

    return (
        <div className="space-y-6 text-neutral-text">
            <div className="bg-white p-6 rounded-2xl border border-neutral-border shadow-elevation-1 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">Study Materials</h1>
                    <p className="text-neutral-textSecondary text-sm">Quality resources to help you excel in your studies.</p>
                </div>
                <div className="relative w-full md:w-72">
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-textSecondary" size={18} />
                    <input
                        className="w-full pl-10 pr-4 py-2.5 bg-neutral-bg border border-neutral-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm"
                        placeholder="Search books, videos..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {materials.map(item => (
                    <div
                        key={item._id}
                        className="bg-white rounded-2xl border border-neutral-border shadow-elevation-1 overflow-hidden group hover:border-primary transition-all flex flex-col"
                    >
                        <div className="p-5 flex-1">
                            <div className="flex justify-between items-start mb-4">
                                <div className={clsx(
                                    "p-3 rounded-xl",
                                    item.type === 'pdf' ? "bg-red-50 text-red-500" :
                                        item.type === 'video' ? "bg-blue-50 text-blue-500" :
                                            "bg-green-50 text-green-500"
                                )}>
                                    {item.type === 'pdf' ? <FileText size={24} /> :
                                        item.type === 'video' ? <PlayCircle size={24} /> :
                                            <LinkIcon size={24} />}
                                </div>
                                <span className="text-[10px] font-bold text-neutral-textSecondary uppercase bg-neutral-bg px-2 py-1 rounded-md">
                                    {item.subject}
                                </span>
                            </div>
                            <h3 className="font-bold text-lg mb-2 group-hover:text-primary transition-colors">{item.title}</h3>
                            <p className="text-sm text-neutral-textSecondary line-clamp-2 mb-4">{item.description}</p>

                            <div className="flex items-center space-x-3 text-xs text-neutral-textSecondary mb-4">
                                <div className="flex items-center space-x-1">
                                    <Clock size={14} />
                                    <span>{item.duration} mins</span>
                                </div>
                                <div className="h-4 w-[1px] bg-neutral-border" />
                                <div className="flex items-center space-x-1 uppercase font-bold text-[10px]">
                                    <Tag size={12} />
                                    <span>{item.difficulty}</span>
                                </div>
                            </div>
                        </div>

                        <div className="bg-neutral-bg/50 p-4 mt-auto border-t border-neutral-border">
                            <div className="flex gap-2">
                                <a
                                    href={item.url}
                                    download
                                    className="flex-1 py-2.5 bg-success/10 border border-success/20 rounded-xl text-sm font-bold text-success hover:bg-success hover:text-white hover:border-success transition-all flex items-center justify-center space-x-2"
                                >
                                    <Download size={16} />
                                    <span>Download</span>
                                </a>
                                <button
                                    onClick={() => {
                                        handleProgress(item._id, 100);
                                        window.open(item.url, '_blank');
                                    }}
                                    className="flex-1 py-2.5 bg-white border border-neutral-border rounded-xl text-sm font-bold hover:bg-primary hover:text-white hover:border-primary transition-all flex items-center justify-center space-x-2"
                                >
                                    <ExternalLink size={16} />
                                    <span>Open</span>
                                </button>
                            </div>
                        </div>
                    </div>
                ))}

                {materials.length === 0 && !loading && (
                    <div className="md:col-span-3 py-32 text-center">
                        <Library className="mx-auto text-neutral-border mb-4 opacity-30" size={64} />
                        <h3 className="text-xl font-bold text-neutral-text">No materials available</h3>
                        <p className="text-neutral-textSecondary">Your teacher hasn't shared any resources for your classes yet.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default StudentMaterials;
