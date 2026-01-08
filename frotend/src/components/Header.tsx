import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Search, Bell, LogOut, User as UserIcon, Settings,
  LayoutDashboard, Calendar, BookOpen, Check
} from 'lucide-react';
import { clsx } from 'clsx';
import axios from 'axios';

interface HeaderProps {
  onMenuClick: () => void;
}

const Header = ({ onMenuClick }: HeaderProps) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);


  const notifRef = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {

      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Request notification permission
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Fetch notifications
  const fetchNotifications = async () => {
    try {
      if (!user?.token) return;

      const res = await axios.get('http://localhost:3001/api/notifications', {
        headers: { Authorization: `Bearer ${user.token}` }
      });

      const newNotifs = res.data.notifications;
      setUnreadCount(res.data.unreadCount);

      // Check for new notifications to alert
      if (notifications.length > 0 && newNotifs.length > 0) {
        const latestId = newNotifs[0]._id;
        const currentLatestId = notifications[0]._id;

        if (latestId !== currentLatestId) {
          // We have new stuff
          const newItems = newNotifs.filter((n: any) => n._id > currentLatestId); // ObjectId comparison works loosely or use loop
          // Simple approach: just notify the top one
          if (Notification.permission === 'granted' && !document.hasFocus()) {
            new Notification('New Notification', {
              body: newNotifs[0].message,
              icon: '/pwa-192x192.png' // Optional icon path
            });
          }
        }
      }

      setNotifications(newNotifs);
    } catch (error) {
      console.error('Failed to fetch notifications');
    }
  };

  useEffect(() => {
    if (user) {
      fetchNotifications();
      // Polling for new notifications every 60s
      const interval = setInterval(fetchNotifications, 60000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const markAsRead = async (id: string) => {
    try {
      if (!user?.token) return;
      await axios.put(`http://localhost:3001/api/notifications/${id}/read`, {}, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error(error);
    }
  };

  const markAllRead = async () => {
    try {
      if (!user?.token) return;
      await axios.put(`http://localhost:3001/api/notifications/read-all`, {}, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error(error);
    }
  };



  const getIcon = (type: string) => {
    switch (type) {
      case 'event_reminder': return <Calendar size={16} className="text-amber-500" />;
      case 'assignment': return <BookOpen size={16} className="text-blue-500" />;
      case 'grade': return <Check size={16} className="text-green-500" />;
      default: return <Bell size={16} className="text-primary" />;
    }
  };

  return (
    <header className={clsx(
      "h-[64px] flex items-center justify-between px-4 md:px-6 bg-white border-b border-neutral-border sticky top-0 z-40 shadow-sm transition-all duration-300",
      "md:ml-[260px] ml-0"
    )}>
      {/* Search Bar */}
      <div className="flex-1 max-w-xl hidden md:block">
        <div className="relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-textSecondary group-focus-within:text-primary transition-colors" size={20} />
          <input
            type="text"
            placeholder="Search..."
            className="w-full bg-neutral-bg border border-transparent focus:border-primary focus:bg-white pl-10 pr-4 py-2 rounded-xl outline-none transition-all placeholder:text-neutral-textSecondary/70 text-sm"
          />
        </div>
      </div>

      {/* Mobile Menu Button */}
      <button onClick={onMenuClick} className="md:hidden p-2 text-neutral-textSecondary">
        <LayoutDashboard size={24} />
      </button>

      {/* Actions */}
      <div className="flex items-center space-x-2 md:space-x-4">
        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2 text-neutral-textSecondary hover:bg-neutral-hover hover:text-primary rounded-full transition-colors relative"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 border-2 border-white rounded-full animate-pulse"></span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-xl shadow-elevation-3 border border-neutral-border overflow-hidden animate-scale-up z-50">
              <div className="p-3 border-b border-neutral-border flex justify-between items-center bg-neutral-bg/50">
                <h3 className="font-bold text-sm text-neutral-text">Notifications</h3>
                {unreadCount > 0 && (
                  <button onClick={markAllRead} className="text-[10px] font-bold text-primary hover:underline">
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-[60vh] overflow-y-auto">
                {notifications.length > 0 ? (
                  notifications.map(n => (
                    <div
                      key={n._id}
                      className={clsx(
                        "p-3 border-b border-neutral-border last:border-0 hover:bg-neutral-hover transition-colors cursor-pointer flex gap-3",
                        !n.isRead && "bg-blue-50/50"
                      )}
                      onClick={() => markAsRead(n._id)}
                    >
                      <div className="mt-1 flex-shrink-0 w-8 h-8 rounded-full bg-white border border-neutral-border flex items-center justify-center shadow-sm">
                        {getIcon(n.type)}
                      </div>
                      <div className="flex-1">
                        <p className={clsx("text-xs text-neutral-text", !n.isRead && "font-semibold")}>{n.message}</p>
                        <p className="text-[10px] text-neutral-textSecondary mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                      </div>
                      {!n.isRead && <div className="w-2 h-2 bg-primary rounded-full mt-2"></div>}
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-neutral-textSecondary">
                    <Bell size={24} className="mx-auto mb-2 opacity-20" />
                    <p className="text-xs">No notifications yet</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile (Non-clickable as requested) */}
        <div className="flex items-center gap-2 pl-2 sm:pl-6 sm:border-l border-neutral-border">
          <div className="text-right hidden md:block">
            <p className="text-sm font-medium text-neutral-text">{user?.name}</p>
            <p className="text-xs text-neutral-textSecondary font-mono">{user?.role || 'User'}</p>
          </div>
          <div className="w-9 h-9 rounded-full bg-primary p-[1px] shadow-sm">
            <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-primary font-bold text-sm">
              {user?.name?.charAt(0) || 'T'}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
