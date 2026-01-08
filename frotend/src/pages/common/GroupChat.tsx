import { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import {
    MessageCircle, Send, Pin, Trash2, Users,
    Reply, Check, CheckCheck, Volume2,
    ArrowLeft, Settings, Plus, X, Search, Shield, VolumeX
} from 'lucide-react';
import { clsx } from 'clsx';

interface Message {
    _id: string;
    content: string;
    messageType: string;
    sender: { _id: string; name: string; type: string };
    reactions: { emoji: string; userId: string }[];
    isPinned: boolean;
    isDeleted: boolean;
    replyTo?: { content: string; sender: { name: string } };
    threadId?: string;
    replyCount?: number;
    lastReplyAt?: string;
    createdAt: string;
}

interface Group {
    _id: string;
    name: string;
    description?: string;
    memberCount: number;
    lastMessage?: { content: string; createdAt: string };
    lastActivity: string;
    isAdmin: boolean;
}

interface Student {
    _id: string;
    name: string;
    email: string;
}


const MESSAGE_CATEGORIES = [
    { id: 'text', label: 'Message', icon: MessageCircle },
    { id: 'question', label: 'Question', icon: CheckCheck },
    { id: 'resource', label: 'Resource', icon: Pin },
    { id: 'announcement', label: 'Announcement', icon: Volume2 },
];

const GroupChat = () => {
    const { user } = useAuth();
    const [groups, setGroups] = useState<Group[]>([]);
    const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [showSidebar, setShowSidebar] = useState(true);
    const [showMembers, setShowMembers] = useState(false);
    const [loading, setLoading] = useState(false);
    const [replyTo, setReplyTo] = useState<Message | null>(null);

    const [typingUsers, setTypingUsers] = useState<string[]>([]);
    const [onlineUsers, setOnlineUsers] = useState<any[]>([]);

    // Threading & Categories
    const [activeThread, setActiveThread] = useState<Message | null>(null);
    const [threadMessages, setThreadMessages] = useState<Message[]>([]);
    const [newThreadMessage, setNewThreadMessage] = useState('');
    const [messageCategory, setMessageCategory] = useState('text');
    const [showThreadSidebar, setShowThreadSidebar] = useState(false);

    // Modals
    const [showCreateGroup, setShowCreateGroup] = useState(false);
    const [showGroupInfo, setShowGroupInfo] = useState(false);

    // Form States
    const [newGroupName, setNewGroupName] = useState('');
    const [newGroupDesc, setNewGroupDesc] = useState('');
    const [students, setStudents] = useState<Student[]>([]);
    const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
    const [groupMembers, setGroupMembers] = useState<any[]>([]);

    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Fetch groups
    useEffect(() => {
        if (!user?.token) return;
        fetchGroups();
    }, [user?.token]);

    const fetchGroups = async () => {
        try {
            const res = await axios.get('http://localhost:3001/api/chat/groups', {
                headers: { Authorization: `Bearer ${user?.token}` }
            });
            setGroups(res.data.groups || []);
        } catch (err) {
            console.error('Failed to fetch groups:', err);
        }
    };

    // Fetch messages
    useEffect(() => {
        if (!selectedGroup) return;
        fetchMessages(selectedGroup._id);

        // Simple polling for new messages (every 5 seconds)
        const interval = setInterval(() => {
            fetchMessages(selectedGroup._id, true);
        }, 5000);

        return () => clearInterval(interval);
    }, [selectedGroup]);

    const fetchMessages = async (groupId: string, silent = false) => {
        if (!silent) setLoading(true);
        try {
            const res = await axios.get(`http://localhost:3001/api/chat/groups/${groupId}/messages`, {
                headers: { Authorization: `Bearer ${user?.token}` }
            });
            setMessages(res.data.messages || []);
        } catch (err) {
            console.error('Failed messages fetch:', err);
        } finally {
            if (!silent) setLoading(false);
        }
    };

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Thread Logic
    const fetchThreadMessages = async (threadId: string) => {
        try {
            const res = await axios.get(`http://localhost:3001/api/chat/groups/${selectedGroup?._id}/messages?threadId=${threadId}`, {
                headers: { Authorization: `Bearer ${user?.token}` }
            });
            setThreadMessages(res.data.messages || []);
        } catch (err) {
            console.error('Failed to fetch thread:', err);
        }
    };

    useEffect(() => {
        if (activeThread) {
            fetchThreadMessages(activeThread._id);
            setShowThreadSidebar(true);
            // Polling for threads
            const interval = setInterval(() => fetchThreadMessages(activeThread._id), 5000);
            return () => clearInterval(interval);
        } else {
            setShowThreadSidebar(false);
            setThreadMessages([]);
        }
    }, [activeThread]);

    // Actions
    const sendMessage = useCallback(async (isThreadReply = false) => {
        const content = isThreadReply ? newThreadMessage : newMessage;
        if (!content.trim() || !selectedGroup) return;

        const tempId = Date.now().toString();
        // Optimistic UI update
        const optimisticMsg: Message = {
            _id: tempId,
            content: content.trim(),
            messageType: isThreadReply ? 'text' : messageCategory,
            sender: {
                _id: getUserId(),
                name: (user as any)?.name || 'You',
                type: isTeacher() ? 'Teacher' : 'Student'
            },
            reactions: [],
            isPinned: false,
            isDeleted: false,
            replyTo: (!isThreadReply && replyTo) ? { content: replyTo.content, sender: replyTo.sender } : undefined,
            threadId: isThreadReply ? activeThread?._id : undefined,
            createdAt: new Date().toISOString()
        };

        if (isThreadReply) {
            setThreadMessages(prev => [...prev, optimisticMsg]);
            setNewThreadMessage('');
        } else {
            setMessages(prev => [...prev, optimisticMsg]);
            setNewMessage('');
            setReplyTo(null);
        }

        try {
            const payload = {
                content: content.trim(),
                messageType: isThreadReply ? 'text' : messageCategory,
                replyTo: (!isThreadReply && replyTo) ? replyTo._id : undefined,
                threadId: isThreadReply ? activeThread?._id : undefined
            };

            const res = await axios.post(`http://localhost:3001/api/chat/groups/${selectedGroup._id}/messages`, payload, {
                headers: { Authorization: `Bearer ${user?.token}` }
            });

            // Replace optimistic with real
            if (isThreadReply) {
                setThreadMessages(prev => prev.map(m => m._id === tempId ? res.data.message : m));
            } else {
                setMessages(prev => prev.map(m => m._id === tempId ? res.data.message : m));
            }
        } catch (err) {
            console.error('Failed to send message:', err);
            if (isThreadReply) {
                setThreadMessages(prev => prev.filter(m => m._id !== tempId));
            } else {
                setMessages(prev => prev.filter(m => m._id !== tempId));
            }
            alert('Failed to send message. Please try again.');
        }
    }, [newMessage, newThreadMessage, selectedGroup, replyTo, user, activeThread, messageCategory]);

    const deleteMessage = async (messageId: string) => {
        try {
            await axios.delete(`http://localhost:3001/api/chat/groups/${selectedGroup?._id}/messages/${messageId}`, {
                headers: { Authorization: `Bearer ${user?.token}` }
            });
            fetchMessages(selectedGroup!._id, true);
        } catch (e) { console.error('Delete failed', e); }
    };

    const pinMessage = async (messageId: string) => {
        try {
            await axios.post(`http://localhost:3001/api/chat/groups/${selectedGroup?._id}/messages/${messageId}/pin`, {}, {
                headers: { Authorization: `Bearer ${user?.token}` }
            });
            fetchMessages(selectedGroup!._id, true);
        } catch (e) { console.error('Pin failed', e); }
    };

    const handleTyping = () => {
        // No-op or remove usage
    };

    // Modal Helpers
    const fetchStudents = async () => {
        try {
            const res = await axios.get('http://localhost:3001/api/students', { headers: { Authorization: `Bearer ${user?.token}` } });
            setStudents(res.data.students || []);
        } catch (e) { console.error(e); }
    };

    const createGroup = async () => {
        if (!newGroupName.trim()) return;
        try {
            await axios.post('http://localhost:3001/api/chat/groups', {
                name: newGroupName,
                description: newGroupDesc,
                memberIds: selectedStudents
            }, { headers: { Authorization: `Bearer ${user?.token}` } });
            setShowCreateGroup(false);
            setNewGroupName('');
            setNewGroupDesc('');
            setSelectedStudents([]);
            fetchGroups();
        } catch (e) { console.error(e); }
    };

    const fetchGroupDetails = async () => {
        if (!selectedGroup) return;
        try {
            const res = await axios.get(`http://localhost:3001/api/chat/groups/${selectedGroup._id}`, {
                headers: { Authorization: `Bearer ${user?.token}` }
            });
            setGroupMembers(res.data.group.members || []);
        } catch (e) { console.error(e); }
    };

    const toggleMuteMember = async (memberId: string) => {
        if (!selectedGroup) return;
        try {
            await axios.post(`http://localhost:3001/api/chat/groups/${selectedGroup._id}/members/${memberId}/mute`, {}, {
                headers: { Authorization: `Bearer ${user?.token}` }
            });
            fetchGroupDetails();
        } catch (e) { console.error(e); }
    };

    const removeMember = async (memberId: string) => {
        if (!selectedGroup) return;
        try {
            await axios.delete(`http://localhost:3001/api/chat/groups/${selectedGroup._id}/members/${memberId}`, {
                headers: { Authorization: `Bearer ${user?.token}` }
            });
            fetchGroupDetails();
        } catch (e) { console.error(e); }
    };

    useEffect(() => { if (showCreateGroup) fetchStudents(); }, [showCreateGroup]);
    useEffect(() => { if (showGroupInfo) fetchGroupDetails(); }, [showGroupInfo, selectedGroup]);

    // Helpers
    const getUserId = () => (user as any)?.id || (user as any)?._id;
    const isTeacher = () => (user as any)?.role === 'teacher' || (user as any)?.email?.includes('@');
    const formatTime = (d: string) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const formatDate = (d: string) => {
        const date = new Date(d), today = new Date(), yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        if (date.toDateString() === today.toDateString()) return 'Today';
        if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
        return date.toLocaleDateString();
    };

    // Render
    return (
        <div className="flex h-[calc(100vh-2rem)] bg-white rounded-2xl shadow-elevation-2 border border-neutral-border overflow-hidden relative">
            {/* S I D E B A R */}
            <div className={clsx(
                "flex flex-col border-r border-neutral-border bg-neutral-bg transition-all duration-300 relative z-20",
                showSidebar ? "w-80" : "w-0 overflow-hidden"
            )}>
                {/* Header */}
                <div className="p-4 bg-white border-b border-neutral-border sticky top-0 z-10">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-bold text-neutral-text flex items-center gap-2">
                            <MessageCircle className="w-6 h-6 text-primary" />
                            Chats
                        </h2>
                        {isTeacher() && (
                            <button
                                onClick={() => setShowCreateGroup(true)}
                                className="p-2 bg-primary/10 hover:bg-primary/20 text-primary rounded-full transition-colors"
                                title="Create Group"
                            >
                                <Plus className="w-5 h-5" />
                            </button>
                        )}
                    </div>
                    {/* Search */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-textSecondary" />
                        <input
                            type="text"
                            placeholder="Search groups..."
                            className="w-full pl-9 pr-4 py-2 bg-neutral-hover border-transparent focus:bg-white focus:border-primary rounded-lg text-sm transition-all outline-none"
                        />
                    </div>
                </div>

                {/* Group List */}
                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                    {groups.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-48 text-neutral-textSecondary">
                            <MessageCircle className="w-10 h-10 mb-2 opacity-20" />
                            <p className="text-sm">No conversations</p>
                        </div>
                    ) : (
                        groups.map(group => (
                            <div
                                key={group._id}
                                onClick={() => setSelectedGroup(group)}
                                className={clsx(
                                    "p-3 rounded-xl cursor-pointer transition-all flex items-center gap-3 border border-transparent",
                                    selectedGroup?._id === group._id
                                        ? "bg-white shadow-elevation-1 border-neutral-border"
                                        : "hover:bg-white/60 hover:shadow-sm"
                                )}
                            >
                                <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-primary to-blue-400 flex items-center justify-center text-white font-bold text-lg shadow-sm">
                                    {group.name.charAt(0)}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-baseline mb-0.5">
                                        <h3 className="font-semibold text-neutral-text truncate">{group.name}</h3>
                                        {group.lastMessage && (
                                            <span className="text-[10px] text-neutral-textSecondary">
                                                {formatTime(group.lastMessage.createdAt)}
                                            </span>
                                        )}
                                    </div>
                                    <p className={clsx("text-xs truncate", selectedGroup?._id === group._id ? "text-primary font-medium" : "text-neutral-textSecondary")}>
                                        {group.lastMessage?.content || 'No messages'}
                                    </p>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* M A I N   C H A T */}
            <div className="flex-1 flex flex-col bg-white relative overflow-hidden">

                {selectedGroup ? (
                    <>
                        {/* Header */}
                        <div className="px-6 py-3 bg-white/90 backdrop-blur-md border-b border-neutral-border flex items-center justify-between z-10 sticky top-0 shadow-sm">
                            <div className="flex items-center gap-4">
                                <button
                                    onClick={() => setShowSidebar(!showSidebar)}
                                    className="p-2 hover:bg-neutral-hover rounded-lg transition-colors text-neutral-textSecondary lg:hidden"
                                >
                                    <ArrowLeft className="w-5 h-5" />
                                </button>
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-primary to-blue-400 flex items-center justify-center text-white font-bold shadow-sm transition-transform">
                                        {selectedGroup.name.charAt(0)}
                                    </div>
                                    <div>
                                        <h2 className="font-bold text-neutral-text">{selectedGroup.name}</h2>
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {/* Actions removed as per request */}
                            </div>
                        </div>

                        {/* Messages */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-6 z-0 bg-neutral-bg/50">
                            {loading && (
                                <div className="flex justify-center p-8">
                                    <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
                                </div>
                            )}

                            {messages.map((msg, idx) => {
                                const isOwn = msg.sender?._id === getUserId();
                                const showDate = idx === 0 || formatDate(messages[idx - 1].createdAt) !== formatDate(msg.createdAt);

                                return (
                                    <div key={msg._id} className="animate-fade-in group/msg">
                                        {showDate && (
                                            <div className="flex justify-center my-6 sticky top-2 z-10">
                                                <span className="px-3 py-1 bg-white/80 backdrop-blur-sm shadow-sm rounded-full text-[10px] font-bold text-neutral-textSecondary uppercase tracking-wide border border-neutral-border">
                                                    {formatDate(msg.createdAt)}
                                                </span>
                                            </div>
                                        )}

                                        <div className={clsx("flex gap-3 px-2 mb-2", isOwn ? "flex-row-reverse" : "flex-row")}>
                                            {/* Avatar */}
                                            {/* Profile icon removed */}

                                            {/* Message Content */}
                                            <div className={clsx("max-w-[75%] relative flex flex-col", isOwn ? "items-end" : "items-start")}>
                                                {/* Sender Name */}
                                                {!isOwn && (
                                                    <span className="text-[11px] font-semibold text-neutral-textSecondary mb-1 ml-1 flex items-center gap-1">
                                                        {msg.sender?.name} {msg.sender?.type === 'Teacher' && <span className="text-primary ml-1">(Teacher)</span>}
                                                    </span>
                                                )}

                                                {/* Bubble */}
                                                <div className={clsx(
                                                    "px-4 py-2 shadow-sm text-sm relative transition-all",
                                                    isOwn
                                                        ? "bg-primary text-white rounded-2xl rounded-tr-sm"
                                                        : "bg-white text-neutral-text rounded-2xl rounded-tl-sm",
                                                    msg.isDeleted && "italic opacity-70",
                                                    msg.isPinned && "ring-2 ring-yellow-400 ring-offset-1"
                                                )}>

                                                    {msg.isPinned && <Pin className="w-3 h-3 absolute -top-1.5 -right-1.5 bg-yellow-400 text-white rounded-full p-0.5" />}

                                                    {/* Message Category Badge */}
                                                    {msg.messageType && msg.messageType !== 'text' && (
                                                        <div className={clsx("text-[10px] font-extrabold uppercase tracking-widest mb-1 opacity-80 flex items-center gap-1", isOwn ? "text-white" : "text-primary")}>
                                                            {(() => {
                                                                const category = MESSAGE_CATEGORIES.find(c => c.id === msg.messageType);
                                                                const Icon = category?.icon;
                                                                return Icon ? <Icon className="w-3 h-3" /> : null;
                                                            })()}
                                                            {MESSAGE_CATEGORIES.find(c => c.id === msg.messageType)?.label}
                                                        </div>
                                                    )}

                                                    {msg.replyTo && (
                                                        <div className={clsx(
                                                            "mb-1 px-2 py-1 rounded-md border-l-[3px] text-xs bg-black/5 opacity-80",
                                                            isOwn ? "border-white/40" : "border-primary"
                                                        )}>
                                                            <span className="font-bold block text-[10px]">{msg.replyTo.sender?.name}</span>
                                                            <span className="truncate block max-w-[150px]">{msg.replyTo.content}</span>
                                                        </div>
                                                    )}

                                                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>

                                                    <div className={clsx("flex items-center gap-1 mt-1 text-[10px] opacity-70", isOwn ? "justify-end text-white" : "text-neutral-textSecondary")}>
                                                        {formatTime(msg.createdAt)}
                                                        {isOwn && <CheckCheck className="w-3 h-3" />}
                                                    </div>
                                                </div>

                                                {/* Thread Indicator */}
                                                {(msg.replyCount || 0) > 0 && (
                                                    <div
                                                        onClick={() => setActiveThread(msg)}
                                                        className="mt-1 flex items-center gap-2 cursor-pointer hover:bg-neutral-hover rounded-lg px-2 py-1 transition-colors"
                                                    >
                                                        <div className="flex -space-x-1">
                                                            {[...Array(Math.min(3, msg.replyCount || 0))].map((_, i) => (
                                                                <div key={i} className="w-4 h-4 rounded-full bg-neutral-border border border-white" />
                                                            ))}
                                                        </div>
                                                        <span className="text-xs font-bold text-primary hover:underline">
                                                            {msg.replyCount} replies
                                                        </span>
                                                        <span className="text-[10px] text-neutral-textSecondary">
                                                            Last reply {msg.lastReplyAt && formatTime(msg.lastReplyAt)}
                                                        </span>
                                                    </div>
                                                )}

                                                {/* Reactions */}
                                                {/* Reactions removed */}

                                                {/* Actions Overlay */}
                                                {!msg.isDeleted && (
                                                    <div className={clsx(
                                                        "absolute top-0 opacity-0 group-hover/msg:opacity-100 transition-all duration-200 flex items-center gap-0.5 bg-white shadow-elevation-2 rounded-lg p-0.5 z-10 scale-95 group-hover/msg:scale-100",
                                                        isOwn ? "right-full mr-2" : "left-full ml-2"
                                                    )}>
                                                        <button onClick={() => setReplyTo(msg)} title="Reply" className="p-1.5 hover:bg-neutral-hover rounded text-neutral-textSecondary hover:text-primary"><Reply className="w-4 h-4" /></button>
                                                        <button onClick={() => setActiveThread(msg)} title="Reply in Thread" className="p-1.5 hover:bg-neutral-hover rounded text-neutral-textSecondary hover:text-blue-500"><MessageCircle className="w-4 h-4" /></button>
                                                        {/* React button removed */}
                                                        {(isOwn || selectedGroup.isAdmin) && (
                                                            <button onClick={() => deleteMessage(msg._id)} title="Delete" className="p-1.5 hover:bg-red-50 rounded text-neutral-textSecondary hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                                                        )}
                                                        {selectedGroup.isAdmin && (
                                                            <button onClick={() => pinMessage(msg._id)} title="Pin" className="p-1.5 hover:bg-yellow-50 rounded text-neutral-textSecondary hover:text-yellow-600"><Pin className="w-4 h-4" /></button>
                                                        )}
                                                    </div>
                                                )}

                                                {/* Emoji Picker Popover */}
                                                {/* Emoji picker removed */}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Typing & Reply To */}
                        <div className="px-4">
                            {typingUsers.length > 0 && (
                                <div className="text-xs text-neutral-textSecondary italic py-1 animate-pulse ml-2">
                                    {typingUsers.join(', ')} typing...
                                </div>
                            )}
                            {replyTo && (
                                <div className="bg-white border border-neutral-border rounded-t-xl p-3 flex justify-between items-center shadow-sm">
                                    <div className="flex items-center gap-3 border-l-4 border-primary pl-3">
                                        <div className="text-sm">
                                            <p className="font-bold text-primary">Replying to {replyTo.sender?.name}</p>
                                            <p className="text-neutral-textSecondary truncate max-w-xs text-xs">{replyTo.content}</p>
                                        </div>
                                    </div>
                                    <button onClick={() => setReplyTo(null)} className="p-1 hover:bg-neutral-hover rounded-full"><X className="w-4 h-4 text-neutral-textSecondary" /></button>
                                </div>
                            )}
                        </div>

                        {/* Input Area */}
                        <div className="p-4 bg-white border-t border-neutral-border z-10">
                            {/* Category Selector */}
                            <div className="flex items-center gap-2 mb-2 overflow-x-auto pb-1 scrollbar-hide">
                                {MESSAGE_CATEGORIES.map(cat => {
                                    const Icon = cat.icon;
                                    const isActive = messageCategory === cat.id;
                                    return (
                                        <button
                                            key={cat.id}
                                            onClick={() => setMessageCategory(cat.id)}
                                            className={clsx(
                                                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap border",
                                                isActive
                                                    ? "bg-primary text-white border-primary shadow-sm"
                                                    : "bg-white text-neutral-textSecondary border-neutral-border hover:border-primary/50 hover:bg-neutral-hover"
                                            )}
                                        >
                                            <Icon className="w-3.5 h-3.5" />
                                            {cat.label}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="flex gap-2 items-end">
                                <div className="flex-1 bg-neutral-hover border border-transparent focus-within:border-primary focus-within:bg-white focus-within:shadow-focus rounded-xl transition-all">
                                    <textarea
                                        value={newMessage}
                                        onChange={(e) => { setNewMessage(e.target.value); handleTyping(); }}
                                        onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), sendMessage(false))}
                                        placeholder={`Type a ${messageCategory}...`}
                                        className="w-full px-4 py-3 bg-transparent outline-none text-sm resize-none max-h-32 min-h-[46px]"
                                        rows={1}
                                    />
                                </div>
                                <button
                                    onClick={() => sendMessage(false)}
                                    disabled={!newMessage.trim()}
                                    className="p-3 bg-primary text-white rounded-xl shadow-elevation-1 hover:shadow-elevation-2 hover:bg-primary-dark transition-all disabled:opacity-50 disabled:shadow-none"
                                >
                                    <Send className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-neutral-textSecondary p-8 text-center bg-neutral-bg">
                        <div className="w-24 h-24 bg-primary/10 rounded-2xl flex items-center justify-center mb-6 shadow-elevation-1">
                            <MessageCircle className="w-12 h-12 text-primary" />
                        </div>
                        <h2 className="text-2xl font-bold text-neutral-text mb-2">Class Chat</h2>
                        <p className="max-w-md text-sm">Select a group to start messaging. Groups are automatically created for each class.</p>
                    </div>
                )}
            </div>

            {/* THREAD SIDEBAR */}
            {showThreadSidebar && activeThread && (
                <div className="w-80 bg-white border-l border-neutral-border flex flex-col z-20 shadow-elevation-3 absolute right-0 top-0 h-full animate-slide-in-right lg:static lg:shadow-none">
                    <div className="p-4 border-b border-neutral-border flex justify-between items-center bg-neutral-bg">
                        <h3 className="font-bold text-neutral-text flex items-center gap-2">
                            <span className="text-primary">Thread</span>
                        </h3>
                        <button onClick={() => { setShowThreadSidebar(false); setActiveThread(null); }} className="p-1 hover:bg-neutral-hover rounded"><X className="w-4 h-4" /></button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-neutral-bg/30">
                        {/* Parent Message */}
                        <div className="pb-4 border-b border-neutral-border mb-4">
                            <div className="flex gap-3">
                                <div className="w-8 h-8 rounded-full bg-zinc-200 flex items-center justify-center text-xs font-bold text-zinc-600 flex-shrink-0">
                                    {activeThread.sender?.name?.charAt(0)}
                                </div>
                                <div>
                                    <div className="flex items-baseline gap-2 mb-1">
                                        <span className="font-bold text-sm text-neutral-text">{activeThread.sender?.name}</span>
                                        <span className="text-[10px] text-neutral-textSecondary">{formatTime(activeThread.createdAt)}</span>
                                    </div>
                                    <p className="text-sm text-neutral-text leading-relaxed">{activeThread.content}</p>
                                </div>
                            </div>
                        </div>

                        {/* Replies */}
                        {threadMessages.map(msg => (
                            <div key={msg._id} className="flex gap-3">
                                <div className="w-6 h-6 rounded-full bg-zinc-100 flex items-center justify-center text-[10px] font-bold text-zinc-500 flex-shrink-0 mt-1">
                                    {msg.sender?.name?.charAt(0)}
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-baseline gap-2 mb-0.5">
                                        <span className="font-semibold text-xs text-neutral-text">{msg.sender?.name}</span>
                                        <span className="text-[10px] text-neutral-textSecondary">{formatTime(msg.createdAt)}</span>
                                    </div>
                                    <div className="bg-white p-2 rounded-lg shadow-sm border border-neutral-border inline-block min-w-[50%]">
                                        <p className="text-sm text-neutral-text">{msg.content}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Thread Input */}
                    <div className="p-3 bg-white border-t border-neutral-border">
                        <div className="relative">
                            <textarea
                                value={newThreadMessage}
                                onChange={(e) => { setNewThreadMessage(e.target.value); handleTyping(); }} // Ideally separate typing event for thread
                                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), sendMessage(true))}
                                placeholder="Reply to thread..."
                                className="w-full px-3 py-2 bg-neutral-hover border-transparent focus:bg-white focus:border-primary focus:shadow-sm rounded-lg text-sm resize-none pr-10"
                                rows={2}
                            />
                            <button
                                onClick={() => sendMessage(true)}
                                disabled={!newThreadMessage.trim()}
                                className="absolute right-2 bottom-2 p-1.5 bg-primary text-white rounded-md hover:bg-primary-dark transition-colors disabled:opacity-50"
                            >
                                <Send className="w-3 h-3" />
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Create Group Modal */}
            {showCreateGroup && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-elevation-3 animate-scale-up">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold text-neutral-text">New Custom Group</h2>
                            <button onClick={() => setShowCreateGroup(false)} className="p-1 hover:bg-neutral-hover rounded-full"><X className="w-5 h-5 text-neutral-textSecondary" /></button>
                        </div>
                        <div className="space-y-4">
                            <input
                                autoFocus
                                type="text"
                                value={newGroupName}
                                onChange={(e) => setNewGroupName(e.target.value)}
                                className="w-full px-4 py-3 bg-neutral-bg border border-neutral-border rounded-xl focus:border-primary focus:bg-white focus:outline-none transition-colors"
                                placeholder="Group Name"
                            />
                            <textarea
                                value={newGroupDesc}
                                onChange={(e) => setNewGroupDesc(e.target.value)}
                                className="w-full px-4 py-3 bg-neutral-bg border border-neutral-border rounded-xl focus:border-primary focus:bg-white focus:outline-none transition-colors"
                                placeholder="Description (optional)"
                                rows={3}
                            />
                            <div className="border border-neutral-border rounded-xl overflow-hidden">
                                <div className="bg-neutral-bg px-4 py-2 border-b border-neutral-border text-xs font-semibold text-neutral-textSecondary uppercase">Add Members</div>
                                <div className="h-48 overflow-y-auto p-2 space-y-1">
                                    {students.map(s => (
                                        <div key={s._id} onClick={() => setSelectedStudents(prev => prev.includes(s._id) ? prev.filter(id => id !== s._id) : [...prev, s._id])}
                                            className={clsx("flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors", selectedStudents.includes(s._id) ? "bg-primary/10" : "hover:bg-neutral-hover")}
                                        >
                                            <div className={clsx("w-5 h-5 rounded border flex items-center justify-center transition-colors", selectedStudents.includes(s._id) ? "bg-primary border-primary text-white" : "border-neutral-border")}>
                                                {selectedStudents.includes(s._id) && <Check className="w-3.5 h-3.5" />}
                                            </div>
                                            <span className="text-sm font-medium text-neutral-text">{s.name}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <button onClick={createGroup} disabled={!newGroupName.trim()} className="w-full py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary-dark transition-all disabled:opacity-50 shadow-lg shadow-primary/20">
                                Create Group
                            </button>
                        </div>
                    </div>
                </div>
            )}


        </div>
    );
};

export default GroupChat;
