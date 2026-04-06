import React from 'react';
import { motion } from 'framer-motion';
import { LogIn, GraduationCap } from 'lucide-react';
import { loginWithGoogle } from '../firebase';

export const Auth: React.FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white rounded-3xl shadow-xl p-8 text-center border border-slate-100"
      >
        <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <GraduationCap className="w-10 h-10 text-primary" />
        </div>
        
        <h1 className="text-3xl font-bold mb-2">ProfeApp</h1>
        <p className="text-slate-500 mb-8">
          Tu registro pedagógico digital: asistencias, notas y evaluaciones, siempre contigo.
        </p>

        <button
          onClick={loginWithGoogle}
          className="w-full flex items-center justify-center gap-3 bg-slate-900 text-white py-4 px-6 rounded-2xl font-semibold hover:bg-slate-800 transition-all active:scale-[0.98] shadow-lg shadow-slate-200"
        >
          <LogIn className="w-5 h-5" />
          Iniciar con Google
        </button>

        <p className="mt-8 text-xs text-slate-400">
          Al iniciar sesión, aceptas los términos de uso y privacidad.
        </p>
      </motion.div>
    </div>
  );
};
