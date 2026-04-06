import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { School as SchoolIcon, Plus, Loader2, LogOut, Trash2, Edit3 } from 'lucide-react';
import { School, UserProfile } from '../types';
import { Modal } from './Modal';

interface SchoolSelectorProps {
  user: UserProfile;
  schools: School[];
  loading: boolean;
  onSelectSchool: (schoolId: string) => void;
  onAddSchool: (school: Omit<School, 'id' | 'createdAt'>) => Promise<void>;
  onDeleteSchool: (schoolId: string) => Promise<void>;
  onSignOut: () => void;
}

export const SchoolSelector: React.FC<SchoolSelectorProps> = ({ 
  user, 
  schools, 
  loading, 
  onSelectSchool, 
  onAddSchool, 
  onDeleteSchool,
  onSignOut 
}) => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newSchool, setNewSchool] = useState({ name: '', color: '#3b82f6' });
  const [schoolToDelete, setSchoolToDelete] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onAddSchool(newSchool);
    setIsAddModalOpen(false);
    setNewSchool({ name: '', color: '#3b82f6' });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-12">
          <div className="flex items-center gap-4">
            <img src={user.photoURL} alt={user.displayName} className="w-12 h-12 rounded-2xl shadow-sm" />
            <div>
              <h1 className="text-2xl font-bold text-slate-900">¡Hola, {user.displayName.split(' ')[0]}!</h1>
              <p className="text-sm font-medium text-slate-500">Selecciona un colegio para comenzar</p>
            </div>
          </div>
          <button 
            onClick={onSignOut}
            className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-slate-500 hover:text-rose-500 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Cerrar Sesión
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {schools.map((school) => (
            <motion.div
              key={school.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -4 }}
              className="group relative bg-white rounded-[2.5rem] p-8 shadow-sm hover:shadow-xl transition-all border border-slate-100 cursor-pointer"
              onClick={() => onSelectSchool(school.id)}
            >
              <div 
                className="w-16 h-16 rounded-3xl flex items-center justify-center text-white mb-6 shadow-lg shadow-current/20"
                style={{ backgroundColor: school.color }}
              >
                <SchoolIcon className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2 group-hover:text-primary transition-colors">{school.name}</h3>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Entrar al sistema</p>
              
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setSchoolToDelete(school.id);
                }}
                className="absolute top-6 right-6 p-2 text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </motion.div>
          ))}

          <motion.button
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={() => setIsAddModalOpen(true)}
            className="flex flex-col items-center justify-center bg-slate-50 border-2 border-dashed border-slate-200 rounded-[2.5rem] p-8 hover:border-primary hover:bg-white transition-all group"
          >
            <div className="w-16 h-16 rounded-3xl bg-white flex items-center justify-center text-slate-400 group-hover:text-primary shadow-sm mb-6 transition-colors">
              <Plus className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-400 group-hover:text-primary transition-colors">Nuevo Colegio</h3>
          </motion.button>
        </div>
      </div>

      <Modal 
        isOpen={isAddModalOpen} 
        onClose={() => setIsAddModalOpen(false)} 
        title="Agregar Colegio"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Nombre del Colegio</label>
            <input 
              type="text" 
              required
              placeholder="Ej: Colegio San José"
              value={newSchool.name}
              onChange={(e) => setNewSchool({...newSchool, name: e.target.value})}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all font-medium"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Color Distintivo</label>
            <div className="flex flex-wrap gap-3">
              {['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#64748b'].map(color => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setNewSchool({...newSchool, color})}
                  className={`w-10 h-10 rounded-xl transition-all border-2 ${newSchool.color === color ? 'border-slate-900 scale-110 shadow-lg' : 'border-transparent hover:scale-105'}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button 
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="flex-1 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-all"
            >
              Cancelar
            </button>
            <button 
              type="submit"
              className="flex-1 py-3 rounded-xl font-bold bg-primary text-white hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
            >
              Crear Colegio
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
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
              <p className="text-slate-500 font-medium mb-8">Se borrarán todos los cursos, alumnos y notas de este colegio. Esta acción es irreversible.</p>
              
              <div className="flex gap-4">
                <button 
                  onClick={() => setSchoolToDelete(null)}
                  className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={async () => {
                    await onDeleteSchool(schoolToDelete);
                    setSchoolToDelete(null);
                  }}
                  className="flex-1 py-4 bg-rose-500 text-white rounded-2xl font-bold hover:bg-rose-600 transition-all shadow-lg shadow-rose-200"
                >
                  Eliminar
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
