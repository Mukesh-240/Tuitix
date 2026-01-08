import { NavLink, useNavigate } from 'react-router-dom';
import {
    LayoutDashboard, Calendar, ClipboardCheck, LogOut, X,
    FileText, BookOpen, Medal, Brain, MessageCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { clsx } from 'clsx';

interface SidebarProps {
    isOpen: boolean;
    onClose: () => void;
}

const StudentSidebar = ({ isOpen, onClose }: SidebarProps) => {
    const { logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/student/login');
    };

    const navItems = [
        { icon: LayoutDashboard, label: 'Dashboard', path: '/student/dashboard' },
        { icon: Brain, label: 'Agentic Learning', path: '/student/agentic-learning', highlight: true },
        { icon: MessageCircle, label: 'Class Chat', path: '/student/chat' },
        { icon: Calendar, label: 'Calendar', path: '/student/calendar' },
        { icon: ClipboardCheck, label: 'My Attendance', path: '/student/attendance' },
        { icon: FileText, label: 'Assignments', path: '/student/assignments' },
        { icon: BookOpen, label: 'Study Vault', path: '/student/materials' },
        { icon: Medal, label: 'Leaderboard', path: '/student/gamification' },
    ];

    return (
        <>
            {/* Backdrop for Mobile */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 md:hidden animate-fade-in"
                    onClick={onClose}
                />
            )}

            <aside className={clsx(
                "w-[260px] bg-white h-screen fixed left-0 top-0 flex flex-col z-50 border-r border-[#E2E8F0] shadow-xl md:shadow-none transition-transform duration-300 ease-in-out",
                isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
            )}>
                <div className="p-5 flex items-center justify-between border-b border-[#E2E8F0] h-[64px]">
                    <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-primary rounded-[6px] flex items-center justify-center shadow-sm">
                            <span className="text-white font-bold text-lg">T</span>
                        </div>
                        <h1 className="text-xl font-bold text-neutral-text tracking-tight">
                            Tuitix <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full ml-1 font-medium uppercase tracking-widest">Student</span>
                        </h1>
                    </div>
                    <button
                        onClick={onClose}
                        className="md:hidden text-neutral-textSecondary hover:text-neutral-text"
                    >
                        <X size={24} />
                    </button>
                </div>

                <nav className="flex-1 px-3 space-y-1 mt-4 overflow-y-auto">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            onClick={() => {
                                if (window.innerWidth < 768) onClose();
                            }}
                            className={({ isActive }) =>
                                clsx(
                                    "flex items-center space-x-3 px-4 py-3 rounded-[6px] transition-all duration-150 group text-sm",
                                    isActive
                                        ? "bg-[#F1F5F9] text-neutral-text font-medium border-l-[3px] border-primary"
                                        : "text-neutral-textSecondary hover:bg-[#F8FAFC] hover:text-neutral-text border-l-[3px] border-transparent"
                                )
                            }
                        >
                            {({ isActive }) => (
                                <>
                                    <item.icon
                                        size={20}
                                        className={clsx(
                                            "transition-transform duration-200 group-hover:scale-105",
                                            isActive ? "text-primary" : "text-neutral-textSecondary"
                                        )}
                                    />
                                    <span>{item.label}</span>
                                </>
                            )}
                        </NavLink>
                    ))}
                </nav>

                <div className="p-4 border-t border-[#E2E8F0]">
                    <button
                        onClick={handleLogout}
                        className="flex items-center space-x-3 text-neutral-textSecondary hover:text-[#EF4444] hover:bg-[#FEE2E2] w-full px-4 py-3 rounded-[6px] transition-all duration-200 text-sm font-medium"
                    >
                        <LogOut size={20} />
                        <span>Logout</span>
                    </button>
                </div>
            </aside>
        </>
    );
};

export default StudentSidebar;
