import React, { useEffect, useState } from 'react';
import { collection, getDocs, query, doc, updateDoc, addDoc, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Course, CourseStatus, Enrollment } from '../types';
import { useAuth } from '../components/AuthContext';
import { 
  Search, 
  Filter, 
  MapPin, 
  Monitor, 
  Calendar, 
  Users,
  CheckCircle2,
  Check,
  Loader2,
  Edit2,
  ClipboardCheck,
  FileCheck,
  ChevronRight,
  TrendingUp,
  FileDown,
  X,
  QrCode,
  Award,
  AlertTriangle,
  Clock,
  BookOpen,
  Printer,
  UserCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { zhTW } from 'date-fns/locale';
import { CourseDesignEditor } from '../components/CourseDesignEditor';
import { exportCourseApprovalDoc, exportAnnualTrainingOverview } from '../lib/exportUtils';

export const Courses: React.FC = () => {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'ALL' | 'ONLINE' | 'OFFLINE' | 'HYBRID'>('ALL');
  const [selectedDept, setSelectedDept] = useState<string>('ALL');
  const [statusTab, setStatusTab] = useState<CourseStatus | 'ALL_ACTIVE'>('PLANNING');
  const [search, setSearch] = useState('');
  
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [dismissingCourse, setDismissingCourse] = useState<Course | null>(null);
  const [approvingCourse, setApprovingCourse] = useState<Course | null>(null);
  const [signingOffCourse, setSigningOffCourse] = useState<Course | null>(null);
  const [tempDismissNotes, setTempDismissNotes] = useState('');
  const [exporting, setExporting] = useState(false);

  // LMS Administative Workspace Sub-Tabs
  const [adminViewMode, setAdminViewMode] = useState<'LIST' | 'CALENDAR' | 'ATTENDANCE' | 'GRADING'>('LIST');

  // Interactive Operations State for Enrollment/Attendance
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [activeAttendanceCourseId, setActiveAttendanceCourseId] = useState<string>('');
  const [simulatedEmail, setSimulatedEmail] = useState<{
    isOpen: boolean;
    supervisorName: string;
    supervisorEmail: string;
    courseTitle: string;
    courseId: string;
  } | null>(null);
  const [activeGradingCourseId, setActiveGradingCourseId] = useState<string>('');
  
  // Scanning simulators
  const [typedScanUserId, setTypedScanUserId] = useState('');
  const [scanEnrollStatusMsg, setScanEnrollStatusMsg] = useState('');

  // Grading Form states
  const [gradeUserId, setGradeUserId] = useState('');
  const [gradeL1, setGradeL1] = useState(5);
  const [gradeL2, setGradeL2] = useState(85);
  const [gradeComments, setGradeComments] = useState('');

  // Schedulings mockup state for room reservations & seat limits
  const [schedulingDetails, setSchedulingDetails] = useState<Record<string, { room: string; capacity: number }>>(() => {
    const saved = localStorage.getItem('edutrain_scheduling_details');
    if (saved) return JSON.parse(saved);
    return {
      'course_dummy_1': { room: '台北總部 502 精實討論室', capacity: 30 },
      'course_dummy_2': { room: '線上 Zoom 遠端會議室 B', capacity: 100 }
    };
  });

  const departments = [
    '廠務工程部',
    '  ∟ 生產管理課',
    '  ∟ 組立裝配課',
    '  ∟ 加工技術課',
    '廠務營運部',
    '職業安全室',
    '產品實驗室',
    '品質保證部',
    '人力資源部',
    '財務會計部',
    '  ∟ 總務組',
    '  ∟ 會計組',
    '經營管理部',
    '研究開發部',
    '市場開發部',
    '  ∟ 商務開發課',
    '  ∟ 品牌事業課'
  ];

  const fetchData = async () => {
    try {
      const cSnap = await getDocs(collection(db, 'courses'));
      setCourses(cSnap.docs.map(d => ({ id: d.id, ...d.data() } as Course)));
      
      // Load operational database assets
      const eSnap = await getDocs(collection(db, 'enrollments'));
      setEnrollments(eSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      // Load employees from newly managed collection
      const empSnap = await getDocs(collection(db, 'employees'));
      setEmployees(empSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (error) {
      console.error("Courses / Operations fetch error:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [profile]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const editId = params.get('editCourseId');
    if (editId && courses.length > 0) {
      const targetCourse = courses.find(c => c.id === editId);
      if (targetCourse) {
        setEditingCourse(targetCourse);
        // Clean URL parameter so it doesn't reopen upon hot reloads or state cycles
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }, [courses]);

  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const getMissingPlanningFields = (course: Course) => {
    const missing = [];
    const design = course.tnaDesign || {};
    
    if (!course.title?.trim()) missing.push('課程名稱');
    if (!course.department?.trim()) missing.push('管理部門');
    if (!design.goals?.trim()) missing.push('課程目標');
    if (!design.expectedResults?.trim()) missing.push('預期訓練成果');
    if (!design.outline?.trim()) missing.push('課程大綱');
    if (!design.methods?.trim()) missing.push('訓練方法');
    if (!design.evaluation?.trim()) missing.push('評估方式');
    if (!design.recommendedInstructor?.trim() && !course.instructor?.trim()) missing.push('建議講師');
    if (!design.duration?.trim()) missing.push('建議時數');
    if (!course.startDate?.trim()) missing.push('開課時期規劃');
    if (!design.locationType) missing.push('預計上課地點');
    if (design.locationType === '其他' && !design.locationCustom?.trim()) missing.push('上課地點(其他)');
    if (!design.courseDescriptionType) missing.push('課程說明');
    if (!design.courseCategory) missing.push('課程類別');
    if (!design.trainingType) missing.push('預計訓練類型');
    if (!design.deliveryType) missing.push('上課方式');
    if (design.trainingCost === undefined || design.trainingCost === '') missing.push('預計訓練費用');
    
    return missing;
  };

  const handleUpdateStatus = async (courseId: string, newStatus: CourseStatus) => {
    if (newStatus === 'PLANNED') {
      const course = courses.find(c => c.id === courseId);
      if (course) {
        const missing = getMissingPlanningFields(course);
        if (missing.length > 0) {
          alert(`⚠️ 課程規劃尚未完成，無法變更狀態。\n\n缺少下列必填欄位：\n· ${missing.join('\n· ')}\n\n請先點選「編輯課程設計」補足資料。`);
          return;
        }
      }
    }

    console.log(`[StatusUpdate] Starting: ${courseId} -> ${newStatus}`);
    setUpdatingId(courseId);
    try {
      const courseRef = doc(db, 'courses', courseId);
      const now = new Date().toISOString();
      const updateData = {
        status: newStatus,
        updatedAt: now
      };

      await updateDoc(courseRef, updateData);
      
      // Update local state immediately
      setCourses(prev => prev.map(c => c.id === courseId ? { ...c, ...updateData } : c));
      
      if (newStatus === 'APPROVED') {
        setStatusTab('APPROVED');
        // Let's seed a dynamic mock seat limit & room for it when approved
        setSchedulingDetails(prev => {
          const updated = {
            ...prev,
            [courseId]: { room: '台北總部 501 會議室', capacity: 30 }
          };
          localStorage.setItem('edutrain_scheduling_details', JSON.stringify(updated));
          return updated;
        });

        setTimeout(() => {
          alert('✅ 簽核程序確認成功！\n\n該課程已移動至「簽核完成」分頁，可隨時進行發佈。');
        }, 350);
      } else {
        let message = '課程狀態已更新';
        if (newStatus === 'PLANNED') message = '課程規劃已確認，可匯出簽核單。';
        if (newStatus === 'PUBLISHED') message = '課程已正式發佈！同仁現在可以在「已發佈」分頁看到。';
        if (newStatus === 'SKIPPED') message = '課程已移動至「已略過/不挑選」列表。';
        alert(message);
      }
    } catch (error) {
      console.error("[StatusUpdate] Critical error:", error);
      alert('作業失敗，請確認網路連線或稍後再試。');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDismissCourse = async (course: Course) => {
    if (!tempDismissNotes.trim()) {
      alert('請輸入不挑選的原因。');
      return;
    }

    try {
      setUpdatingId(course.id);
      await updateDoc(doc(db, 'courses', course.id), {
        status: 'SKIPPED',
        dismissalNotes: tempDismissNotes,
        updatedAt: new Date().toISOString()
      });
      setCourses(prev => prev.map(c => c.id === course.id ? { ...c, status: 'SKIPPED', dismissalNotes: tempDismissNotes } : c));
      setDismissingCourse(null);
      setTempDismissNotes('');
      alert('課程已標記為不挑選。');
    } catch (error) {
      console.error("Dismiss course error:", error);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleExportDoc = async (course: Course) => {
    if (!course) return;
    setExporting(true);
    setUpdatingId(course.id);
    try {
      console.log("[Courses] Exporting approval doc for:", course.id);
      await exportCourseApprovalDoc(course);
      
      const courseRef = doc(db, 'courses', course.id);
      const updateData = {
        isExported: true,
        updatedAt: new Date().toISOString()
      };
      await updateDoc(courseRef, updateData);
      
      setCourses(prev => prev.map(c => c.id === course.id ? { ...c, ...updateData } : c));
      setApprovingCourse(null);
      alert('簽核單匯出成功！\n\n請完成紙本簽署程序後，點選「紙本簽核已完成」按鈕確認。');
    } catch (error) {
      console.error("[Courses] Export failed:", error);
      alert('匯出失敗，請檢查權限後重試。');
    } finally {
      setExporting(false);
      setUpdatingId(null);
    }
  };

  const handleExportOverview = async () => {
    const approvedCourses = courses.filter(c => c.status === 'APPROVED');
    if (approvedCourses.length === 0) {
      alert('目前尚無簽核完成的課程可供匯出。');
      return;
    }
    
    setExporting(true);
    try {
      await exportAnnualTrainingOverview(approvedCourses);
    } catch (error) {
      console.error("Export overview error:", error);
      alert('匯出總覽表失敗，請稍後再試。');
    } finally {
      setExporting(false);
    }
  };

  const handleManualSignOff = async (courseId: string) => {
    if (updatingId) return;
    setSigningOffCourse(null);
    await handleUpdateStatus(courseId, 'APPROVED');
  };

  // Trainee Enroll Flow
  const handleTraineeEnroll = async (courseId: string) => {
    if (!profile) return;
    setUpdatingId(courseId);
    try {
      // Check seat quota
      const designCap = schedulingDetails[courseId]?.capacity || 30;
      const takenSeats = enrollments.filter(e => e.courseId === courseId).length;
      if (takenSeats >= designCap) {
        alert('⚠️ 報名額滿！\n\n該課程之實體席位名額控管限制已達上限，無法超額報名。');
        return;
      }

      const payload = {
        userId: profile.uid,
        courseId: courseId,
        status: 'ENROLLED',
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, 'enrollments'), payload);
      await fetchData(); // Refresh
      alert('🎉 報名研習課程成功！\n\n您可隨時至「個人資料歷史記錄」查看您的數位發展歷程計劃 (IDP)。');
    } catch (err) {
      console.error("Register err:", err);
      alert('報名失敗，請稍候重試。');
    } finally {
      setUpdatingId(null);
    }
  };

  // QR check-in simulation
  const triggerQRScanSim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedScanUserId.trim()) {
      setScanEnrollStatusMsg('請輸入或選擇合規的使用者 ID');
      return;
    }

    const matchedUserId = typedScanUserId.replace('ais_etp_user_', '').trim();
    const activeCourseEnrollments = enrollments.filter(enr => enr.courseId === activeAttendanceCourseId);
    const targetEnrollment = activeCourseEnrollments.find(enr => enr.userId === matchedUserId);

    if (!targetEnrollment) {
      // Employee not registered, perform automatic smart late enrollment
      setScanEnrollStatusMsg('🔍 偵測到同仁未事先報名該研習。系統已啟動臨櫃自動名額補登機制...');
      try {
        const payload = {
          userId: matchedUserId,
          courseId: activeAttendanceCourseId,
          status: 'ATTENDED',
          createdAt: new Date().toISOString()
        };
        await addDoc(collection(db, 'enrollments'), payload);
        await fetchData();
        setScanEnrollStatusMsg('✅ 補登研習成功！考勤已更新為 [已簽到]。');
      } catch (err) {
        setScanEnrollStatusMsg('❌ 臨櫃補置失敗，請確認人員識別碼是否正確。');
      }
    } else {
      // Mark as ATTENDED
      try {
        await updateDoc(doc(db, 'enrollments', targetEnrollment.id), {
          status: 'ATTENDED',
          updatedAt: new Date().toISOString()
        });
        await fetchData();
        setScanEnrollStatusMsg('🎉 考勤簽到核銷確認！簽到狀態：已到課簽到。');
      } catch (err) {
        setScanEnrollStatusMsg('❌ 資料庫修撰失敗。');
      }
    }
    setTypedScanUserId('');
  };

  // Quick Simulation set check-in
  const quickMarkAttendance = async (enrollId: string, flagState: 'ATTENDED' | 'ENROLLED') => {
    try {
      await updateDoc(doc(db, 'enrollments', enrollId), {
        status: flagState,
        updatedAt: new Date().toISOString()
      });
      await fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  // Grades entry & issuing certificate inside IDP
  const submitGradesAndCertify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeUserId) {
      alert('請先選擇研習成員！');
      return;
    }

    const matched = enrollments.find(enr => enr.courseId === activeGradingCourseId && enr.userId === gradeUserId);
    if (!matched) {
      alert('找不到該受訓同仁報名檔案！');
      return;
    }

    setUpdatingId(matched.id);
    try {
      await updateDoc(doc(db, 'enrollments', matched.id), {
        status: 'COMPLETED',
        l1_reaction_score: Number(gradeL1),
        l2_learning_score: Number(gradeL2),
        comments: gradeComments,
        certifiedAt: new Date().toISOString()
      });
      
      await fetchData();
      setGradeComments('');
      setGradeUserId('');
      alert('🎓 電子證書已成功發行核發！\n\n已同步連結寫入該員個人學習履歷發展歷程 (IDP)，將產出高清晰證書 PDF。');
    } catch (err) {
      console.error(err);
      alert('證書核發失敗。');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredCourses = courses.filter(c => {
    const deliveryType = c.tnaDesign?.deliveryType || (c.type === 'OFFLINE' ? '實體課程' : c.type === 'ONLINE' ? '線上課程' : c.type === 'HYBRID' ? '混和課程' : '');
    
    const matchesFilter = filter === 'ALL' || 
                         (filter === 'OFFLINE' && deliveryType === '實體課程') ||
                         (filter === 'ONLINE' && deliveryType === '線上課程') ||
                         (filter === 'HYBRID' && deliveryType === '混和課程');
                         
    const matchesDept = selectedDept === 'ALL' || c.department === selectedDept;
    
    let matchesStatus = true;
    const currentStatus = c.status || 'PLANNING';
    
    if (statusTab === 'ALL_ACTIVE') {
      matchesStatus = currentStatus === 'PUBLISHED' || currentStatus === 'OPEN';
    } else {
      matchesStatus = currentStatus === statusTab || 
                      (statusTab === 'SKIPPED' && currentStatus === 'DISMISSED') ||
                      (statusTab === 'PUBLISHED' && currentStatus === 'OPEN');
    }

    const matchesSearch = c.title.toLowerCase().includes(search.toLowerCase()) || 
                          (c.instructor?.toLowerCase() || '').includes(search.toLowerCase());
    return matchesFilter && matchesDept && matchesSearch && matchesStatus;
  });

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-blue-600" /></div>;

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '開課日期確認中';
    try {
      if (dateStr.length === 7) { // YYYY-MM
        const [y, m] = dateStr.split('-');
        return `${y} 年 ${parseInt(m)} 月預計`;
      }
      return format(new Date(dateStr), 'yyyy/MM/dd', { locale: zhTW });
    } catch (e) {
      return dateStr;
    }
  };

  const isAdminOrInstructor = profile?.role === 'ADMIN' || profile?.role === 'INSTRUCTOR';

  return (
    <div className="space-y-6">
      {/* Title block */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold font-sans tracking-tight text-slate-900">培訓課程管理與 LMS 模組</h1>
          <p className="text-slate-500 mt-1">
            {isAdminOrInstructor 
              ? '管理實體、線上、OJT 或混成教學之排課場地、行動端考勤、數位電子證書核照作業' 
              : '自主選課報名、看課通知、以及數位發展歷程計劃(IDP)核心課表'}
          </p>
        </div>

        {/* LMS Workspace Sub tabs menu — ONLY visible to admins & instructors */}
        {isAdminOrInstructor && (
          <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
            <button 
              onClick={() => setAdminViewMode('LIST')}
              className={`px-4 py-2.5 text-xs font-bold rounded-xl transition-all ${adminViewMode === 'LIST' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              列表視圖
            </button>
            <button 
              onClick={() => {
                setAdminViewMode('CALENDAR');
                setStatusTab('ALL_ACTIVE');
              }}
              className={`px-4 py-2.5 text-xs font-bold rounded-xl transition-all ${adminViewMode === 'CALENDAR' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              📅 課程行事曆
            </button>
            <button 
              onClick={() => {
                setAdminViewMode('ATTENDANCE');
                setStatusTab('ALL_ACTIVE');
                const pub = courses.find(c => c.status === 'PUBLISHED' || c.status === 'OPEN');
                if (pub && !activeAttendanceCourseId) setActiveAttendanceCourseId(pub.id);
              }}
              className={`px-4 py-2.5 text-xs font-bold rounded-xl transition-all ${adminViewMode === 'ATTENDANCE' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              📱 行動掃描考勤
            </button>
            <button 
              onClick={() => {
                setAdminViewMode('GRADING');
                setStatusTab('ALL_ACTIVE');
                const pub = courses.find(c => c.status === 'PUBLISHED' || c.status === 'OPEN');
                if (pub && !activeGradingCourseId) setActiveGradingCourseId(pub.id);
              }}
              className={`px-4 py-2.5 text-xs font-bold rounded-xl transition-all ${adminViewMode === 'GRADING' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              🎓 成績核發證書
            </button>
          </div>
        )}
      </div>

      {/* Renders flow step buttons ONLY in normal List cards outlook */}
      {adminViewMode === 'LIST' && (
        <div className="flex flex-wrap items-center gap-3 bg-slate-100 p-1.5 rounded-2xl w-max border border-slate-200">
          <button 
            onClick={() => setStatusTab('PLANNING')}
            className={`px-4 py-2 text-sm font-bold rounded-xl transition-all flex items-center gap-2 ${statusTab === 'PLANNING' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <Edit2 size={16} /> 1. 規劃中
          </button>
          <div className="text-slate-300"><ChevronRight size={14} /></div>
          <button 
            onClick={() => setStatusTab('PLANNED')}
            className={`px-4 py-2 text-sm font-bold rounded-xl transition-all flex items-center gap-2 ${statusTab === 'PLANNED' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <ClipboardCheck size={16} /> 2. 完成規劃
          </button>
          <div className="text-slate-300"><ChevronRight size={14} /></div>
          <button 
            onClick={() => setStatusTab('APPROVED')}
            className={`px-4 py-2 text-sm font-bold rounded-xl transition-all flex items-center gap-2 ${statusTab === 'APPROVED' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <FileCheck size={16} /> 3. 簽核完成
          </button>
          <div className="text-slate-300"><ChevronRight size={14} /></div>
          <button 
            onClick={() => setStatusTab('SKIPPED')}
            className={`px-4 py-2 text-sm font-bold rounded-xl transition-all flex items-center gap-2 ${statusTab === 'SKIPPED' ? 'bg-white text-red-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <X size={16} /> 已略過
          </button>
          <div className="w-px h-4 bg-slate-200 mx-1"></div>
          <button 
            onClick={() => setStatusTab('ALL_ACTIVE')}
            className={`px-4 py-2 text-sm font-bold rounded-xl transition-all flex items-center gap-2 ${statusTab === 'ALL_ACTIVE' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <TrendingUp size={16} /> 已發佈/研習中
          </button>
        </div>
      )}

      {/* Visual Workspace modes render wrapper */}
      {adminViewMode === 'LIST' ? (
        <div className="space-y-6 animate-fadeIn">
          {/* Filters, query search block */}
          <div className="bg-white border border-slate-200 rounded-[2rem] p-6 shadow-sm flex flex-wrap items-center gap-4">
            <div className="relative flex-1 min-w-[300px]">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                type="text" 
                placeholder="搜尋課程、管理學部、指定講師或關鍵字..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>
            
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="px-6 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 outline-none hover:bg-slate-100 transition-colors"
            >
              <option value="ALL">所有培訓學部</option>
              {departments.map(dept => (
                <option key={dept} value={dept.replace(/[∟\s]/g, '').trim()}>{dept}</option>
              ))}
            </select>

            <div className="flex bg-slate-50 border border-slate-100 rounded-2xl p-1">
              {['ALL', 'OFFLINE', 'ONLINE', 'HYBRID'].map((t) => (
                <button 
                  key={t}
                  onClick={() => setFilter(t as any)}
                  className={`px-5 py-2 text-xs font-bold rounded-xl transition-all ${filter === t ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  {t === 'ALL' ? '全部上課方式' : t === 'OFFLINE' ? '實體課程' : t === 'ONLINE' ? '線上課程' : '混和課程'}
                </button>
              ))}
            </div>

            {statusTab === 'APPROVED' && (
              <button 
                onClick={handleExportOverview}
                disabled={exporting}
                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-2xl shadow-lg shadow-indigo-500/20 transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {exporting ? <Loader2 size={18} className="animate-spin" /> : <FileDown size={18} />}
                匯出年度訓練課程總覽表
              </button>
            )}
          </div>

          {/* Cards grid list */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
            <AnimatePresence mode="popLayout">
              {filteredCourses.map((course) => {
                const isEmployee = profile?.role === 'EMPLOYEE';
                const isMyClassEnrolled = enrollments.some(e => e.courseId === course.id && e.userId === profile?.uid);
                const matchedEnrollment = enrollments.find(e => e.courseId === course.id && e.userId === profile?.uid);
                
                // Seat tracking metrics
                const capDetail = schedulingDetails[course.id] || { room: '場地協調中', capacity: 30 };
                const takenSeatsCount = enrollments.filter(e => e.courseId === course.id).length;

                return (
                  <motion.div
                    layout
                    key={course.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="group bg-white rounded-[2.5rem] border border-slate-200 p-8 flex flex-col shadow-sm hover:shadow-xl hover:border-blue-200 transition-all relative overflow-hidden"
                  >
                    <div className="absolute top-6 right-8 flex flex-col items-end gap-2">
                      {course.currentVersion && (
                        <div className="text-[10px] font-black text-blue-500 bg-blue-50 px-2 py-1 rounded-lg border border-blue-105 uppercase tracking-tighter">
                          v{course.currentVersion}
                        </div>
                      )}
                    </div>

                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-4">
                        <button 
                          className="text-[10px] font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-100 uppercase tracking-widest cursor-default"
                        >
                          {course.tnaDesign?.deliveryType || (course.type === 'OFFLINE' ? '實體課程' : course.type === 'ONLINE' ? '線上課程' : '混和課程')}
                        </button>
                        {course.department && (
                          <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-100 uppercase tracking-widest">
                            {course.department}
                          </span>
                        )}
                      </div>
                      
                      <h3 className="text-2xl font-bold font-sans text-slate-900 mb-3 leading-tight group-hover:text-amber-600 transition-colors">
                        {course.title}
                      </h3>
                      <p className="text-sm text-slate-500 line-clamp-3 mb-6 leading-relaxed">
                        {course.tnaDesign?.goals || course.description}
                      </p>

                      <div className="grid grid-cols-1 gap-2.5 mb-6 font-sans">
                        <div className="flex items-center gap-3 text-xs font-semibold text-slate-600 bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
                          <Calendar size={14} className="text-slate-400" />
                          {formatDate(course.startDate)}
                        </div>
                        <div className="flex items-center gap-3 text-xs font-semibold text-slate-600 bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
                          <Users size={14} className="text-slate-400" />
                          講師: {course.instructor || '遴選媒合中'}
                        </div>
                        
                        {(course.status === 'PUBLISHED' || course.status === 'OPEN') && (
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 bg-slate-50 p-2.5 rounded-2xl border border-slate-105">
                            <span className="flex items-center gap-2">
                              <MapPin size={14} className="text-slate-400" />
                              {capDetail.room}
                            </span>
                            <span className="text-[11px] font-mono font-black bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">
                              {takenSeatsCount} / {capDetail.capacity} 人
                            </span>
                          </div>
                        )}

                        {course.status === 'PLANNING' && (
                          <div className="flex flex-col gap-2 bg-blue-50/40 border border-blue-100 p-3 rounded-2xl text-xs">
                            <span className="font-extrabold text-blue-900 flex items-center gap-1.5">
                              <UserCheck size={14} className="text-blue-500" />
                              指定主管免登入修訂設計 (ADDIE)
                            </span>
                            {course.supervisorName ? (
                              <div className="space-y-1 mt-1 text-[11px]">
                                <p className="font-bold text-slate-800">
                                  {course.supervisorName} | {course.department}主管
                                </p>
                                <p className="font-mono text-slate-500 overflow-hidden text-ellipsis">{course.supervisorEmail}</p>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSimulatedEmail({
                                      isOpen: true,
                                      supervisorName: course.supervisorName!,
                                      supervisorEmail: course.supervisorEmail!,
                                      courseTitle: course.title,
                                      courseId: course.id
                                    });
                                  }}
                                  className="mt-2 text-[10px] font-black text-blue-600 hover:text-blue-800 flex items-center gap-1 bg-white border border-blue-200 hover:border-blue-300 px-2 py-1 rounded-lg shadow-sm"
                                >
                                  📬 傳送/重寄免登入編輯連結
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-2 mt-1">
                                <p className="text-[10px] text-slate-400 italic">尚未指派部門主管承辦學術設計</p>
                                {employees.length > 0 && (
                                  <select
                                    onChange={async (e) => {
                                      e.stopPropagation();
                                      const selectedId = e.target.value;
                                      if (!selectedId) return;
                                      const emp = employees.find(x => x.id === selectedId);
                                      if (emp) {
                                        // Update in Firestore
                                        setLoading(true);
                                        const { doc, updateDoc } = await import('firebase/firestore');
                                        await updateDoc(doc(db, 'courses', course.id), {
                                          supervisorId: emp.id,
                                          supervisorEmployeeId: emp.employeeId,
                                          supervisorName: emp.name,
                                          supervisorEmail: emp.email,
                                          isDesignLinkSent: true,
                                          sentLinkAt: new Date().toISOString()
                                        });
                                        alert(`成功指派主管「${emp.name}」主責課程設計！`);
                                        fetchData();
                                      }
                                    }}
                                    onClick={e => e.stopPropagation()}
                                    className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] outline-none cursor-pointer text-slate-700 font-medium"
                                  >
                                    <option value="">-- 手動指派同仁主管 --</option>
                                    {employees.map(emp => (
                                      <option key={emp.id} value={emp.id}>
                                        [{emp.department}] {emp.name} | {emp.title}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-6 border-t border-slate-100 mt-auto space-y-3">
                      {/* Normal Employee Registration Button */}
                      {(course.status === 'PUBLISHED' || course.status === 'OPEN') && (
                        <div className="space-y-2">
                          {isMyClassEnrolled ? (
                            <div className="space-y-2">
                              <div className="w-full py-4 bg-emerald-50 text-emerald-700 font-extrabold rounded-2xl flex items-center justify-center gap-3 border border-emerald-100 text-sm">
                                <Check size={18} strokeWidth={3} />
                                {matchedEnrollment?.status === 'COMPLETED' ? '研習已完訓 (證書在個人頁)' :
                                 matchedEnrollment?.status === 'ATTENDED' ? '到課已簽到 (修讀中)' :
                                 '已完成課堂預約'}
                              </div>
                              <p className="text-[10px] text-center text-slate-400">研習紀錄已自動記錄於您的員工 IDP 開發計劃中</p>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleTraineeEnroll(course.id)}
                              disabled={updatingId === course.id}
                              className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-extrabold rounded-2xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-500/10 active:scale-[0.98]"
                            >
                              {updatingId === course.id ? <Loader2 size={18} className="animate-spin" /> : <Award size={18} />}
                              我要報名此研習課程
                            </button>
                          )}
                        </div>
                      )}

                      {/* Administrative planning triggers ONLY for admins/instructors */}
                      {isAdminOrInstructor && (
                        <>
                          {course.status === 'PLANNING' && (
                            <button 
                              onClick={() => setEditingCourse(course)}
                              className="w-full py-4 bg-slate-900 hover:bg-blue-600 text-white font-bold rounded-2xl flex items-center justify-center gap-3 transition-all active:scale-[0.98] shadow-lg shadow-slate-900/10"
                            >
                              <Edit2 size={18} /> 編輯課程設計 / 修訂內容
                            </button>
                          )}
                          
                          {course.status === 'PLANNING' && (
                            <div className="flex gap-2">
                              {(() => {
                                const missing = getMissingPlanningFields(course);
                                const isComplete = missing.length === 0;
                                return (
                                  <button 
                                    onClick={() => handleUpdateStatus(course.id, 'PLANNED')}
                                    className={`flex-[2] py-4 font-bold rounded-2xl flex items-center justify-center gap-3 transition-all relative ${
                                      isComplete 
                                        ? 'bg-blue-50 text-blue-600 hover:bg-blue-100' 
                                        : 'bg-slate-50 text-slate-400 hover:bg-slate-100 opacity-80'
                                    }`}
                                  >
                                    <CheckCircle2 size={20} className={isComplete ? 'text-blue-600' : 'text-slate-300'} /> 
                                    <span>完成規劃</span>
                                    {!isComplete && (
                                      <div className="absolute -top-2 -right-2 bg-amber-500 text-white text-[9px] px-2 py-0.5 rounded-full font-black shadow-sm animate-pulse">
                                        未完成
                                      </div>
                                    )}
                                  </button>
                                );
                              })()}
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDismissingCourse(course);
                                  setTempDismissNotes(course.dismissalNotes || '');
                                }}
                                className="flex-1 py-4 bg-slate-50 text-slate-400 hover:bg-red-50 hover:text-red-600 font-bold rounded-2xl flex items-center justify-center gap-2 transition-all border border-transparent hover:border-red-100"
                                title="不挑選/略過此課程"
                              >
                                <X size={20} />
                              </button>
                            </div>
                          )}

                          {course.status === 'SKIPPED' && (
                            <div className="space-y-4">
                              <div className="p-4 bg-red-50 border border-red-100 rounded-2xl">
                                <p className="text-xs font-bold text-red-600 mb-1 flex items-center gap-1">
                                  <X size={14} /> 不挑選原因
                                </p>
                                <p className="text-sm text-red-800 italic">
                                  {course.dismissalNotes || '未提供說明'}
                                </p>
                              </div>
                              <button 
                                onClick={() => handleUpdateStatus(course.id, 'PLANNING')}
                                className="w-full py-3 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold rounded-xl flex items-center justify-center gap-2 transition-all"
                              >
                                <TrendingUp size={16} /> 重新恢復至規劃流程
                              </button>
                            </div>
                          )}

                          {course.status === 'PLANNED' && (
                              <div className="space-y-4 animate-scaleUp">
                                <div className="bg-slate-50 border border-slate-100 rounded-3xl p-4">
                                  <div className="flex items-center justify-between mb-3 px-1">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Sign-off Progress</span>
                                    <span className={`text-[10px] font-black px-2 py-0.5 rounded ${course.isExported ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                                      {course.isExported ? 'Doc Exported' : 'Pending Export'}
                                    </span>
                                  </div>
                                  
                                  <div className="space-y-3">
                                    <button 
                                      disabled={updatingId === course.id || exporting}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setApprovingCourse(course);
                                      }}
                                      className={`w-full py-3 rounded-2xl flex items-center justify-between px-5 transition-all text-sm font-bold ${
                                        course.isExported 
                                          ? 'bg-slate-150 text-slate-400 cursor-default' 
                                          : 'bg-blue-600 text-white hover:bg-blue-700 shadow shadow-blue-500/10'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2">
                                        <FileDown size={16} /> 1. 匯出簽核單
                                      </div>
                                      {course.isExported && <Check size={16} strokeWidth={3} />}
                                    </button>

                                    <button 
                                      type="button"
                                      disabled={updatingId === course.id}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSigningOffCourse(course);
                                      }}
                                      className="w-full py-4 rounded-2xl flex items-center justify-between px-5 transition-all text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 shadow shadow-indigo-500/10"
                                    >
                                      <div className="flex items-center gap-2">
                                        <FileCheck size={18} /> 2. 紙本簽核已完成
                                      </div>
                                      {!course.isExported && <span className="text-[10px] bg-indigo-500/50 px-2 py-0.5 rounded text-white animate-pulse">未匯出</span>}
                                    </button>
                                  </div>
                                </div>

                                <button 
                                  disabled={updatingId === course.id}
                                  onClick={() => handleUpdateStatus(course.id, 'PLANNING')}
                                  className="w-full py-2 bg-white text-slate-404 hover:text-slate-600 font-bold rounded-xl text-xs flex items-center justify-center gap-1 transition-all"
                                >
                                   退回「規劃中」重新修訂內容
                                </button>
                              </div>
                          )}

                          {course.status === 'APPROVED' && (
                            <div className="space-y-3">
                              <div className="flex items-center gap-2 mb-2 p-4 bg-emerald-50 border border-emerald-100 rounded-2xl text-emerald-700">
                                <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                                <span className="text-sm font-bold leading-tight">主管簽核完畢，請發佈並排課場地</span>
                              </div>

                              <button 
                                onClick={() => handleUpdateStatus(course.id, 'PUBLISHED')}
                                className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-2xl flex items-center justify-center gap-3 transition-all"
                              >
                                <TrendingUp size={20} /> 立即發佈開課
                              </button>
                              
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  exportCourseApprovalDoc(course);
                                }}
                                className="w-full py-3 bg-white border border-slate-250 text-slate-500 hover:bg-slate-50 font-bold rounded-xl flex items-center justify-center gap-2 transition-all text-xs"
                              >
                                <FileDown size={14} /> 再次匯出簽核單存查
                              </button>
                            </div>
                          )}

                          {course.status === 'PUBLISHED' && !isEmployee && (
                            <div className="p-3 bg-indigo-50 rounded-2xl border border-indigo-100 flex items-center justify-between text-xs">
                              <span className="font-extrabold text-indigo-700">已正式開課研習中</span>
                              <button
                                onClick={() => {
                                  setAdminViewMode('ATTENDANCE');
                                  setActiveAttendanceCourseId(course.id);
                                }}
                                className="px-3 py-1 bg-white border border-indigo-200 text-indigo-600 rounded-lg hover:bg-indigo-50 transition-colors font-bold"
                              >
                                考勤考量
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      ) : adminViewMode === 'CALENDAR' ? (
        /* Workspace 2: Schedulings Course Calendar representation */
        <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 animate-fadeIn">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
            <div>
              <h2 className="text-xl font-bold text-slate-900">年度訓練排課行事曆 & 教室預約</h2>
              <p className="text-slate-500 text-xs mt-1">管理實體教室容積控管、線上視訊頻寬、及 OJT 實地教案時間分配</p>
            </div>
            
            <div className="flex items-center gap-2 text-xs text-slate-500 font-bold bg-slate-50 border border-slate-100 p-2 rounded-xl">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-blue-500 rounded-full"></span> 實體</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-indigo-500 rounded-full"></span> 線上</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-purple-500 rounded-full"></span> 混合</span>
            </div>
          </div>

          {/* Simple interactive timeline preview */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.filter(c => c.status === 'PUBLISHED' || c.status === 'OPEN' || c.status === 'APPROVED').map(course => {
              const schedule = schedulingDetails[course.id] || { room: '台北總部 501 階梯教室', capacity: 30 };
              const taken = enrollments.filter(e => e.courseId === course.id).length;
              const delivery = course.tnaDesign?.deliveryType || (course.type === 'OFFLINE' ? '實體課程' : '線上課程');
              
              return (
                <div key={course.id} className="border border-slate-100 rounded-3xl p-6 bg-slate-50/50 hover:bg-white hover:shadow-lg hover:border-blue-200 transition-all space-y-4">
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-black text-slate-400 font-mono">{formatDate(course.startDate)}</span>
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded ${
                      delivery === '實體課程' ? 'bg-blue-100 text-blue-700' : 'bg-indigo-100 text-indigo-700'
                    }`}>
                      {delivery}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base leading-tight">{course.title}</h3>
                    <p className="text-slate-400 text-xs mt-1">{course.department}</p>
                  </div>

                  <div className="p-3 bg-white border border-slate-100 rounded-2xl space-y-2">
                    <div className="text-xs text-slate-600 flex items-center gap-1.5 font-bold">
                      <MapPin size={12} className="text-slate-400 shrink-0" />
                      場地預估: <span className="text-slate-800 font-extrabold">{schedule.room}</span>
                    </div>
                    
                    <div className="flex items-center justify-between text-xs font-bold text-slate-400 pt-1">
                      <span>座席名額管理:</span>
                      <span className="text-slate-700 font-mono font-black">{taken} / {schedule.capacity} 人</span>
                    </div>

                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                      <div 
                        className="bg-indigo-600 h-full transition-all" 
                        style={{ width: `${Math.min((taken / schedule.capacity) * 100, 100)}%` }}
                      ></div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-500">主講專家: {course.instructor || '合作外聘'}</span>
                    <button 
                      onClick={() => {
                        const newRm = prompt('請預約調度實體教室裝潢空間/軟體連結:', schedule.room);
                        if (newRm) {
                          setSchedulingDetails(prev => {
                            const updated = { ...prev, [course.id]: { ...schedule, room: newRm } };
                            localStorage.setItem('edutrain_scheduling_details', JSON.stringify(updated));
                            return updated;
                          });
                        }
                      }}
                      className="text-xs text-blue-600 font-bold hover:underline"
                    >
                      修改預約
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : adminViewMode === 'ATTENDANCE' ? (
        /* Workspace 3: QR Attendance Scanner */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fadeIn">
          {/* Active Course picker */}
          <div className="col-span-1 bg-white border border-slate-200 rounded-[2.5rem] p-6 lg:p-8 space-y-6">
            <div>
              <h2 className="text-lg font-black text-slate-900">行動考勤簽到中心</h2>
              <p className="text-slate-500 text-xs mt-1">選配開班中的課堂，模擬進行學員簽到、或者利用行動裝置掃碼補登</p>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-extrabold text-slate-500 block">請選配研習班</label>
              {courses.filter(c => c.status === 'PUBLISHED' || c.status === 'OPEN').map(c => (
                <div 
                  key={c.id}
                  onClick={() => setActiveAttendanceCourseId(c.id)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    activeAttendanceCourseId === c.id ? 'border-blue-500 bg-blue-50/10' : 'border-slate-100 bg-slate-50/50 hover:bg-slate-50'
                  }`}
                >
                  <h4 className="font-bold text-xs text-slate-900">{c.title}</h4>
                  <p className="text-[10px] text-slate-400 mt-1">{c.department} · 講師 {c.instructor || '未聘'}</p>
                </div>
              ))}
            </div>

            {activeAttendanceCourseId && (
              <div className="border border-slate-200 rounded-3xl p-5 bg-slate-50/50 space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <QrCode size={16} /> 模擬相機 QR 掃碼簽到
                </div>
                
                <form onSubmit={triggerQRScanSim} className="space-y-3">
                  <span className="text-[9px] text-slate-400 leading-normal block">
                    此處模擬同仁開啟手機 IDP 專屬 QR 識別碼（格式: <strong className="font-mono">ais_etp_user_X</strong>）給講師掃描，按送出完成行動簽到。
                  </span>
                  
                  <select
                    value={typedScanUserId}
                    onChange={(e) => setTypedScanUserId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border rounded shadow-sm focus:ring outline-none"
                  >
                    <option value="">-- 選定掃描同仁身份 --</option>
                    {employees.map(u => (
                      <option key={u.id} value={`ais_etp_user_${u.id}`}>{u.name} (職工: {u.uid})</option>
                    ))}
                  </select>

                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      placeholder="或手動輸代碼 (ais_etp_user_uid)"
                      value={typedScanUserId}
                      onChange={(e) => setTypedScanUserId(e.target.value)}
                      className="flex-1 px-3 py-2 text-xs bg-white border bg-slate-50 rounded outline-none"
                    />
                    <button 
                      type="submit"
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-black transition-colors"
                    >
                      傳送簽到
                    </button>
                  </div>
                </form>

                {scanEnrollStatusMsg && (
                  <div className="p-3 bg-white border border-slate-150 rounded-xl text-xs font-semibold text-blue-700">
                    {scanEnrollStatusMsg}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Enrolled Colleagues list & Abnormal Absence reports */}
          <div className="col-span-1 lg:col-span-2 bg-white border border-slate-200 rounded-[2.5rem] p-6 lg:p-8 space-y-6">
            {activeAttendanceCourseId ? (
              (() => {
                const activeCourseObj = courses.find(c => c.id === activeAttendanceCourseId);
                const activeEnrollments = enrollments.filter(e => e.courseId === activeAttendanceCourseId);
                
                // Anomaly Absentees: Employees who are in ENROLLED status but not checked-in (ATTENDED or COMPLETED).
                const absenteesEnroll = activeEnrollments.filter(e => e.status === 'ENROLLED');

                return (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                      <div>
                        <h3 className="font-black text-slate-900 text-lg">
                          簽到考勤報表：{activeCourseObj?.title}
                        </h3>
                        <p className="text-xs text-slate-500">已到課 {activeEnrollments.filter(e => e.status === 'ATTENDED' || e.status === 'COMPLETED').length} 人 / 總報名人數 {activeEnrollments.length} 人</p>
                      </div>

                      {/* Display warning panel if any potential absentees */}
                      {absenteesEnroll.length > 0 && (
                        <div className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 border border-amber-100 px-3 py-1.5 rounded-xl font-bold font-mono">
                          <AlertTriangle size={14} />
                          異常缺席 warning: {absenteesEnroll.length} 人
                        </div>
                      )}
                    </div>

                    {/* Absent Anomaly visual box */}
                    {absenteesEnroll.length > 0 && (
                      <div className="p-4 bg-red-50/50 border border-red-100 rounded-3xl">
                        <h4 className="text-xs font-black text-red-700 uppercase tracking-widest flex items-center gap-1.5 mb-2">
                          🚨 異常缺席與稽催報表清冊 (Absent Anomaly Log)
                        </h4>
                        <p className="text-[10px] text-red-500 mb-3">
                          以下學員已完成報名，但該堂課已開課卻未偵測到簽到訊號，建議進行稽催、或臨櫃核對：
                        </p>
                        
                        <div className="space-y-2">
                          {absenteesEnroll.map(enr => {
                            const usrObj = employees.find(u => u.uid === enr.userId || u.id === enr.userId);
                            return (
                              <div key={enr.id} className="bg-white p-3 rounded-2xl border border-red-100 flex items-center justify-between text-xs">
                                <span className="font-extrabold text-slate-800">{usrObj?.name || '受訓員工'} ({usrObj?.department})</span>
                                <div className="flex gap-1.5">
                                  <button 
                                    onClick={() => quickMarkAttendance(enr.id, 'ATTENDED')}
                                    className="px-2.5 py-1 bg-emerald-50 text-emerald-600 border border-emerald-100 hover:bg-emerald-100 transition-colors rounded text-[10px] font-bold"
                                  >
                                    手動簽到
                                  </button>
                                  <button 
                                    onClick={() => alert(`📩 自動稽催看課通知已寄至: ${usrObj?.email || '同仁信箱'}！`)}
                                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded text-[10px] font-bold"
                                  >
                                    看課/缺考通知
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Attend list table */}
                    <div className="space-y-3">
                      <span className="text-xs font-black text-slate-400 uppercase tracking-widest block">上課同仁名單總覽 (All Enrolled Members)</span>
                      
                      <div className="space-y-2">
                        {activeEnrollments.map(enr => {
                          const usrObj = employees.find(u => u.uid === enr.userId || u.id === enr.userId);
                          return (
                            <div key={enr.id} className="bg-white p-4 rounded-2xl border border-slate-100 flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                                  enr.status === 'ATTENDED' ? 'bg-emerald-100 text-emerald-700' :
                                  enr.status === 'COMPLETED' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'
                                }`}>
                                  {usrObj?.name?.charAt(0) || '員'}
                                </div>
                                <div>
                                  <h4 className="text-xs font-extrabold text-slate-900">{usrObj?.name || '無名氏'}</h4>
                                  <p className="text-[10px] text-slate-400">{usrObj?.department || '總務會計組'} · {usrObj?.jobTitle || '工程師'}</p>
                                </div>
                              </div>

                              <div className="flex items-center gap-3">
                                <span className={`text-[10px] font-black px-2.5 py-0.5 rounded ${
                                  enr.status === 'COMPLETED' ? 'bg-indigo-50 text-indigo-600 border border-indigo-100' :
                                  enr.status === 'ATTENDED' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' :
                                  'bg-red-50 text-red-600 border border-red-100'
                                }`}>
                                  {enr.status === 'COMPLETED' ? '完訓合格' :
                                   enr.status === 'ATTENDED' ? '已簽到到課' : '未簽到 (缺席)'}
                                </span>

                                {enr.status !== 'COMPLETED' && (
                                  <button
                                    onClick={() => quickMarkAttendance(enr.id, enr.status === 'ATTENDED' ? 'ENROLLED' : 'ATTENDED')}
                                    className="text-xs font-bold text-blue-600 hover:underline"
                                  >
                                    切換過濾
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {activeEnrollments.length === 0 && (
                          <div className="py-12 bg-white text-center text-slate-400 italic rounded-2xl border border-dashed">
                            本堂研習目前尚無員工報名登錄。
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="py-20 text-center text-slate-400 italic flex flex-col items-center">
                <QrCode size={48} className="text-slate-300 mb-4" />
                請在左側選取一門課程以開啟考勤大綱。
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Workspace 4: Grading Entry Console & Certificate Issuance */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fadeIn">
          {/* Active Course picker */}
          <div className="col-span-1 bg-white border border-slate-200 rounded-[2.5rem] p-6 lg:p-8 space-y-6">
            <div>
              <h2 className="text-lg font-black text-slate-900">學程結業成績與評級</h2>
              <p className="text-slate-500 text-xs mt-1">選配研習中班級，為學員登錄結業評級考核與 Level 2 成效分數，按鍵核發電子印簽結業證書。</p>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-extrabold text-slate-500 block">請選配研習班</label>
              {courses.filter(c => c.status === 'PUBLISHED' || c.status === 'OPEN').map(c => (
                <div 
                  key={c.id}
                  onClick={() => {
                    setActiveGradingCourseId(c.id);
                    setGradeUserId('');
                  }}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    activeGradingCourseId === c.id ? 'border-indigo-500 bg-indigo-50/10' : 'border-slate-100 bg-slate-50/50 hover:bg-slate-50'
                  }`}
                >
                  <h4 className="font-bold text-xs text-slate-900">{c.title}</h4>
                  <p className="text-[10px] text-slate-400 mt-1">{c.department} · 講師 {c.instructor || '未聘'}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Evaluation Grading Panel & Issuing Form */}
          <div className="col-span-2 bg-white border border-slate-200 rounded-[2.5rem] p-6 lg:p-8 space-y-6">
            {activeGradingCourseId ? (
              (() => {
                const activeGradObj = courses.find(c => c.id === activeGradingCourseId);
                const activeEnrollments = enrollments.filter(e => e.courseId === activeGradingCourseId);
                
                // Trainees eligible for grades (either ATTENDED or already COMPLETED)
                const gradableTrainees = activeEnrollments.filter(e => e.status === 'ATTENDED' || e.status === 'COMPLETED');

                return (
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                    {/* Trainees list */}
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-black text-slate-400 uppercase tracking-widest block">到課考核人員 ({gradableTrainees.length})</span>
                      </div>

                      <div className="space-y-2">
                        {gradableTrainees.map(enr => {
                          const usrObj = employees.find(u => u.uid === enr.userId || u.id === enr.userId);
                          const isCurrentlySelected = gradeUserId === enr.userId;
                          
                          return (
                            <div 
                              key={enr.id} 
                              onClick={() => {
                                if (enr.status === 'COMPLETED') {
                                  alert('此同仁已經完訓，證書已核發完成。');
                                  return;
                                }
                                setGradeUserId(enr.userId);
                                setGradeL2(enr.l2_learning_score || 85);
                              }}
                              className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-center justify-between ${
                                isCurrentlySelected ? 'border-indigo-500 bg-indigo-50/10' :
                                enr.status === 'COMPLETED' ? 'border-slate-100 bg-slate-100/30 opacity-70' :
                                'border-slate-100 bg-white hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-slate-50 rounded-xl font-bold text-xs text-slate-700">
                                  {usrObj?.name?.charAt(0)}
                                </div>
                                <div>
                                  <h4 className="text-xs font-extrabold text-slate-900">{usrObj?.name || '同仁'}</h4>
                                  <p className="text-[10px] text-slate-400">{usrObj?.department} · {usrObj?.jobTitle}</p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded ${
                                  enr.status === 'COMPLETED' ? 'bg-indigo-100 text-indigo-700' : 'bg-amber-100 text-amber-700 animate-pulse'
                                }`}>
                                  {enr.status === 'COMPLETED' ? `完訓 v已證 (L2: ${enr.l2_learning_score})` : '待發結業證書'}
                                </span>
                              </div>
                            </div>
                          );
                        })}

                        {gradableTrainees.length === 0 && (
                          <div className="py-12 text-center text-slate-400 italic bg-slate-50 border border-dashed rounded-2xl">
                            本學班目前暫無學員有簽到到課記錄，無法對其核發評分結業。
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Issuance Form */}
                    {gradeUserId ? (
                      <form onSubmit={submitGradesAndCertify} className="p-6 border border-indigo-100 bg-indigo-50/10 rounded-3xl space-y-4 self-start animate-scaleUp">
                        <div className="border-b border-indigo-100 pb-3">
                          <h4 className="font-extrabold text-sm text-slate-900">成績錄用與發照作業</h4>
                          <p className="text-[10px] text-slate-500 mt-0.5">學員: {employees.find(u => u.id === gradeUserId || u.uid === gradeUserId)?.name}</p>
                        </div>

                        {/* Level 1 Evaluation Score (1~5 scale) */}
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-600 block">L1 課堂滿意反饋度 (Level 1 Reaction Score)</label>
                          <select 
                            value={gradeL1}
                            onChange={(e) => setGradeL1(Number(e.target.value))}
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                          >
                            <option value={5}>★ 5.0 極度滿意 (Excellent)</option>
                            <option value={4}>★ 4.0 滿意符合 (Good)</option>
                            <option value={3}>★ 3.0 平普通 (Fair)</option>
                          </select>
                        </div>

                        {/* Level 2 Learning Assessment (1-100 scale) */}
                        <div className="space-y-1">
                          <div className="flex justify-between items-center text-xs font-bold text-slate-600">
                            <label>L2 結業成效與隨堂測評分 (Level 2 Score)</label>
                            <span className="font-mono text-indigo-700">{gradeL2} / 100 分</span>
                          </div>
                          <input 
                            type="range"
                            min="50" 
                            max="100"
                            value={gradeL2}
                            onChange={(e) => setGradeL2(Number(e.target.value))}
                            className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                          />
                        </div>

                        {/* Grade feedback remarks */}
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-600 block">講師評語 / 學程成效反饋</label>
                          <textarea 
                            value={gradeComments}
                            onChange={(e) => setGradeComments(e.target.value)}
                            placeholder="請填入學員學習成效評語。例如：專案管理邏輯清晰、課堂上案例探討積極深入、認證實操答辯獲得高分..."
                            className="w-full h-24 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs leading-relaxed resize-none"
                            required
                          />
                        </div>

                        <button 
                          type="submit"
                          className="w-full py-4 bg-indigo-600 hover:bg-slate-900 text-white font-extrabold text-xs tracking-wider rounded-2xl transition-all shadow-md active:scale-95 flex items-center justify-center gap-1.5"
                        >
                          <Award size={14} />
                          評定合格、核發數位電子證書
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center justify-center border border-dashed rounded-3xl p-12 text-center text-slate-400 italic font-medium">
                        請在左側點選一位 到課學員 以開啟其評級考核發發證控制面板。
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="py-20 text-center text-slate-400 italic flex flex-col items-center">
                <BookOpen size={48} className="text-slate-300 mb-4" />
                請在左側選取一門課程以開啟結評評鑑。
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Confirm / Skip popups */}
      <AnimatePresence>
        {signingOffCourse && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-[2rem] p-8 max-w-md w-full shadow-2xl relative"
            >
              <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mb-6 mx-auto">
                <FileCheck size={32} />
              </div>
              <h3 className="text-xl font-bold text-center text-slate-900 mb-2">確認紙本簽核已完成</h3>
              <p className="text-slate-500 text-center mb-6 text-sm px-4">
                您確定「{signingOffCourse.title}」的紙本簽署程序已確實由主管完成？
              </p>

              {!signingOffCourse.isExported && (
                <div className="mb-8 p-4 bg-amber-50 border border-amber-100 rounded-2xl">
                  <p className="text-xs font-black text-amber-700 mb-1 flex items-center gap-1">
                    <X size={14} strokeWidth={3} /> 流程安全提示
                  </p>
                  <p className="text-xs text-amber-605 leading-relaxed">
                    系統尚未偵測到此課程的「匯出簽核單」紀錄。一般應先匯出再進行簽核。若您已透過其他方式完成程序，可點選「確認完成」。
                  </p>
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-3 mt-4">
                <button 
                  type="button"
                  onClick={() => setSigningOffCourse(null)}
                  className="py-4 font-bold text-slate-500 hover:bg-slate-100 rounded-2xl transition-all"
                >
                  取消
                </button>
                <button 
                  type="button"
                  onClick={() => handleManualSignOff(signingOffCourse.id)}
                  className="py-4 font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl transition-all shadow-lg shadow-indigo-500/20"
                >
                  確認完成
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {approvingCourse && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-[2rem] p-8 max-w-md w-full shadow-2xl relative"
            >
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-6 mx-auto">
                <FileDown size={32} />
              </div>
              <h3 className="text-xl font-bold text-center text-slate-900 mb-2">匯出簽核單</h3>
              <p className="text-slate-500 text-center mb-8 text-sm px-4">
                系統將會為課程「{approvingCourse.title}」動態生成 Word 格式的簽核表。匯出後課程狀態將自動變更為「簽核完成」。
              </p>
              
              <div className="grid grid-cols-2 gap-3">
                <button 
                  disabled={exporting}
                  onClick={() => setApprovingCourse(null)}
                  className="py-4 font-bold text-slate-500 hover:bg-slate-100 rounded-2xl transition-all"
                >
                  取消
                </button>
                <button 
                  disabled={exporting}
                  onClick={() => handleExportDoc(approvingCourse)}
                  className="py-4 font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-2xl transition-all shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2"
                >
                  {exporting ? (
                    <><Loader2 size={20} className="animate-spin" /> 生成中...</>
                  ) : (
                    '確認並匯出'
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {dismissingCourse && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-[2rem] p-8 max-w-md w-full shadow-2xl relative"
            >
              <button 
                onClick={() => setDismissingCourse(null)}
                className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all"
              >
                <X size={20} />
              </button>

              <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mb-6 mx-auto">
                <X size={32} />
              </div>
              <h3 className="text-xl font-bold text-center text-slate-900 mb-2">標記為不挑選 / 略過</h3>
              <p className="text-slate-500 text-center mb-6 text-sm px-4">請說明此課程暫不考慮開課的原因，這將會把課程移動到「已略過」區塊。</p>
              
              <textarea 
                value={tempDismissNotes}
                onChange={(e) => setTempDismissNotes(e.target.value)}
                placeholder="建議不挑選的原因（例如：與年度目標不符、資源有限、已包含於其他課程等...）"
                className="w-full h-32 p-4 bg-slate-50 border border-slate-200 rounded-2xl mb-6 outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all text-sm leading-relaxed"
                autoFocus
              />

              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => setDismissingCourse(null)}
                  className="py-3 font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-all"
                >
                  取消
                </button>
                <button 
                  onClick={() => handleDismissCourse(dismissingCourse)}
                  className="py-3 font-bold bg-red-600 hover:bg-red-700 text-white rounded-xl transition-all shadow-lg shadow-red-500/20"
                >
                  確認略過
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {editingCourse && (
          <CourseDesignEditor 
            course={editingCourse}
            onClose={() => setEditingCourse(null)}
            onUpdate={(updated) => {
              setCourses(prev => prev.map(c => c.id === updated.id ? updated : c));
            }}
          />
        )}

        {simulatedEmail && simulatedEmail.isOpen && (
          <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-950 text-slate-100 rounded-[2rem] border border-slate-800 p-8 max-w-lg w-full shadow-2xl relative font-mono overflow-hidden"
            >
              {/* Retro SMTP Header */}
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500" />
              
              <div className="flex items-center justify-between mb-6 border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2">
                  <div className="w-3.5 h-3.5 bg-blue-500 rounded-full animate-ping" />
                  <span className="text-xs font-black text-blue-400 tracking-widest uppercase">SMTP SIMULATOR (RELAY OK)</span>
                </div>
                <button 
                  onClick={() => setSimulatedEmail(null)}
                  className="p-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded-full transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-4 text-xs mb-6 bg-slate-900/60 p-4 rounded-2xl border border-slate-800 leading-relaxed text-left">
                <div>
                  <span className="text-slate-500">FROM:</span>
                  <p className="text-blue-300 font-bold">hr-system@corp.internal (Edutrain AutoMailer)</p>
                </div>
                <div>
                  <span className="text-slate-500 font-bold">TO (DEPT MANAGER):</span>
                  <p className="text-emerald-400 font-bold">{simulatedEmail.supervisorName} &lt;{simulatedEmail.supervisorEmail}&gt;</p>
                </div>
                <div>
                  <span className="text-slate-500">SUBJECT:</span>
                  <p className="text-slate-200 font-bold">【教育訓練系統】請主責編修新開同仁研習課：《{simulatedEmail.courseTitle}》</p>
                </div>
                <div className="border-t border-slate-850/80 my-4 pt-4 text-slate-300">
                  <p className="mb-2">親愛的 {simulatedEmail.supervisorName} 主管您好：</p>
                  <p className="mb-4">人資部已從年度訓練需求分析中一鍵匯出您轄下的「{simulatedEmail.courseTitle}」研習課。現在邀請您點擊以下「系統免登入編輯連結」，進入教務設計後台（ADDIE）進行課程大綱、培訓目標及推薦講師之修訂，確認無誤並完備學術規劃後點擊「完成規劃」，以利主辦提報高階批核與開班準備。</p>
                  
                  <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 break-all select-all font-mono text-[10px] text-amber-300 outline-none">
                    {window.location.origin}/courses?editCourseId={simulatedEmail.courseId}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 font-sans">
                <button 
                  onClick={() => setSimulatedEmail(null)}
                  className="py-3 font-bold text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-850 rounded-xl transition-all text-xs"
                >
                  關閉模擬器
                </button>
                <a 
                  href={`/courses?editCourseId=${simulatedEmail.courseId}`}
                  onClick={() => {
                    setSimulatedEmail(null);
                    // Force state transition by finding course in list and setting as editing course
                    const c = courses.find(item => item.id === simulatedEmail.courseId);
                    if (c) setEditingCourse(c);
                  }}
                  className="py-3 text-center font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-all shadow-lg shadow-blue-500/20 text-xs flex items-center justify-center gap-1.5"
                >
                  模擬點擊進入編修 🚀
                </a>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
