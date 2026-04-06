import { useState, useEffect } from 'react';
import { collection, onSnapshot, query, orderBy, doc, setDoc, updateDoc, deleteDoc, addDoc, serverTimestamp, writeBatch, deleteField } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { Course, Student, Evaluation, AttendanceRecord, Grade, Observation, School } from '../types';
import { SEED_DATA } from '../lib/seedData';

export const useSchoolsData = () => {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const userId = auth.currentUser?.uid;

  useEffect(() => {
    if (!userId) return;

    const schoolsRef = collection(db, 'users', userId, 'schools');
    const q = query(schoolsRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const schoolsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as School));
      setSchools(schoolsData);
      setLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, `users/${userId}/schools`);
      setError(err.message);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userId]);

  const addSchool = async (school: Omit<School, 'id' | 'createdAt'>) => {
    if (!userId) return;
    try {
      const schoolsRef = collection(db, 'users', userId, 'schools');
      await addDoc(schoolsRef, { ...school, createdAt: new Date().toISOString() });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${userId}/schools`);
    }
  };

  const updateSchool = async (schoolId: string, data: Partial<School>) => {
    if (!userId) return;
    try {
      const schoolRef = doc(db, 'users', userId, 'schools', schoolId);
      await updateDoc(schoolRef, data);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}/schools/${schoolId}`);
    }
  };

  const deleteSchool = async (schoolId: string) => {
    if (!userId) return;
    try {
      const schoolRef = doc(db, 'users', userId, 'schools', schoolId);
      await deleteDoc(schoolRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${userId}/schools/${schoolId}`);
    }
  };

  return { schools, loading, error, addSchool, updateSchool, deleteSchool };
};

export const useEduData = (schoolId: string | null) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const userId = auth.currentUser?.uid;

  useEffect(() => {
    if (!userId || !schoolId) {
      setCourses([]);
      setLoading(false);
      return;
    }

    const coursesRef = collection(db, 'users', userId, 'schools', schoolId, 'courses');
    const q = query(coursesRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const coursesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Course));
      setCourses(coursesData);
      setLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, `users/${userId}/schools/${schoolId}/courses`);
      setError(err.message);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userId, schoolId]);

  const seedInitialData = async () => {
    if (!userId || !schoolId) return;
    setLoading(true);
    try {
      const batch = writeBatch(db);

      for (const [cId, cData] of Object.entries(SEED_DATA.cursos)) {
        const courseRef = doc(collection(db, 'users', userId, 'schools', schoolId, 'courses'));
        batch.set(courseRef, {
          name: cData.name,
          color: cData.color,
          schedule: cData.schedule,
          shift: cData.shift,
          dayOfWeek: cData.dayOfWeek,
          isDividedByGroups: cData.isDividedByGroups,
          createdAt: new Date().toISOString()
        });

        // Add students
        for (const [gId, gData] of Object.entries(cData.grupos)) {
          for (const studentName of gData.alumnos) {
            const studentRef = doc(collection(db, 'users', userId, 'schools', schoolId, 'courses', courseRef.id, 'students'));
            batch.set(studentRef, {
              name: studentName,
              group: gId,
              email: ''
            });
          }
        }

        // Add evaluations
        for (const evalData of SEED_DATA.evaluaciones) {
          const evalRef = doc(collection(db, 'users', userId, 'schools', schoolId, 'courses', courseRef.id, 'evaluations'));
          batch.set(evalRef, evalData);
        }
      }

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${userId}/schools/${schoolId}/seed`);
    } finally {
      setLoading(false);
    }
  };

  // Course CRUD
  const addCourse = async (course: Omit<Course, 'id' | 'createdAt'>) => {
    if (!userId || !schoolId) return;
    try {
      const coursesRef = collection(db, 'users', userId, 'schools', schoolId, 'courses');
      await addDoc(coursesRef, { ...course, createdAt: new Date().toISOString() });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${userId}/schools/${schoolId}/courses`);
    }
  };

  const updateCourse = async (courseId: string, data: Partial<Course>) => {
    if (!userId || !schoolId) return;
    try {
      const courseRef = doc(db, 'users', userId, 'schools', schoolId, 'courses', courseId);
      await updateDoc(courseRef, data);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}/schools/${schoolId}/courses/${courseId}`);
    }
  };

  const deleteCourse = async (courseId: string) => {
    if (!userId || !schoolId) return;
    try {
      const courseRef = doc(db, 'users', userId, 'schools', schoolId, 'courses', courseId);
      await deleteDoc(courseRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${userId}/schools/${schoolId}/courses/${courseId}`);
    }
  };

  return {
    courses,
    loading,
    error,
    addCourse,
    updateCourse,
    deleteCourse,
    seedInitialData
  };
};

export const useAllStudentsCount = (schoolId: string | null, courses: Course[]) => {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const userId = auth.currentUser?.uid;
  const coursesIds = courses.map(c => c.id).join(',');

  useEffect(() => {
    if (!userId || !schoolId || courses.length === 0) {
      setCounts({});
      return;
    }

    const unsubs = courses.map(course => {
      const studentsRef = collection(db, 'users', userId, 'schools', schoolId, 'courses', course.id, 'students');
      return onSnapshot(studentsRef, (snap) => {
        setCounts(prev => ({ ...prev, [course.id]: snap.size }));
      });
    });

    return () => unsubs.forEach(unsub => unsub());
  }, [userId, schoolId, coursesIds]);

  const totalCount = Object.values(counts).reduce((a: number, b: number) => a + b, 0);
  return { counts, totalCount };
};

export const useCourseData = (schoolId: string | null, courseId: string | null) => {
  const [course, setCourse] = useState<Course | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [grades, setGrades] = useState<Record<string, Record<string, Grade>>>({}); // studentId -> evaluationId -> Grade
  const [observations, setObservations] = useState<Record<string, Observation[]>>({}); // studentId -> Observation[]
  const [loading, setLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const userId = auth.currentUser?.uid;

  useEffect(() => {
    // Clear state when IDs change to prevent showing stale data from previous course
    setCourse(null);
    setStudents([]);
    setEvaluations([]);
    setAttendance([]);
    setGrades({});
    setObservations({});

    if (!userId || !schoolId || !courseId) {
      setLoading(false);
      return;
    }
    setLoading(true);

    const courseRef = doc(db, 'users', userId, 'schools', schoolId, 'courses', courseId);
    const unsubCourse = onSnapshot(courseRef, (doc) => {
      if (doc.exists()) {
        setCourse({ id: doc.id, ...doc.data() } as Course);
      }
    });

    const studentsRef = collection(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'students');
    const evalsRef = collection(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'evaluations');
    const attRef = collection(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'attendance');

    const unsubStudents = onSnapshot(studentsRef, (snap) => {
      const studentsData = snap.docs.map(d => ({ id: d.id, ...d.data() } as Student));
      setStudents(studentsData);
    });

    const unsubEvals = onSnapshot(evalsRef, (snap) => {
      setEvaluations(snap.docs.map(d => ({ id: d.id, ...d.data() } as Evaluation)));
    });

    const unsubAtt = onSnapshot(attRef, (snap) => {
      setAttendance(snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as AttendanceRecord)));
      setLoading(false);
    });

    return () => {
      unsubCourse();
      unsubStudents();
      unsubEvals();
      unsubAtt();
    };
  }, [userId, schoolId, courseId]);

  useEffect(() => {
    if (!userId || !schoolId || !courseId || !students.length) return;

    const unsubs: (() => void)[] = [];

    students.forEach(student => {
      const obsRef = collection(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'students', student.id, 'observations');
      const unsubObs = onSnapshot(obsRef, (obsSnap) => {
        setObservations(prev => ({
          ...prev,
          [student.id]: obsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Observation))
        }));
      });
      unsubs.push(unsubObs);

      const gradesRef = collection(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'students', student.id, 'grades');
      const unsubGrades = onSnapshot(gradesRef, (gradesSnap) => {
        const studentGrades: Record<string, Grade> = {};
        gradesSnap.docs.forEach(d => {
          studentGrades[d.id] = { ...d.data() } as Grade;
        });
        setGrades(prev => ({
          ...prev,
          [student.id]: studentGrades
        }));
      });
      unsubs.push(unsubGrades);
    });

    return () => unsubs.forEach(unsub => unsub());
  }, [userId, schoolId, courseId, students]);

  const addStudent = async (student: Omit<Student, 'id'>) => {
    if (!userId || !schoolId || !courseId) return;
    setIsProcessing(true);
    try {
      const ref = collection(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'students');
      await addDoc(ref, student);
    } finally {
      setIsProcessing(false);
    }
  };

  const addStudentsBatch = async (studentsList: Omit<Student, 'id'>[]) => {
    if (!userId || !schoolId || !courseId) return;
    setIsProcessing(true);
    try {
      const batch = writeBatch(db);
      const studentsRef = collection(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'students');
      
      studentsList.forEach(student => {
        const studentDoc = doc(studentsRef);
        batch.set(studentDoc, student);
      });
      
      await batch.commit();
    } finally {
      setIsProcessing(false);
    }
  };

  const addEvaluation = async (evaluation: Omit<Evaluation, 'id'>) => {
    if (!userId || !schoolId || !courseId) return null;
    setIsProcessing(true);
    try {
      const ref = collection(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'evaluations');
      const docRef = await addDoc(ref, evaluation);
      return docRef.id;
    } finally {
      setIsProcessing(false);
    }
  };

  const saveAttendance = async (date: string, records: Record<string, string>, isHoliday: boolean = false) => {
    if (!userId || !schoolId || !courseId) return;
    setIsProcessing(true);
    try {
      const ref = doc(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'attendance', date);
      await setDoc(ref, { date, records, isHoliday });
    } finally {
      setIsProcessing(false);
    }
  };

  const updateGrade = async (studentId: string, evaluationId: string, data: Partial<Grade>) => {
    if (!userId || !schoolId || !courseId) return;
    
    // Clean data: replace undefined with deleteField() for Firestore
    const cleanedData: any = {};
    Object.entries(data).forEach(([key, value]) => {
      if (value === undefined) {
        cleanedData[key] = deleteField();
      } else if (key === 'scores' && value && typeof value === 'object') {
        // Special handling for scores map
        const cleanScores: Record<string, any> = {};
        Object.entries(value as Record<string, any>).forEach(([sKey, sValue]) => {
          if (sKey && sKey.trim()) {
            cleanScores[sKey] = sValue === undefined ? deleteField() : sValue;
          }
        });
        cleanedData.scores = cleanScores;
      } else {
        cleanedData[key] = value;
      }
    });

    const ref = doc(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'students', studentId, 'grades', evaluationId);
    await setDoc(ref, { ...cleanedData, studentId, evaluationId, updatedAt: new Date().toISOString() }, { merge: true });
  };

  const addObservation = async (studentId: string, observation: Omit<Observation, 'id'>) => {
    if (!userId || !schoolId || !courseId) return;
    setIsProcessing(true);
    try {
      const ref = collection(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'students', studentId, 'observations');
      await addDoc(ref, observation);
    } finally {
      setIsProcessing(false);
    }
  };

  const deleteObservation = async (studentId: string, obsId: string) => {
    if (!userId || !schoolId || !courseId) return;
    setIsProcessing(true);
    try {
      const ref = doc(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'students', studentId, 'observations', obsId);
      await deleteDoc(ref);
    } finally {
      setIsProcessing(false);
    }
  };

  const updateObservation = async (studentId: string, obsId: string, data: Partial<Observation>) => {
    if (!userId || !schoolId || !courseId) return;
    setIsProcessing(true);
    try {
      const ref = doc(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'students', studentId, 'observations', obsId);
      await updateDoc(ref, data);
    } finally {
      setIsProcessing(false);
    }
  };

  const updateStudent = async (studentId: string, data: Partial<Student>) => {
    if (!userId || !schoolId || !courseId) return;
    setIsProcessing(true);
    try {
      const ref = doc(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'students', studentId);
      await updateDoc(ref, data);
    } finally {
      setIsProcessing(false);
    }
  };

  const deleteStudent = async (studentId: string) => {
    if (!userId || !schoolId || !courseId) return;
    setIsProcessing(true);
    try {
      const ref = doc(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'students', studentId);
      await deleteDoc(ref);
    } finally {
      setIsProcessing(false);
    }
  };

  const updateEvaluation = async (evaluationId: string, data: Partial<Evaluation>) => {
    if (!userId || !schoolId || !courseId) return;
    setIsProcessing(true);
    try {
      const ref = doc(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'evaluations', evaluationId);
      await updateDoc(ref, data);
    } finally {
      setIsProcessing(false);
    }
  };

  const updateCourse = async (courseId: string, data: Partial<Course>) => {
    if (!userId || !schoolId) return;
    setIsProcessing(true);
    try {
      const ref = doc(db, 'users', userId, 'schools', schoolId, 'courses', courseId);
      await updateDoc(ref, data);
    } finally {
      setIsProcessing(false);
    }
  };

  const deleteEvaluation = async (evaluationId: string) => {
    if (!userId || !schoolId || !courseId) return;
    setIsProcessing(true);
    try {
      const ref = doc(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'evaluations', evaluationId);
      await deleteDoc(ref);
    } finally {
      setIsProcessing(false);
    }
  };

  return { course, students, evaluations, attendance, grades, observations, loading, isProcessing, setIsProcessing, addStudent, addStudentsBatch, updateStudent, deleteStudent, addEvaluation, updateEvaluation, deleteEvaluation, saveAttendance, updateGrade, addObservation, deleteObservation, updateObservation, updateCourse };
};

export const addEvaluationToCourse = async (schoolId: string, courseId: string, evaluation: Omit<Evaluation, 'id'>) => {
  const userId = auth.currentUser?.uid;
  if (!userId) return;
  const ref = collection(db, 'users', userId, 'schools', schoolId, 'courses', courseId, 'evaluations');
  await addDoc(ref, evaluation);
};
