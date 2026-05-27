import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Instructor } from '../types';

interface InstructorContextType {
  instructors: Instructor[];
  addInstructor: (instructor: Omit<Instructor, 'id' | 'createdAt'>) => void;
  updateInstructor: (id: string, instructor: Partial<Instructor>) => void;
  deleteInstructor: (id: string) => void;
}

const InstructorContext = createContext<InstructorContextType | undefined>(undefined);

const STORAGE_KEY = 'edutrain_instructors';

const DEFAULT_INSTRUCTORS: Instructor[] = [
  {
    id: 'inst-1',
    name: '林大衛',
    type: 'INTERNAL',
    expertise: ['領導力', '溝通技巧'],
    experience: '10年內部培訓經驗',
    email: 'david.lin@company.com',
    createdAt: new Date().toISOString(),
    rating: 4.8
  },
  {
    id: 'inst-2',
    name: '陳小美',
    type: 'EXTERNAL',
    expertise: ['數位行銷', 'SEO'],
    experience: '知名行銷公司顧問',
    email: 'mei@marketing.com',
    createdAt: new Date().toISOString(),
    rating: 4.5
  },
  {
    id: 'inst-3',
    name: '台灣軟體學院',
    type: 'INSTITUTION',
    expertise: ['軟體開發', '雲端架構'],
    contact: '服務窗口 王小姐',
    email: 'service@tsa.org.tw',
    createdAt: new Date().toISOString(),
    rating: 4.2
  }
];

export const InstructorProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [instructors, setInstructors] = useState<Instructor[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_INSTRUCTORS;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(instructors));
  }, [instructors]);

  const addInstructor = (newInst: Omit<Instructor, 'id' | 'createdAt'>) => {
    const instructor: Instructor = {
      ...newInst,
      id: `inst-${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    setInstructors(prev => [...prev, instructor]);
  };

  const updateInstructor = (id: string, updates: Partial<Instructor>) => {
    setInstructors(prev => prev.map(inst => inst.id === id ? { ...inst, ...updates } : inst));
  };

  const deleteInstructor = (id: string) => {
    setInstructors(prev => prev.filter(inst => inst.id !== id));
  };

  return (
    <InstructorContext.Provider value={{
      instructors,
      addInstructor,
      updateInstructor,
      deleteInstructor
    }}>
      {children}
    </InstructorContext.Provider>
  );
};

export const useInstructors = () => {
  const context = useContext(InstructorContext);
  if (context === undefined) {
    throw new Error('useInstructors must be used within an InstructorProvider');
  }
  return context;
};
