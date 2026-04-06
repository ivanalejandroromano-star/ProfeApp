import React, { useMemo } from 'react';
import { 
  User, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  FileText, 
  TrendingUp,
  Award,
  MessageSquare,
  ChevronRight
} from 'lucide-react';
import { Student, Evaluation, AttendanceRecord, Grade, Observation } from '../types';
import { motion } from 'framer-motion';

interface StudentDetailProps {
  student: Student;
  evaluations: Evaluation[];
  attendance: AttendanceRecord[];
  grades: Record<string, Grade>;
  observations: Observation[];
}

export const StudentDetail: React.FC<StudentDetailProps> = ({ 
  student, 
  evaluations, 
  attendance, 
  grades, 
  observations 
}) => {
  const attendanceStats = useMemo(() => {
    let presents = 0;
    let totalCountedDays = 0;
    let tardies = 0;
    let absences = 0;

    const activeDays = attendance.filter(a => {
      if (a.isHoliday) return false;
      return Object.values(a.records).some(val => val && val !== '');
    });

    activeDays.forEach(record => {
      const status = record.records[student.id];
      if (status && status !== '') {
        totalCountedDays++;
        if (status === 'P') presents++;
        else if (status === 'T') {
          presents++;
          tardies++;
        } else if (status === 'A' || status === 'AJ') {
          absences++;
        }
      }
    });

    const percentage = totalCountedDays > 0 ? (presents / totalCountedDays) * 100 : 0;
    return { percentage, presents, tardies, absences, totalCountedDays };
  }, [attendance, student.id]);

  const averageGrade = useMemo(() => {
    const scores = Object.values(grades as Record<string, Grade>)
      .map(g => g.score)
      .filter((s): s is number => s !== undefined);
    
    if (scores.length === 0) return null;
    return scores.reduce((a, b) => a + b, 0) / scores.length;
  }, [grades]);

  return (
    <div className="space-y-8">
      {/* Header Info */}
      <div className="flex items-center gap-6">
        <div className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center text-primary font-black text-3xl shadow-inner">
          {student.name.charAt(0)}
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-900">{student.name}</h2>
          <div className="flex items-center gap-2 mt-1">
            <span className="px-3 py-1 rounded-full bg-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
              {student.group}
            </span>
            {student.email && (
              <span className="text-xs text-slate-400 font-medium">{student.email}</span>
            )}
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center">
              <Calendar className="w-4 h-4 text-emerald-600" />
            </div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Asistencia</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{attendanceStats.percentage.toFixed(0)}%</span>
            <span className="text-xs font-bold text-slate-400">({attendanceStats.presents}/{attendanceStats.totalCountedDays})</span>
          </div>
        </div>

        <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-amber-600" />
            </div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Promedio</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">
              {averageGrade !== null ? averageGrade.toFixed(1) : '—'}
            </span>
            <span className="text-xs font-bold text-slate-400">Gral.</span>
          </div>
        </div>
      </div>

      {/* Evaluations Section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2">
            <Award className="w-4 h-4 text-primary" />
            Evaluaciones
          </h3>
        </div>
        <div className="space-y-3">
          {evaluations.length === 0 ? (
            <div className="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Sin evaluaciones registradas</p>
            </div>
          ) : (
            evaluations.map(evaluation => {
              const grade = grades[evaluation.id];
              return (
                <div key={evaluation.id} className="flex items-center justify-between p-4 bg-white border border-slate-100 rounded-2xl hover:shadow-md transition-all">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-lg">
                      {evaluation.icon}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">{evaluation.title}</h4>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{evaluation.type}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    {evaluation.type === 'Entrega de Documentación' ? (
                      <div className={`text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full ${
                        grade?.documentationDate ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
                      }`}>
                        {grade?.documentationDate ? 'Entregado' : 'Pendiente'}
                      </div>
                    ) : (
                      <div className="flex flex-col items-end">
                        {evaluation.type === 'Proyecto' && grade?.score === undefined ? (
                          <div className="flex flex-col items-end gap-1">
                            <div className="text-lg font-black text-primary">
                              {Math.round(((grade?.currentStep || 0) / (evaluation.steps?.length || 12)) * 100)}%
                            </div>
                            <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div 
                                className="h-full bg-primary transition-all duration-500"
                                style={{ width: `${Math.round(((grade?.currentStep || 0) / (evaluation.steps?.length || 12)) * 100)}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <div className={`text-lg font-black ${
                            grade?.score === undefined ? 'text-slate-300' :
                            grade.score >= 7 ? 'text-emerald-500' :
                            grade.score >= 4 ? 'text-amber-500' : 'text-rose-500'
                          }`}>
                            {grade?.score !== undefined ? grade.score.toFixed(1) : '—'}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Observations Section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2">
            <Calendar className="w-4 h-4 text-primary" />
            Historial de Asistencia
          </h3>
        </div>
        <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
          {attendance.length === 0 ? (
            <div className="col-span-full text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Sin registros de asistencia</p>
            </div>
          ) : (
            attendance
              .filter(a => !a.isHoliday && a.records[student.id])
              .sort((a, b) => new Date(b.date + 'T12:00:00').getTime() - new Date(a.date + 'T12:00:00').getTime())
              .map(record => {
                const status = record.records[student.id];
                return (
                  <div key={record.date} className="flex flex-col items-center p-2 rounded-xl bg-white border border-slate-100 shadow-sm">
                    <span className="text-[8px] font-bold text-slate-400 uppercase mb-1">
                      {new Date(record.date + 'T12:00:00').toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })}
                    </span>
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black ${
                      status === 'P' ? 'bg-emerald-100 text-emerald-600' :
                      status === 'A' ? 'bg-rose-100 text-rose-600' :
                      status === 'AJ' ? 'bg-amber-100 text-amber-600' :
                      status === 'T' ? 'bg-blue-100 text-blue-600' :
                      'bg-slate-100 text-slate-400'
                    }`}>
                      {status || '—'}
                    </div>
                  </div>
                );
              })
          )}
        </div>
      </div>

      {/* Observations Section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-primary" />
            Observaciones
          </h3>
        </div>
        <div className="space-y-3">
          {observations.length === 0 ? (
            <div className="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Sin observaciones</p>
            </div>
          ) : (
            observations.map(obs => (
              <div key={obs.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-widest ${
                    obs.category === 'Conducta' ? 'bg-rose-100 text-rose-600' :
                    obs.category === 'Académico' ? 'bg-blue-100 text-blue-600' :
                    'bg-slate-200 text-slate-600'
                  }`}>
                    {obs.category}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">{new Date(obs.date + (obs.date.includes('T') ? '' : 'T12:00:00')).toLocaleDateString()}</span>
                </div>
                <p className="text-sm text-slate-600 font-medium leading-relaxed">{obs.text}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
