import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { auth } from '../../lib/firebase';
import { useAuth } from '../AuthContext';
import { 
  LayoutDashboard, 
  BookOpen, 
  BarChart3, 
  UserCircle, 
  Settings, 
  LogOut,
  GraduationCap,
  Target
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const Navbar: React.FC = () => {
  const { profile, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = () => {
    auth.signOut();
    navigate('/signin');
  };

  const navItems = [
    { to: '/', icon: LayoutDashboard, label: '儀表板' },
    { to: '/tna', icon: Target, label: '需求分析' },
    { to: '/courses', icon: BookOpen, label: '課程模組' },
    { to: '/instructors', icon: GraduationCap, label: '講師資料庫' },
    { to: '/analysis', icon: BarChart3, label: '職能分析' },
    { to: '/profile', icon: UserCircle, label: '個人發展 (IDP)' },
  ];

  if (isAdmin) {
    navItems.push({ to: '/admin', icon: Settings, label: '管理後台' });
  }

  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <GraduationCap className="text-white w-5 h-5" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              EduTrain Pro
            </span>
          </div>

          <div className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => cn(
                  "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors",
                  isActive 
                    ? "bg-blue-50 text-blue-600" 
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            ))}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex flex-col items-end text-right hidden sm:block">
              <span className="text-sm font-semibold text-slate-900">{profile?.name}</span>
              <span className="text-xs text-slate-500">{profile?.role}</span>
            </div>
            <button 
              onClick={handleSignOut}
              className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="登出"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};
