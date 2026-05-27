import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './components/AuthContext';
import { TNAProvider } from './contexts/TNAContext';
import { InstructorProvider } from './contexts/InstructorContext';
import { Navbar } from './components/layout/Navbar';
import { Dashboard } from './pages/Dashboard';
import { TNAPage } from './pages/TNAPage';
import { Courses } from './pages/Courses';
import { Profile } from './pages/Profile';
import { CompetencyAnalysis } from './pages/CompetencyAnalysis';
import { AdminPanel } from './pages/AdminPanel';
import { InstructorDatabase } from './pages/InstructorDatabase';
import { SignIn } from './pages/SignIn';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) return <div className="flex h-screen items-center justify-center">載入中...</div>;
  if (!user) return <Navigate to="/signin" />;
  
  return <>{children}</>;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-slate-50 font-sans">
          <Routes>
            <Route path="/signin" element={<SignIn />} />
            <Route path="/*" element={
              <ProtectedRoute>
                <div className="flex flex-col min-h-screen">
                  <Navbar />
                  <main className="flex-1 container mx-auto px-4 py-8">
                    <InstructorProvider>
                      <TNAProvider>
                        <Routes>
                          <Route path="/" element={<Dashboard />} />
                          <Route path="/tna" element={<TNAPage />} />
                          <Route path="/courses" element={<Courses />} />
                          <Route path="/instructors" element={<InstructorDatabase />} />
                          <Route path="/analysis" element={<CompetencyAnalysis />} />
                          <Route path="/profile" element={<Profile />} />
                          <Route path="/admin" element={<AdminPanel />} />
                        </Routes>
                      </TNAProvider>
                    </InstructorProvider>
                  </main>
                </div>
              </ProtectedRoute>
            } />
          </Routes>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
