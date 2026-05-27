import React, { createContext, useContext, useState, ReactNode } from 'react';

interface TNAState {
  vision: string;
  directions: any[];
  selectedDirection: any | null;
  selectedCourseTitle: string | null;
  courseDesign: any | null;
  selectedBatchCourses: string[];
  courseDeptMap: Record<string, string>;
  designCache: Record<string, any>;
}

interface TNAContextType extends TNAState {
  setVision: (v: string) => void;
  setDirections: (d: any[]) => void;
  setSelectedDirection: (d: any | null) => void;
  setSelectedCourseTitle: (t: string | null) => void;
  setCourseDesign: (d: any | null) => void;
  setSelectedBatchCourses: (c: string[] | ((prev: string[]) => string[])) => void;
  setCourseDeptMap: (m: Record<string, string> | ((prev: Record<string, string>) => Record<string, string>)) => void;
  setDesignCache: (c: Record<string, any> | ((prev: Record<string, any>) => Record<string, any>)) => void;
  resetTNA: () => void;
}

const TNAContext = createContext<TNAContextType | undefined>(undefined);

export const TNAProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [vision, setVision] = useState('');
  const [directions, setDirections] = useState<any[]>([]);
  const [selectedDirection, setSelectedDirection] = useState<any | null>(null);
  const [selectedCourseTitle, setSelectedCourseTitle] = useState<string | null>(null);
  const [courseDesign, setCourseDesign] = useState<any | null>(null);
  const [selectedBatchCourses, setSelectedBatchCourses] = useState<string[]>([]);
  const [courseDeptMap, setCourseDeptMap] = useState<Record<string, string>>({});
  const [designCache, setDesignCache] = useState<Record<string, any>>({});

  const resetTNA = () => {
    setVision('');
    setDirections([]);
    setSelectedDirection(null);
    setSelectedCourseTitle(null);
    setCourseDesign(null);
    setSelectedBatchCourses([]);
    setCourseDeptMap({});
    setDesignCache({});
  };

  return (
    <TNAContext.Provider value={{
      vision, setVision,
      directions, setDirections,
      selectedDirection, setSelectedDirection,
      selectedCourseTitle, setSelectedCourseTitle,
      courseDesign, setCourseDesign,
      selectedBatchCourses, setSelectedBatchCourses,
      courseDeptMap, setCourseDeptMap,
      designCache, setDesignCache,
      resetTNA
    }}>
      {children}
    </TNAContext.Provider>
  );
};

export const useTNA = () => {
  const context = useContext(TNAContext);
  if (context === undefined) {
    throw new Error('useTNA must be used within a TNAProvider');
  }
  return context;
};
