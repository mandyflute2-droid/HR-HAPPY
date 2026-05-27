import React, { useEffect, useState, useMemo } from 'react';
import { useAuth } from '../components/AuthContext';
import { collection, query, getDocs, orderBy, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Course, CourseStatus } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BookOpen, 
  CheckCircle2, 
  Clock,
  ChevronDown,
  Target,
  FileText,
  Filter,
  Search,
  TrendingUp,
  AlertCircle,
  SkipForward,
  Calendar,
  Send,
  Check
} from 'lucide-react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  Tooltip, 
  Legend
} from 'recharts';

export const Dashboard: React.FC = () => {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<CourseStatus | 'ALL'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const cQuery = query(collection(db, 'courses'), orderBy('createdAt', 'desc'));
        const cSnap = await getDocs(cQuery);
        const coursesData = cSnap.docs.map(d => ({ id: d.id, ...d.data() } as Course));
        setCourses(coursesData);
      } catch (error) {
        console.error("Dashboard data fetch error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [profile]);

  const normalizedCourses = useMemo(() => {
    return courses.map(c => {
      const status = c.status || 'PLANNING';
      let normalized: CourseStatus = 'PLANNING';
      
      // Standardize status
      if (status === 'PUBLISHED' || status === ('OPEN' as any)) normalized = 'PUBLISHED';
      else if (status === 'SKIPPED' || status === ('DISMISSED' as any)) normalized = 'SKIPPED';
      else if (status === 'APPROVED') normalized = 'APPROVED';
      else if (status === 'PLANNED') normalized = 'PLANNED';
      else normalized = 'PLANNING';

      // Aggregate design fields for display (checking both root and tnaDesign)
      const design = c.tnaDesign || {};

      return { 
        ...c, 
        normalizedStatus: normalized,
        displayGoals: (c.goals || design.goals || design.objectives || '尚未定義課程目標').toString(),
        displayOutline: (c.outline || design.outline || design.content || '尚未規劃課程大綱').toString(),
        displayMethods: (c.methods || design.methods || design.deliveryType || '待定').toString(),
        displayDuration: (c.duration || design.duration || c.duration || '待確認').toString(),
        displayEvaluation: (c.evaluation || design.evaluation || '尚未規劃評估方式').toString(),
        displayResults: (c.expectedResults || design.expectedResults || '').toString(),
        lastModified: c.updatedAt || c.createdAt || new Date().toISOString()
      };
    }).sort((a, b) => {
      const dateA = new Date(a.lastModified).getTime();
      const dateB = new Date(b.lastModified).getTime();
      return dateB - dateA; // Newest first
    });
  }, [courses]);

  const stats = useMemo(() => {
    const counts = {
      PLANNING: normalizedCourses.filter(c => c.normalizedStatus === 'PLANNING').length,
      PLANNED: normalizedCourses.filter(c => c.normalizedStatus === 'PLANNED').length,
      APPROVED: normalizedCourses.filter(c => c.normalizedStatus === 'APPROVED').length,
      SKIPPED: normalizedCourses.filter(c => c.normalizedStatus === 'SKIPPED').length,
      PUBLISHED: normalizedCourses.filter(c => c.normalizedStatus === 'PUBLISHED').length,
    };
    
    return [
      { label: '規劃中', value: counts.PLANNING, icon: Clock, color: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-100', status: 'PLANNING' },
      { label: '完成規劃', value: counts.PLANNED, icon: FileText, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-100', status: 'PLANNED' },
      { label: '簽核完成', value: counts.APPROVED, icon: CheckCircle2, color: 'text-indigo-600', bg: 'bg-indigo-50', border: 'border-indigo-100', status: 'APPROVED' },
      { label: '已略過', value: counts.SKIPPED, icon: SkipForward, color: 'text-slate-600', bg: 'bg-slate-50', border: 'border-slate-100', status: 'SKIPPED' },
      { label: '已發佈', value: counts.PUBLISHED, icon: Send, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-100', status: 'PUBLISHED' },
    ];
  }, [normalizedCourses]);

  const chartData = useMemo(() => {
    return stats.map(s => ({
      name: s.label,
      value: s.value,
      color: s.color.replace('text-', '')
    })).filter(d => d.value > 0);
  }, [stats]);

  const filteredCourses = useMemo(() => {
    return normalizedCourses.filter(c => {
      const matchesStatus = statusFilter === 'ALL' || c.normalizedStatus === statusFilter;
      const title = c.title || '';
      const dept = c.department || '';
      const matchesSearch = title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                           dept.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [normalizedCourses, statusFilter, searchTerm]);

  const toggleExpand = (id: string) => {
    setExpandedCourseId(prev => prev === id ? null : id);
  };

  const COLORS = {
    'orange-600': '#ea580c',
    'blue-600': '#2563eb',
    'indigo-600': '#4f46e5',
    'slate-600': '#475569',
    'emerald-600': '#059669',
    'pink-600': '#db2777',
  };

  if (loading) return <div className="flex justify-center py-20 font-black text-slate-400">載入中...</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-10 pb-16">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-100 pb-8">
        <div>
          <div className="flex items-center gap-2 text-blue-600 font-bold text-xs uppercase tracking-[0.2em] mb-2">
            <Target size={14} />
            <span>Academic Year 2026</span>
          </div>
          <h1 className="text-4xl font-black text-slate-900 leading-tight">
            學年課程設計<span className="text-blue-600">儀表板</span>
          </h1>
          <p className="text-slate-500 mt-2 font-medium">檢視當前 TNA 課程規劃、進度比例與各階段簽核狀態</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Action buttons removed as requested */}
        </div>
      </header>

      {/* Stats Summary - Technical Grid Pattern */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5">
        {stats.map((stat, idx) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="group relative"
          >
            <button
              onClick={() => setStatusFilter(stat.status as CourseStatus)}
              className={`w-full p-6 rounded-[2rem] border transition-all text-left relative overflow-hidden bg-white ${statusFilter === stat.status ? 'border-blue-500 ring-4 ring-blue-50/50 shadow-lg' : 'border-slate-200 hover:border-blue-300 hover:shadow-xl hover:-translate-y-1'}`}
            >
              <div className={`p-2.5 w-12 h-12 rounded-2xl mb-4 flex items-center justify-center transition-all ${stat.bg} ${stat.color} group-hover:scale-110 shadow-sm`}>
                <stat.icon size={24} />
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{stat.label}</p>
                <div className="flex items-baseline gap-2">
                  <p className={`text-3xl font-black text-slate-900`}>{stat.value}</p>
                  <span className="text-[10px] font-bold text-slate-400">課程</span>
                </div>
              </div>
              
              {/* Subtle background decoration */}
              <div className={`absolute -bottom-2 -right-2 opacity-5 ${stat.color}`}>
                <stat.icon size={80} strokeWidth={1} />
              </div>
            </button>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Progress Proportion Chart - Left Rail Style */}
        <section className="lg:col-span-4 bg-slate-900 p-8 rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden flex flex-col">
          <div className="relative z-10">
            <h3 className="font-bold text-white text-xl flex items-center gap-2">
              <TrendingUp size={20} className="text-blue-400" />
              課程階段分布
            </h3>
            <p className="text-xs text-slate-400 mt-1">目前全體課程之漏斗轉化進度</p>
          </div>
          
          <div className="w-full h-64 my-6 relative z-10 flex items-center justify-center">
            <div className="w-[280px] h-[280px] relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={85}
                    paddingAngle={8}
                    dataKey="value"
                    stroke="none"
                  >
                    {chartData.map((entry: any, index) => (
                      <Cell key={`cell-${index}`} fill={(COLORS as any)[entry.color] || '#ddd'} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1e293b', 
                      borderRadius: '16px', 
                      border: '1px solid rgba(255,255,255,0.1)', 
                      boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                      color: '#fff'
                    }}
                    itemStyle={{ fontWeight: 'bold', fontSize: '12px', color: '#fff' }}
                  />
                </PieChart>
              </ResponsiveContainer>
              
              {/* Center Label */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-3xl font-black">{courses.length}</span>
                <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest">總計畫數</span>
              </div>
            </div>
          </div>

          <div className="space-y-4 relative z-10">
            <div className="p-5 bg-white/5 rounded-3xl border border-white/10 backdrop-blur-sm">
              <div className="flex justify-between items-end mb-2">
                 <p className="text-xs font-bold text-slate-300">總體發佈與簽核進度</p>
                 <p className="text-2xl font-black text-blue-400">
                  {courses.length > 0 ? Math.round(((courses.filter(c => c.status === 'PUBLISHED' || c.status === 'APPROVED').length) / courses.length) * 100) : 0}%
                 </p>
              </div>
              <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${courses.length > 0 ? Math.round(((courses.filter(c => c.status === 'PUBLISHED' || c.status === 'APPROVED').length) / courses.length) * 100) : 0}%` }}
                  className="h-full bg-blue-500 rounded-full"
                />
              </div>
            </div>
          </div>

          {/* Background Decorative Element */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl -mr-32 -mt-32" />
        </section>

        {/* Course Filterable List - Main Content Area */}
        <section className="lg:col-span-8 bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-8 border-b border-slate-100 bg-slate-50/50">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-200">
                  <BookOpen size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-xl tracking-tight">專案設計詳情</h3>
                  <p className="text-xs text-slate-500 font-medium tracking-wide">
                    {statusFilter === 'ALL' ? '目前顯示學年度所有課程' : `目前僅顯示：${stats.find(s => s.status === (statusFilter as any))?.label}`}
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-2 p-1.5 bg-white rounded-2xl border border-slate-200 shadow-inner overflow-x-auto no-scrollbar">
                <button 
                  onClick={() => setStatusFilter('ALL')}
                  className={`px-4 py-2 text-xs font-black rounded-xl transition-all whitespace-nowrap ${statusFilter === 'ALL' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  全部
                </button>
                {['PLANNING', 'PLANNED', 'APPROVED', 'PUBLISHED', 'SKIPPED'].map(st => (
                  <button 
                    key={st}
                    onClick={() => setStatusFilter(st as any)}
                    className={`px-4 py-2 text-xs font-black rounded-xl transition-all whitespace-nowrap ${statusFilter === st ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
                  >
                    {stats.find(s => s.status === st)?.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8 relative group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors" size={18} />
              <input 
                type="text" 
                placeholder="搜尋課程名稱、部門、職能關鍵字..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-4 bg-white border border-slate-200 rounded-[1.25rem] outline-none ring-offset-2 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-medium placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[700px] scrollbar-thin scrollbar-thumb-slate-200">
            <div className="divide-y divide-slate-100">
              {filteredCourses.length > 0 ? filteredCourses.map((course, idx) => {
                const currentStat = stats.find(s => s.status === course.normalizedStatus) || stats[0];
                const isExpanded = expandedCourseId === course.id;

                return (
                  <motion.div 
                    key={course.id} 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className={`transition-all duration-500 relative ${isExpanded ? 'bg-slate-50/80' : 'hover:bg-blue-50/20 group'}`}
                  >
                    {isExpanded && <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-blue-600 rounded-e-full" />}
                    
                    <button 
                      onClick={() => toggleExpand(course.id)}
                      className="w-full text-left p-8 focus:outline-none"
                    >
                      <div className="flex items-center justify-between gap-6">
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-3 mb-3">
                            <span className={`text-[10px] font-black px-2.5 py-1 rounded-lg border uppercase tracking-wider ${currentStat.border} ${currentStat.bg} ${currentStat.color}`}>
                              {currentStat.label}
                            </span>
                            <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-lg">
                              <Filter size={10}/> {course.department}
                            </span>
                          </div>
                          
                          <h4 className={`text-xl font-bold transition-colors tracking-tight ${isExpanded ? 'text-blue-600' : 'text-slate-900 group-hover:text-blue-600'} truncate`}>
                            {course.title}
                          </h4>
                          
                          <div className="flex items-center gap-6 mt-4 opacity-70 group-hover:opacity-100 transition-opacity">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                              <Clock size={14} className="text-blue-500"/> 
                              <span>{course.displayDuration}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                              <Calendar size={14} className="text-blue-500" /> 
                              <span>更新於 {new Date(course.lastModified).toLocaleDateString()}</span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-4 shrink-0">
                          {course.status === 'PUBLISHED' && (
                            <motion.div 
                              initial={{ scale: 0 }} animate={{ scale: 1 }}
                              className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm"
                            >
                               <CheckCircle2 size={18} />
                            </motion.div>
                          )}
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border transition-all duration-300 ${isExpanded ? 'bg-blue-600 border-blue-600 text-white rotate-180 shadow-lg' : 'bg-white border-slate-200 text-slate-300 group-hover:border-blue-300 group-hover:text-blue-500 shadow-sm'}`}>
                            <ChevronDown size={22} />
                          </div>
                        </div>
                      </div>
                    </button>

                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="px-8 pb-10">
                            {course.tnaDesign || (course.displayGoals && course.displayGoals !== '尚未定義課程目標') ? (
                              <div className="bg-white rounded-[2rem] p-4 sm:p-10 border border-blue-100 shadow-2xl space-y-10">
                                <div className="grid grid-cols-1 xl:grid-cols-5 gap-12">
                                  <div className="xl:col-span-3 space-y-10">
                                    <div className="relative pl-6 border-l-2 border-blue-500/30">
                                      <h5 className="text-[11px] font-black text-blue-600 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                                        <div className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                                        課程目標 (Learning Objectives)
                                      </h5>
                                      <div className="text-base text-slate-700 space-y-3 font-medium leading-relaxed">
                                        {course.displayGoals.split('\n').filter(l => l.trim()).map((line: string, i: number) => {
                                          const cleanLine = line.replace(/^[•\-\d\.]+\s*/, '').trim();
                                          if (!cleanLine) return null;
                                          return (
                                            <p key={i} className="flex items-start gap-4 group/goal">
                                              <span className="w-2 h-2 rounded-full border-2 border-blue-500 mt-2 shrink-0 group-hover/goal:bg-blue-500 transition-colors" />
                                              <span className="flex-1">{cleanLine}</span>
                                            </p>
                                          );
                                        })}
                                      </div>
                                    </div>
                                    
                                    <div className="bg-slate-50/50 rounded-3xl p-8 border border-slate-100 shadow-inner group">
                                      <h5 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                                        <FileText size={14} className="text-slate-400" />
                                        課程實施大綱 (Curriculum)
                                      </h5>
                                      <div className="text-sm text-slate-600 whitespace-pre-wrap leading-loose">
                                        {course.displayOutline}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="xl:col-span-2 flex flex-col gap-6">
                                    <div className="bg-blue-50/30 p-8 rounded-[2rem] border border-blue-100 shadow-sm space-y-8">
                                      <div className="grid grid-cols-1 gap-6">
                                        <div>
                                          <p className="text-[10px] text-blue-600 font-black uppercase tracking-[0.2em] mb-3">計畫授課方法</p>
                                          <p className="text-sm font-bold text-slate-800 bg-white inline-flex items-center px-4 py-2.5 rounded-xl border border-blue-100 shadow-sm">
                                            {course.displayMethods}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="text-[10px] text-blue-600 font-black uppercase tracking-[0.2em] mb-3">計畫授課時數</p>
                                          <p className="text-sm font-bold text-slate-800 bg-white inline-flex items-center px-4 py-2.5 rounded-xl border border-blue-100 shadow-sm">
                                            {course.displayDuration}
                                          </p>
                                        </div>
                                      </div>
                                      
                                      <div className="pt-8 border-t border-blue-100">
                                        <p className="text-[10px] text-blue-600 font-black uppercase tracking-[0.2em] mb-4">評估與驗收計畫</p>
                                        <div className="bg-white p-5 rounded-2xl border border-blue-50 shadow-sm">
                                          <p className="text-sm text-slate-600 leading-relaxed italic">
                                            "{course.displayEvaluation}"
                                          </p>
                                        </div>
                                      </div>

                                      {course.displayResults && (
                                        <div className="pt-2">
                                          <p className="text-[10px] text-blue-600 font-black uppercase tracking-[0.2em] mb-4">預期訓練成果 (KPIs)</p>
                                          <div className="space-y-3">
                                            {course.displayResults.split('\n').filter((l: string) => l.trim()).map((l: string, i: number) => {
                                               const clean = l.replace(/^[•\-\d\.]+\s*/, '').trim();
                                               if (!clean) return null;
                                               return (
                                                 <div key={i} className="flex gap-3 items-center bg-emerald-50/50 p-3 rounded-xl border border-emerald-100/50 group/kpi hover:bg-emerald-50 transition-colors">
                                                   <div className="w-6 h-6 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600 transition-transform group-hover/kpi:rotate-12">
                                                     <Check size={14} />
                                                   </div>
                                                   <span className="text-xs font-bold text-slate-700">{clean}</span>
                                                 </div>
                                               );
                                            })}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="text-center py-20 bg-slate-50/50 rounded-[2rem] border border-dashed border-slate-200">
                                <AlertCircle size={48} className="mx-auto text-slate-300 mb-4" />
                                <h5 className="font-bold text-slate-600">尚未完成課程精確設計</h5>
                                <p className="text-xs text-slate-400 mt-2">請點擊右側設計按鈕開始規劃課程大綱與目標</p>
                                <button className="mt-6 px-8 py-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:border-blue-500 hover:text-blue-600 transition-all shadow-sm">
                                  立即開始設計
                                </button>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              }) : (
                <div className="p-32 text-center flex flex-col items-center justify-center text-slate-400">
                  <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                    <Search size={32} className="opacity-20" />
                  </div>
                  <h5 className="font-bold text-slate-900 text-lg">找不到相關課程</h5>
                  <p className="text-sm font-medium mt-1">嘗試調整過濾條件或關鍵字</p>
                  <button 
                    onClick={() => { setStatusFilter('ALL'); setSearchTerm(''); }}
                    className="mt-6 text-blue-600 font-bold text-sm underline underline-offset-4"
                  >
                    重設所有條件
                  </button>
                </div>
              )}
            </div>
          </div>
          
          <div className="p-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between px-8">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
              Showing {filteredCourses.length} items of {courses.length} total
            </p>
            <div className="flex items-center gap-1">
               <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
               <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Live Data</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

