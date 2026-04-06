import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './firebase';
import { Auth } from './components/Auth';
import { Sidebar, BottomNav } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { Attendance } from './components/Attendance';
import { Evaluations } from './components/Evaluations';
import { Management } from './components/Management';
import { Modal } from './components/Modal';
import { ShareModal } from './components/ShareModal';
import { SchoolSelector } from './components/SchoolSelector';
import { useEduData, useSchoolsData } from './hooks/useEduData';
import { UserProfile, Course, School } from './types';
import { Loader2, Trash2, School as SchoolIcon, Wifi, WifiOff, Share2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { logout } from './firebase';

function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isAddCourseModalOpen, setIsAddCourseModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [courseToDelete, setCourseToDelete] = useState<string | null>(null);
  const [schoolToDelete, setSchoolToDelete] = useState<string | null>(null);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(localStorage.getItem('selectedSchoolId'));
  
  const { schools, loading: schoolsLoading, addSchool, deleteSchool } = useSchoolsData();
  const { courses, loading: coursesLoading, addCourse, updateCourse, deleteCourse, seedInitialData } = useEduData(selectedSchoolId);
  
  const selectedSchool = schools.find(s => s.id === selectedSchoolId);

  useEffect(() => {
    if (selectedSchoolId) {
      localStorage.setItem('selectedSchoolId', selectedSchoolId);
    } else {
      localStorage.removeItem('selectedSchoolId');
    }
  }, [selectedSchoolId]);
  
  const [newCourse, setNewCourse] = useState<Omit<Course, 'id' | 'createdAt'>>({
    name: '',
    color: '#3b82f6',
    schedule: 'Lunes',
    shift: 'Mañana',
    dayOfWeek: 1,
    isDividedByGroups: false
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: firebaseUser.displayName || 'Usuario',
          photoURL: firebaseUser.photoURL || `https://ui-avatars.com/api/?name=${firebaseUser.displayName || 'U'}&background=random`
        });
      } else {
        setUser(null);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const handleDayOfWeekChange = (day: number) => {
    const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    setNewCourse(prev => ({
      ...prev,
      dayOfWeek: day,
      schedule: prev.schedule === dayNames[prev.dayOfWeek] ? dayNames[day] : prev.schedule
    }));
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingCourse) {
      await updateCourse(editingCourse.id, newCourse);
    } else {
      await addCourse(newCourse);
    }
    setIsAddCourseModalOpen(false);
    setEditingCourse(null);
    setNewCourse({ 
      name: '', 
      color: '#3b82f6', 
      schedule: 'Lunes', 
      shift: 'Mañana',
      dayOfWeek: 1,
      isDividedByGroups: false
    });
  };

  const handleEditCourse = (course: Course) => {
    setEditingCourse(course);
    setNewCourse({
      name: course.name,
      color: course.color,
      schedule: course.schedule,
      shift: course.shift,
      dayOfWeek: course.dayOfWeek ?? 1,
      isDividedByGroups: course.isDividedByGroups || false
    });
    setIsAddCourseModalOpen(true);
  };

  const handleDeleteCourse = (courseId: string) => {
    setCourseToDelete(courseId);
  };

  const confirmDeleteCourse = async () => {
    if (courseToDelete) {
      await deleteCourse(courseToDelete);
      setCourseToDelete(null);
    }
  };

  const confirmDeleteSchool = async () => {
    if (schoolToDelete) {
      await deleteSchool(schoolToDelete);
      setSchoolToDelete(null);
      setSelectedSchoolId(null);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Auth />;
  }

  if (!selectedSchoolId) {
    return (
      <SchoolSelector 
        user={user}
        schools={schools}
        loading={schoolsLoading}
        onSelectSchool={setSelectedSchoolId}
        onAddSchool={addSchool}
        onDeleteSchool={deleteSchool}
        onSignOut={logout}
      />
    );
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard 
          courses={courses} 
          schoolId={selectedSchoolId}
          onAddCourse={() => { setEditingCourse(null); setIsAddCourseModalOpen(true); }} 
          onSelectCourse={(id) => { setActiveTab('management'); }}
          onSeedData={seedInitialData}
          onShare={() => setIsShareModalOpen(true)}
        />;
      case 'attendance':
        return <Attendance courses={courses} schoolId={selectedSchoolId} />;
      case 'evaluations':
        return <Evaluations courses={courses} schoolId={selectedSchoolId} />;
      case 'management':
        return <Management 
          courses={courses} 
          schoolId={selectedSchoolId}
          onEditCourse={handleEditCourse}
          onDeleteCourse={handleDeleteCourse}
          onDeleteSchool={(id) => setSchoolToDelete(id)}
          onAddCourse={() => { setEditingCourse(null); setIsAddCourseModalOpen(true); }}
        />;
      default:
        return <Dashboard 
          courses={courses} 
          schoolId={selectedSchoolId}
          onAddCourse={() => setIsAddCourseModalOpen(true)} 
          onSelectCourse={() => {}}
          onSeedData={seedInitialData}
          onShare={() => setIsShareModalOpen(true)}
        />;
    }
  };

  return (
    <div className="flex min-h-screen bg-bg relative">
      {/* Offline Indicator */}
      <AnimatePresence>
        {!isOnline && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2 bg-amber-500 text-white px-6 py-3 rounded-2xl shadow-xl font-bold text-sm border border-amber-400/50 backdrop-blur-sm"
          >
            <WifiOff className="w-5 h-5" />
            <span>Modo Offline: Los cambios se sincronizarán al volver a tener internet</span>
          </motion.div>
        )}
      </AnimatePresence>

      <Sidebar 
        user={user} 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        selectedSchool={selectedSchool}
        onSwitchSchool={() => setSelectedSchoolId(null)}
        onShare={() => setIsShareModalOpen(true)}
      />
      
      <main className="flex-1 p-4 md:p-8 lg:p-12 pb-24 md:pb-8 overflow-x-hidden">
        <div className="max-w-7xl mx-auto">
          <header className="flex items-center justify-between mb-8 md:hidden">
            <div className="flex items-center gap-3">
              <div 
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg"
                style={{ backgroundColor: selectedSchool?.color }}
              >
                <SchoolIcon className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold text-slate-900">{selectedSchool?.name}</h1>
            </div>
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setIsShareModalOpen(true)}
                className="p-2 bg-slate-100 rounded-xl text-slate-400 hover:text-primary transition-all"
              >
                <Share2 className="w-5 h-5" />
              </button>
              <button 
                onClick={() => setSelectedSchoolId(null)}
                className="text-xs font-bold text-primary uppercase tracking-widest"
              >
                Cambiar
              </button>
            </div>
          </header>
          {renderContent()}
        </div>
      </main>

      <BottomNav 
        user={user} 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        onSwitchSchool={() => setSelectedSchoolId(null)}
        onShare={() => setIsShareModalOpen(true)}
      />

      <ShareModal 
        isOpen={isShareModalOpen} 
        onClose={() => setIsShareModalOpen(false)} 
        appUrl={window.location.origin}
      />

      <Modal 
        isOpen={isAddCourseModalOpen} 
        onClose={() => setIsAddCourseModalOpen(false)} 
        title={editingCourse ? 'Editar Curso' : 'Nuevo Curso'}
      >
        <form onSubmit={handleCreateCourse} className="space-y-6">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Nombre del Curso</label>
            <input 
              type="text" 
              required
              placeholder="Ej: Matemáticas 3A"
              value={newCourse.name}
              onChange={(e) => setNewCourse({...newCourse, name: e.target.value})}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Día de la Semana</label>
              <select 
                value={newCourse.dayOfWeek}
                onChange={(e) => handleDayOfWeekChange(parseInt(e.target.value))}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all font-medium appearance-none bg-white"
              >
                <option value={1}>Lunes</option>
                <option value={2}>Martes</option>
                <option value={3}>Miércoles</option>
                <option value={4}>Jueves</option>
                <option value={5}>Viernes</option>
                <option value={6}>Sábado</option>
                <option value={0}>Domingo</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Turno</label>
              <select 
                value={newCourse.shift}
                onChange={(e) => setNewCourse({...newCourse, shift: e.target.value as any})}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all font-medium appearance-none bg-white"
              >
                <option value="Mañana">Mañana</option>
                <option value="Tarde">Tarde</option>
                <option value="Noche">Noche</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Horario Texto</label>
              <input 
                type="text" 
                required
                placeholder="Ej: Lunes 08:00"
                value={newCourse.schedule}
                onChange={(e) => setNewCourse({...newCourse, schedule: e.target.value})}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all font-medium"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">¿Dividido por Grupos?</label>
              <div className="flex items-center h-[50px]">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    className="sr-only peer"
                    checked={newCourse.isDividedByGroups}
                    onChange={(e) => setNewCourse({...newCourse, isDividedByGroups: e.target.checked})}
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                  <span className="ml-3 text-sm font-bold text-slate-500">{newCourse.isDividedByGroups ? 'Sí' : 'No'}</span>
                </label>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Color Distintivo</label>
            <div className="flex flex-wrap gap-3">
              {['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#64748b'].map(color => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setNewCourse({...newCourse, color})}
                  className={`w-10 h-10 rounded-xl transition-all border-2 ${newCourse.color === color ? 'border-slate-900 scale-110 shadow-lg' : 'border-transparent hover:scale-105'}`}
                  style={{ backgroundColor: color }}
                />
              ))}
              <input 
                type="color" 
                value={newCourse.color}
                onChange={(e) => setNewCourse({...newCourse, color: e.target.value})}
                className="w-10 h-10 rounded-xl border-none p-0 overflow-hidden cursor-pointer"
              />
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button 
              type="button"
              onClick={() => setIsAddCourseModalOpen(false)}
              className="flex-1 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-all"
            >
              Cancelar
            </button>
            <button 
              type="submit"
              className="flex-1 py-3 rounded-xl font-bold bg-primary text-white hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
            >
              {editingCourse ? 'Guardar Cambios' : 'Crear Curso'}
            </button>
          </div>
        </form>
      </Modal>
      {/* Delete Course Confirmation Modal */}
      <AnimatePresence>
        {courseToDelete && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCourseToDelete(null)}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[1000]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-x-4 top-1/2 -translate-y-1/2 md:inset-auto md:left-1/2 md:-translate-x-1/2 w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl z-[1001] p-8 text-center"
            >
              <div className="w-20 h-20 bg-rose-50 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-10 h-10 text-rose-500" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">¿Eliminar Curso?</h2>
              <p className="text-slate-500 font-medium mb-8">Esta acción es irreversible. Se borrarán todos los alumnos, notas y asistencias asociadas a este curso.</p>
              
              <div className="flex gap-4">
                <button 
                  onClick={() => setCourseToDelete(null)}
                  className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={confirmDeleteCourse}
                  className="flex-1 py-4 bg-rose-500 text-white rounded-2xl font-bold hover:bg-rose-600 transition-all shadow-lg shadow-rose-200"
                >
                  Eliminar
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Delete School Confirmation Modal */}
      <AnimatePresence>
        {schoolToDelete && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSchoolToDelete(null)}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[1000]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-x-4 top-1/2 -translate-y-1/2 md:inset-auto md:left-1/2 md:-translate-x-1/2 w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl z-[1001] p-8 text-center"
            >
              <div className="w-20 h-20 bg-rose-50 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-10 h-10 text-rose-500" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">¿Eliminar Colegio?</h2>
              <p className="text-slate-500 font-medium mb-8">Esta acción es irreversible. Se borrarán todos los cursos, alumnos y datos asociados a este colegio.</p>
              
              <div className="flex gap-4">
                <button 
                  onClick={() => setSchoolToDelete(null)}
                  className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={confirmDeleteSchool}
                  className="flex-1 py-4 bg-rose-500 text-white rounded-2xl font-bold hover:bg-rose-600 transition-all shadow-lg shadow-rose-200"
                >
                  Eliminar Colegio
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
