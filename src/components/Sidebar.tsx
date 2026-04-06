import React from 'react';
import { motion } from 'framer-motion';
import { 
  LayoutDashboard, 
  CalendarCheck, 
  CheckSquare, 
  Wrench, 
  Settings, 
  LogOut, 
  GraduationCap,
  School as SchoolIcon,
  ChevronLeft,
  Share2
} from 'lucide-react';
import { logout } from '../firebase';
import { UserProfile, School } from '../types';

interface SidebarProps {
  user: UserProfile;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedSchool?: School;
  onSwitchSchool?: () => void;
  onShare?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ user, activeTab, setActiveTab, selectedSchool, onSwitchSchool, onShare }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'attendance', label: 'Asistencias', icon: CalendarCheck },
    { id: 'evaluations', label: 'Evaluaciones', icon: CheckSquare },
    { id: 'management', label: 'Gestión', icon: Settings },
  ];

  return (
    <aside className="hidden md:flex flex-col w-64 bg-slate-900 text-slate-300 h-screen sticky top-0 overflow-hidden">
      <div className="p-6 border-b border-slate-800/50">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-white font-bold text-lg leading-tight">ProfeApp</h1>
            <p className="text-xs text-slate-500 font-medium">Registro Digital</p>
          </div>
        </div>

        {selectedSchool && (
          <button 
            onClick={onSwitchSchool}
            className="w-full flex items-center gap-3 p-3 rounded-2xl bg-slate-800/50 hover:bg-slate-800 transition-all group text-left"
          >
            <div 
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg shrink-0"
              style={{ backgroundColor: selectedSchool.color }}
            >
              <SchoolIcon className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-0.5">Colegio</p>
              <p className="text-sm font-bold text-white truncate">{selectedSchool.name}</p>
            </div>
            <ChevronLeft className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />
          </button>
        )}
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto no-scrollbar">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm ${
              activeTab === item.id 
                ? 'bg-primary text-white shadow-lg shadow-primary/20' 
                : 'hover:bg-slate-800 hover:text-white'
            }`}
          >
            <item.icon className="w-5 h-5" />
            {item.label}
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-800/50">
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-800/30 mb-4">
          <img 
            src={user.photoURL} 
            alt={user.displayName} 
            className="w-10 h-10 rounded-xl object-cover border border-slate-700"
            referrerPolicy="no-referrer"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-white truncate">{user.displayName}</p>
            <p className="text-[10px] text-slate-500 truncate">{user.email}</p>
          </div>
        </div>
        
        <button
          onClick={onShare}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-400 hover:text-primary hover:bg-primary/10 transition-all font-medium text-sm mb-1"
        >
          <Share2 className="w-5 h-5" />
          Compartir App
        </button>

        <button
          onClick={logout}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-400/10 transition-all font-medium text-sm"
        >
          <LogOut className="w-5 h-5" />
          Cerrar Sesión
        </button>
      </div>
    </aside>
  );
};

interface BottomNavProps {
  user: UserProfile;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onSwitchSchool?: () => void;
  onShare?: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, setActiveTab, onSwitchSchool, onShare }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Inicio', icon: LayoutDashboard },
    { id: 'attendance', label: 'Asist.', icon: CalendarCheck },
    { id: 'evaluations', label: 'Eval.', icon: CheckSquare },
    { id: 'management', label: 'Gestión', icon: Settings },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 px-2 py-2 flex items-center justify-around z-50 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
      <button
        onClick={onSwitchSchool}
        className="flex flex-col items-center gap-1 px-3 py-2 text-slate-400"
      >
        <SchoolIcon className="w-6 h-6" />
        <span className="text-[10px] font-bold uppercase tracking-wider">Col.</span>
      </button>
      <button
        onClick={onShare}
        className="flex flex-col items-center gap-1 px-3 py-2 text-slate-400"
      >
        <Share2 className="w-6 h-6" />
        <span className="text-[10px] font-bold uppercase tracking-wider">Share</span>
      </button>
      {menuItems.map((item) => (
        <button
          key={item.id}
          onClick={() => setActiveTab(item.id)}
          className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-all ${
            activeTab === item.id 
              ? 'text-primary' 
              : 'text-slate-400'
          }`}
        >
          <item.icon className={`w-6 h-6 ${activeTab === item.id ? 'fill-primary/10' : ''}`} />
          <span className="text-[10px] font-bold uppercase tracking-wider">{item.label}</span>
          {activeTab === item.id && (
            <motion.div 
              layoutId="activeTab"
              className="w-1 h-1 bg-primary rounded-full"
            />
          )}
        </button>
      ))}
    </nav>
  );
};
