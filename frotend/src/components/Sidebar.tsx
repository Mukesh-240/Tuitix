import { useNavigate, NavLink } from 'react-router-dom';
import {
    LayoutDashboard,
    BookOpen,
    Users,
    Calendar,
    FileText,
    Library,
    MessageCircle,
    LogOut,
    X,
    ClipboardCheck,
    BookMarked,
    GraduationCap,
    Brain
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { clsx } from 'clsx';

interface SidebarProps {
    isOpen: boolean;
    onClose: () => void;
}

const Sidebar = ({ isOpen, onClose }: SidebarProps) => {
    const { logout } = useAuth();
    const navigate = useNavigate();

    const navItems = [
        { icon: LayoutDashboard, label: 'Dashboard', path: '/teacher/dashboard' },
        { icon: BookOpen, label: 'Classes', path: '/teacher/classes' },
        { icon: Users, label: 'Students', path: '/teacher/students' },
        { icon: Calendar, label: 'Calendar', path: '/teacher/calendar' },
        { icon: ClipboardCheck, label: 'Attendance', path: '/teacher/attendance' },
        { icon: FileText, label: 'Assignments', path: '/teacher/assignments' },
        { icon: Library, label: 'Materials', path: '/teacher/materials' },
        { icon: BookMarked, label: 'Lesson Studio', path: '/teacher/lesson-studio' },
        { icon: GraduationCap, label: 'Gradebook', path: '/teacher/gradebook' },
        { icon: Brain, label: 'AI Insights', path: '/teacher/ai-insights' },
        { icon: MessageCircle, label: 'Class Chat', path: '/teacher/chat' },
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
                            Tuitix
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
                            <item.icon size={20} className="transition-transform duration-200 group-hover:scale-105" />
                            <span>{item.label}</span>
                        </NavLink>
                    ))}
                </nav>

                <div className="p-4 border-t border-[#E2E8F0]">
                    <button
                        onClick={() => { logout(); navigate('/'); }}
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

export default Sidebar;
