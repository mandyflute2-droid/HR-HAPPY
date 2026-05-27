import React, { useState, useEffect } from 'react';
import { Course, CourseVersion } from '../types';
import { doc, updateDoc, arrayUnion, setDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { X, Save, Clock, History, Loader2, Calendar, Sparkles, FileText, CheckCircle, Users, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { zhTW } from 'date-fns/locale';
import { generateDetailedCourseDesign } from '../services/geminiService';
import { useInstructors } from '../contexts/InstructorContext';
import { Search, Info } from 'lucide-react';
import { motion } from 'framer-motion';

interface CourseDesignEditorProps {
  course: Course;
  onClose: () => void;
  onUpdate: (updatedCourse: Course) => void;
}

export const CourseDesignEditor: React.FC<CourseDesignEditorProps> = ({ course, onClose, onUpdate }) => {
  const { instructors } = useInstructors();
  const [design, setDesign] = useState(course.tnaDesign || {});
  const [startDate, setStartDate] = useState<string>(course.startDate || '');
  const [dateType, setDateType] = useState<'EXACT' | 'MONTH'>(course.startDate?.length === 7 ? 'MONTH' : 'EXACT');
  const [dismissalNotes, setDismissalNotes] = useState<string>(course.dismissalNotes || '');
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [isInstructorPickerOpen, setIsInstructorPickerOpen] = useState(false);
  const [instructorSearch, setInstructorSearch] = useState('');

  // Trainee selection states using real employee dataset
  const [employees, setEmployees] = useState<any[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [participantSearch, setParticipantSearch] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState('');
  const [showManualForm, setShowManualForm] = useState(false);

  useEffect(() => {
    const fetchEmployeesForEditor = async () => {
      setEmployeesLoading(true);
      try {
        const snap = await getDocs(collection(db, 'employees'));
        const list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setEmployees(list);
      } catch (error) {
        console.error("Error loading employees in CourseDesignEditor:", error);
      } finally {
        setEmployeesLoading(false);
      }
    };
    fetchEmployeesForEditor();
  }, []);

  const getCleanDept = (dept: string) => {
    if (!dept) return '';
    return dept.replace(/[∟\s]/g, '').trim();
  };

  const addTrainee = (emp: any) => {
    const currentList = design.targetParticipants || [];
    const alreadyExists = currentList.some((p: any) => 
      (p.employeeId && p.employeeId === emp.employeeId) || 
      (p.name === emp.name && getCleanDept(p.dept) === getCleanDept(emp.department))
    );
    if (alreadyExists) {
      alert(`⚠️ 「${emp.name}」已在預計授課對象中`);
      return;
    }
    const newParticipant = {
      dept: emp.department || '',
      title: emp.title || '',
      name: emp.name || '',
      employeeId: emp.employeeId || ''
    };
    setDesign({
      ...design,
      targetParticipants: [...currentList, newParticipant]
    });
  };

  const addAllDeptEmployees = () => {
    if (!selectedDeptFilter) return;
    const currentList = [...(design.targetParticipants || [])];
    const deptEmployees = employees.filter(emp => getCleanDept(emp.department || '') === getCleanDept(selectedDeptFilter));
    
    if (deptEmployees.length === 0) {
      alert('無此部門的同仁資料。想先嘗試由管理員在主控台匯入，或點選下方按鈕手動新增？');
      return;
    }

    let addedCount = 0;
    deptEmployees.forEach(emp => {
      const alreadyExists = currentList.some((p: any) => 
        (p.employeeId && p.employeeId === emp.employeeId) || 
        (p.name === emp.name && getCleanDept(p.dept) === getCleanDept(emp.department))
      );
      if (!alreadyExists) {
        currentList.push({
          dept: emp.department || '',
          title: emp.title || '',
          name: emp.name || '',
          employeeId: emp.employeeId || ''
        });
        addedCount++;
      }
    });

    setDesign({
      ...design,
      targetParticipants: currentList
    });
    alert(`🎉 成功指派部門《${getCleanDept(selectedDeptFilter)}》全數新加入 ${addedCount} 員！`);
  };

  const removeTraineeByEmployeeId = (empId: string, name: string) => {
    const currentList = design.targetParticipants || [];
    const newList = currentList.filter((p: any) => p.employeeId !== empId && p.name !== name);
    setDesign({
      ...design,
      targetParticipants: newList
    });
  };

  const filteredInstructorsByRelevancy = () => {
    if (!instructorSearch) {
      // If no search, show "Smart Recommendations" first
      const keywords = `${course.title} ${design.goals || ''} ${design.outline || ''}`.toLowerCase();
      
      return [...instructors].sort((a, b) => {
        const aScore = a.expertise.filter(e => keywords.includes(e.toLowerCase())).length;
        const bScore = b.expertise.filter(e => keywords.includes(e.toLowerCase())).length;
        return bScore - aScore;
      });
    }
    
    return instructors.filter(inst => 
      inst.name.toLowerCase().includes(instructorSearch.toLowerCase()) ||
      inst.expertise.some(e => e.toLowerCase().includes(instructorSearch.toLowerCase()))
    );
  };

  const getMatchScore = (inst: any) => {
    const keywords = `${course.title} ${design.goals || ''} ${design.outline || ''}`.toLowerCase();
    return inst.expertise.filter((e: string) => keywords.includes(e.toLowerCase())).length;
  };

  const currentYear = new Date().getFullYear();
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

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

  const handleAIDesign = async () => {
    if (!confirm('AI 將根據目前的課程名稱與部門重新規劃設計，這將會覆蓋您目前的未儲存編輯。確定嗎？')) return;
    
    setGenerating(true);
    console.log("[Editor] Requesting AI Auto Design with Smart Instructor Matching for:", course.title);
    
    try {
      // 1. Prepare formatted instructor strings with expertise for AI context
      const formattedInstructors = instructors.map(inst => 
        `${inst.name} (專長: ${inst.expertise.join(', ')}${inst.institutionName ? `, 機構: ${inst.institutionName}` : ''})`
      );

      // 2. Fetch Providers
      const provSnap = await getDocs(collection(db, 'providers'));
      const availableProviders = provSnap.docs.map(d => d.data().name);

      // 3. Call AI Service
      const newDesign = await generateDetailedCourseDesign(
        course.title,
        course.competencies?.[0] || "專業技能發展",
        formattedInstructors,
        availableProviders
      );

      if (newDesign && typeof newDesign === 'object') {
        console.log("[Editor] AI Design received:", newDesign);
        
        // Ensure all required fields exist to avoid "hidden content" issues
        const sanitizedDesign = {
          ...design, // Keep existing if needed? No, user confirmed overwrite. 
          // But we merge with current design just in case some local fields aren't in AI output
          ...newDesign,
          title: newDesign.title || course.title,
          goals: newDesign.goals || '',
          outline: newDesign.outline || '',
          expectedResults: newDesign.expectedResults || '',
          methods: newDesign.methods || '',
          evaluation: newDesign.evaluation || '',
          recommendedInstructor: newDesign.recommendedInstructor || '',
          duration: newDesign.duration || ''
        };
        
        setDesign(sanitizedDesign);
        alert('✨ AI 已完成課程規劃！內容已更新至編輯區，請檢閱後各別調整或儲存。');
      } else {
        alert('⚠️ AI 生成內容格式不正確或失敗，請稍後再試。');
      }
    } catch (error) {
      console.error("AI Auto Design Error:", error);
      alert('❌ 自動設計過程中發生錯誤，這可能是由於 API 回傳不完整或網路逾時。');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async (isPublish: boolean = false) => {
    if (isPublish) setPublishing(true);
    else setSaving(true);
    
    console.log("[Editor] Starting save process for course:", course.id, "isPublish:", isPublish);
    
    try {
      const timestamp = new Date().toISOString();
      const currentVersion = course.currentVersion || 1;
      const nextVersionNum = currentVersion + 1;
      
      const newVersion: CourseVersion = {
        version: nextVersionNum,
        updatedAt: timestamp,
        design: { ...design },
        notes: isPublish ? `完成發布 v${nextVersionNum}` : `修訂課程內容草稿 v${nextVersionNum}`
      };

      // Also sync top-level fields for better querying and display
      const updates: any = {
        tnaDesign: design,
        startDate: startDate,
        dismissalNotes: dismissalNotes,
        description: design.goals ? design.goals.substring(0, 500) : course.description,
        instructor: design.recommendedInstructor || course.instructor,
        currentVersion: nextVersionNum,
        updatedAt: timestamp
      };

      if (isPublish) {
        updates.status = 'PLANNED';
      }

      const courseRef = doc(db, 'courses', course.id);
      
      await updateDoc(courseRef, {
        ...updates,
        versions: arrayUnion(newVersion)
      }).catch(err => {
        handleFirestoreError(err, OperationType.UPDATE, `courses/${course.id}`);
      });

      const updated: Course = {
        ...course,
        ...updates,
        versions: [...(course.versions || []), newVersion]
      };
      
      console.log("[Editor] Save successful, updating parent state");
      onUpdate(updated);
      
      if (isPublish) {
        if (course.status === 'PLANNING') {
          alert(`🚀 課程「${course.title}」已由主管確認並完成規格規劃！`);
        } else {
          alert(`🚀 課程「${course.title}」已正式發布！`);
        }
      } else {
        alert(`✅ 已儲存草稿版本 v${nextVersionNum}`);
      }
      
      onClose();
    } catch (error) {
      console.error("[Editor] Save design error:", error);
      alert('❌ 儲存失敗，請檢查資料庫權限或網路連線。');
    } finally {
      setSaving(false);
      setPublishing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <h2 className="text-xl font-bold text-slate-900">編輯課程設計 - {course.title}</h2>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-xs font-bold px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full uppercase tracking-wider">
                目前版本: v{course.currentVersion || 1}
              </span>
              <span className="text-xs text-slate-400">
                部門: {course.department}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={handleAIDesign}
              disabled={generating}
              className="px-4 py-2 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-xl text-xs font-bold flex items-center gap-2 transition-all border border-blue-100 disabled:opacity-50"
            >
              {generating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              AI 自動規劃
            </button>
            <button 
              onClick={() => setShowHistory(!showHistory)}
              className="p-2 text-slate-500 hover:bg-slate-100 rounded-full transition-colors relative"
              title="歷史版本"
            >
              <Clock size={20} />
            </button>
            <button 
              onClick={onClose}
              className="p-2 text-slate-500 hover:bg-slate-100 rounded-full transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            <div className="space-y-6">
              <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                  <FileText size={16} className="text-blue-500" /> 課程目標
                </label>
                <textarea 
                  value={design.goals || ''} 
                  onChange={e => setDesign({...design, goals: e.target.value})}
                  placeholder="請輸入課程目標..."
                  className="w-full h-32 p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm leading-relaxed"
                />
              </div>
              <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                  <CheckCircle size={16} className="text-green-500" /> 預期訓練成果
                </label>
                <textarea 
                  value={design.expectedResults || ''} 
                  onChange={e => setDesign({...design, expectedResults: e.target.value})}
                  placeholder="請輸入至少5項訓練成果，包含量化指標..."
                  className="w-full h-32 p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm leading-relaxed"
                />
              </div>
              <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                  <History size={16} className="text-indigo-500" /> 課程大綱
                </label>
                <textarea 
                  value={design.outline || ''} 
                  onChange={e => setDesign({...design, outline: e.target.value})}
                  placeholder="請輸入課程詳細大綱與子項目..."
                  className="w-full h-64 p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm leading-relaxed"
                />
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-blue-50/50 p-6 rounded-3xl border border-blue-100 shadow-sm">
                <label className="block text-sm font-bold text-blue-900 mb-4 flex items-center gap-2">
                  <Calendar size={18} /> 開課時期規劃 ({currentYear} 年度)
                </label>
                
                <div className="flex gap-2 p-1 bg-white rounded-xl mb-4 border border-blue-100 w-fit">
                  <button 
                    onClick={() => setDateType('MONTH')}
                    className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${dateType === 'MONTH' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400'}`}
                  >
                    僅選月份
                  </button>
                  <button 
                    onClick={() => setDateType('EXACT')}
                    className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${dateType === 'EXACT' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400'}`}
                  >
                    具體日期
                  </button>
                </div>

                {dateType === 'MONTH' ? (
                  <div className="grid grid-cols-4 gap-2">
                    {months.map(m => {
                      const monthStr = `${currentYear}-${String(m).padStart(2, '0')}`;
                      const isSelected = startDate === monthStr;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setStartDate(monthStr)}
                          className={`py-3 text-sm font-bold rounded-xl border transition-all ${
                            isSelected 
                              ? 'bg-blue-600 border-blue-600 text-white shadow-lg' 
                              : 'bg-white border-slate-100 text-slate-600 hover:border-blue-300'
                          }`}
                        >
                          {m}月
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <input 
                      type="date"
                      min={`${currentYear}-01-01`}
                      max={`${currentYear}-12-31`}
                      value={startDate.length === 10 ? startDate : ''}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full p-4 bg-white border border-blue-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-mono text-lg font-bold text-center"
                    />
                  </div>
                )}
              </div>

              <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-4 animate-fadeIn">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <label className="block text-sm font-black text-slate-800 flex items-center gap-2">
                    <Users size={18} className="text-blue-500" /> 預計授課對象 ({design.targetParticipants?.length || 0} 人)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowManualForm(!showManualForm)}
                    className="text-[11px] font-extrabold text-blue-600 hover:text-blue-800 flex items-center gap-1.5 bg-blue-50 hover:bg-blue-100/80 px-3 py-1.5 rounded-xl transition-all"
                  >
                    {showManualForm ? "📋 切換至名冊快速指派" : "✍️ 使用手動填寫成員"}
                  </button>
                </div>

                {/* Assigned Trainees List */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-slate-450 uppercase tracking-widest block">目前已指派課程之同仁名單</span>
                  <div className="max-h-48 overflow-y-auto space-y-2 pr-1 border border-slate-250 bg-white/80 p-3 rounded-2xl">
                    {(design.targetParticipants || []).map((p: any, idx: number) => (
                      <div key={idx} className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-100 shadow-sm group hover:border-slate-350 transition-all">
                        <div className="flex-1 grid grid-cols-1 md:grid-cols-4 gap-2 items-center">
                          <div className="text-[10px] font-bold text-indigo-600 bg-indigo-50/80 px-2 py-0.5 rounded-lg border border-indigo-100 max-w-fit truncate" title={p.dept}>
                            {p.dept || '未指定部門'}
                          </div>
                          <div className="text-xs font-semibold text-slate-700 truncate">
                            {p.title || '未指定職稱'}
                          </div>
                          <div className="text-xs font-bold text-slate-905 flex items-center gap-1.5">
                            {p.name}
                            {p.employeeId && (
                              <span className="text-[9px] font-mono font-medium text-slate-400 bg-slate-150 px-1.5 py-0.2 rounded">
                                {p.employeeId}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            {p.email || ''}
                          </div>
                        </div>
                        <button 
                          type="button"
                          onClick={() => {
                            const newList = [...(design.targetParticipants || [])];
                            newList.splice(idx, 1);
                            setDesign({...design, targetParticipants: newList});
                          }}
                          className="p-1 px-2.5 text-xs text-slate-400 hover:bg-red-50 hover:text-red-500 rounded-lg transition-colors flex items-center gap-1 font-bold"
                        >
                          <X size={12} /> 移除
                        </button>
                      </div>
                    ))}
                    {(!design.targetParticipants || design.targetParticipants.length === 0) && (
                      <div className="text-center py-6 bg-slate-100/30 rounded-xl border border-dashed border-slate-200">
                        <p className="text-xs text-slate-400">尚未指派對象，請使用下方名冊指派或手動新增人員</p>
                      </div>
                    )}
                  </div>
                </div>

                {!showManualForm ? (
                  /* Option A: Fast Select from Employee DB with Search, Dept Filters & Bulk Add */
                  <div className="pt-2 space-y-4">
                    <div className="bg-white p-4 rounded-3xl border border-slate-200 space-y-3 shadow-inner">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                        <h4 className="text-xs font-black text-slate-800">全公司同仁快速指派名錄</h4>
                      </div>

                      {/* Filter Row */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                        <div className="md:col-span-5">
                          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                            關鍵字搜尋 (支援姓名 | 員工編號 | 職稱)
                          </label>
                          <div className="relative">
                            <input 
                              type="text"
                              value={participantSearch}
                              onChange={(e) => setParticipantSearch(e.target.value)}
                              placeholder="輸入同仁姓名或職工代號..."
                              className="w-full pl-8 pr-3 py-2 bg-slate-100 hover:bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-xs font-medium transition-all"
                            />
                            <Search size={13} className="absolute left-2.5 top-3 text-slate-400" />
                          </div>
                        </div>

                        <div className="md:col-span-4">
                          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                            按部門快速篩選
                          </label>
                          <select 
                            value={selectedDeptFilter}
                            onChange={(e) => setSelectedDeptFilter(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-xs font-medium"
                          >
                            <option value="">-- ⚠️ 點選部門以自動載入人員 --</option>
                            {departments.map(dept => (
                              <option key={dept} value={dept}>{dept}</option>
                            ))}
                          </select>
                        </div>

                        <div className="md:col-span-3">
                          {selectedDeptFilter && (
                            <button
                              type="button"
                              onClick={addAllDeptEmployees}
                              className="w-full py-2 bg-indigo-600 hover:bg-indigo-750 text-white rounded-xl text-xs font-black transition-all shadow-md hover:shadow-indigo-500/10 flex items-center justify-center gap-1.5"
                            >
                              一鍵全選指派 👥
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Candidate Directory Scroller */}
                      <div className="mt-2 text-xs border border-slate-200 rounded-2xl bg-slate-50/50 overflow-hidden">
                        <div className="bg-slate-150/70 px-4 py-2 border-b border-slate-200 text-[10px] font-black text-slate-600 uppercase tracking-widest flex justify-between items-center bg-slate-100">
                          <span>員工名錄 ({employeesLoading ? '載入中...' : `${employees.filter(emp => {
                            const matchesSearch = participantSearch ? (emp.name?.toLowerCase().includes(participantSearch.toLowerCase()) || emp.employeeId?.toLowerCase().includes(participantSearch.toLowerCase()) || emp.title?.toLowerCase().includes(participantSearch.toLowerCase()) || emp.email?.toLowerCase().includes(participantSearch.toLowerCase())) : true;
                            const matchesDept = selectedDeptFilter ? (getCleanDept(emp.department || '') === getCleanDept(selectedDeptFilter)) : true;
                            return matchesSearch && matchesDept;
                          }).length} 員 符合`})</span>
                          {employees.length === 0 && !employeesLoading && (
                            <span className="text-rose-500 font-extrabold animate-pulse">⚠️ 員工資料庫無資料，請先至員工管理匯入</span>
                          )}
                        </div>

                        <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 bg-white">
                          {employeesLoading ? (
                            <div className="flex items-center justify-center py-8 text-slate-400 gap-2">
                              <Loader2 size={16} className="animate-spin" />
                              連線讀取同仁資料庫中...
                            </div>
                          ) : (
                            employees.filter(emp => {
                              const matchesSearch = participantSearch ? (
                                emp.name?.toLowerCase().includes(participantSearch.toLowerCase()) ||
                                emp.employeeId?.toLowerCase().includes(participantSearch.toLowerCase()) ||
                                emp.title?.toLowerCase().includes(participantSearch.toLowerCase()) ||
                                emp.email?.toLowerCase().includes(participantSearch.toLowerCase())
                              ) : true;
                              const matchesDept = selectedDeptFilter ? (
                                getCleanDept(emp.department || '') === getCleanDept(selectedDeptFilter)
                              ) : true;
                              return matchesSearch && matchesDept;
                            }).map(emp => {
                              const isAdded = (design.targetParticipants || []).some((p: any) => 
                                (p.employeeId && p.employeeId === emp.employeeId) || 
                                (p.name === emp.name && getCleanDept(p.dept) === getCleanDept(emp.department))
                              );
                              return (
                                <div key={emp.id} className="p-3 flex items-center justify-between hover:bg-slate-50 transition-colors">
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-bold text-slate-800">{emp.name}</span>
                                      <span className="text-[9px] font-mono text-slate-450 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                                        {emp.employeeId}
                                      </span>
                                      <span className="text-[10px] font-black text-slate-550 bg-slate-50 px-2 py-0.5 rounded-full border border-slate-200">
                                        {emp.department}
                                      </span>
                                    </div>
                                    <div className="text-[10px] text-slate-500 font-semibold">
                                      {emp.title} · <span className="font-mono text-slate-400">{emp.email}</span>
                                    </div>
                                  </div>
                                  
                                  {isAdded ? (
                                    <button
                                      type="button"
                                      onClick={() => removeTraineeByEmployeeId(emp.employeeId, emp.name)}
                                      className="px-2.5 py-1.5 border border-emerald-250 bg-emerald-50 text-emerald-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 rounded-lg text-[10px] font-extrabold transition-all flex items-center gap-1 group"
                                    >
                                      <span className="group-hover:hidden">已指派 ✔️</span>
                                      <span className="hidden group-hover:inline">取消指派 ✕</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => addTrainee(emp)}
                                      className="px-3 py-1.5 bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white border border-blue-200 hover:border-blue-500 rounded-lg text-[10px] font-bold transition-all"
                                    >
                                      + 快速指派
                                    </button>
                                  )}
                                </div>
                              );
                            })
                          )}

                          {employees.filter(emp => {
                            const matchesSearch = participantSearch ? (
                              emp.name?.toLowerCase().includes(participantSearch.toLowerCase()) ||
                              emp.employeeId?.toLowerCase().includes(participantSearch.toLowerCase()) ||
                              emp.title?.toLowerCase().includes(participantSearch.toLowerCase()) ||
                              emp.email?.toLowerCase().includes(participantSearch.toLowerCase())
                            ) : true;
                            const matchesDept = selectedDeptFilter ? (
                              getCleanDept(emp.department || '') === getCleanDept(selectedDeptFilter)
                            ) : true;
                            return matchesSearch && matchesDept;
                          }).length === 0 && !employeesLoading && (
                            <div className="text-center py-8 text-slate-400">
                              無相符的同仁名錄。您可以改換篩選條件，或在右上方切換為手動新增。
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Option B: Legacy Manual Add (as Fallback) */
                  <div className="pt-2 border-t border-slate-200 flex flex-col gap-3 animate-fadeIn">
                    <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-100 max-w-fit block">
                      📌 手動新增模式（適合填寫臨聘人員、非員工系統名冊內同仁資料）
                    </span>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">部門</label>
                        <select 
                          id="new-participant-dept"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-xs font-medium"
                        >
                          <option value="">請選擇部門</option>
                          {departments.map(dept => (
                            <option key={dept} value={dept}>{dept}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">職稱</label>
                        <input 
                          type="text"
                          id="new-participant-title"
                          placeholder="如: 課長、組員"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-xs font-medium"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">姓名</label>
                        <div className="flex gap-2">
                          <input 
                            type="text"
                            id="new-participant-name"
                            placeholder="輸入姓名..."
                            className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-xs font-medium"
                          />
                          <button 
                            type="button"
                            onClick={() => {
                              const deptEl = document.getElementById('new-participant-dept') as HTMLSelectElement;
                              const titleEl = document.getElementById('new-participant-title') as HTMLInputElement;
                              const nameEl = document.getElementById('new-participant-name') as HTMLInputElement;
                              
                              if (!nameEl.value) {
                                alert('請填寫姓名');
                                return;
                              }

                              const newParticipant = {
                                dept: deptEl.value,
                                title: titleEl.value,
                                name: nameEl.value,
                                employeeId: ''
                              };

                              setDesign({
                                ...design, 
                                targetParticipants: [...(design.targetParticipants || []), newParticipant]
                              });

                              // Reset
                              titleEl.value = '';
                              nameEl.value = '';
                            }}
                            className="px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1"
                          >
                            <Plus size={14} /> 新增
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                  <label className="block text-sm font-bold text-slate-700 mb-2">訓練方法</label>
                  <textarea 
                    value={design.methods || ''} 
                    onChange={e => setDesign({...design, methods: e.target.value})}
                    placeholder="如：工作坊、個案..."
                    className="w-full h-24 p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
                  />
                </div>
                <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                  <label className="block text-sm font-bold text-slate-700 mb-2">評估方式</label>
                  <textarea 
                    value={design.evaluation || ''} 
                    onChange={e => setDesign({...design, evaluation: e.target.value})}
                    placeholder="如：L1 滿度、L2 測驗..."
                    className="w-full h-24 p-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
                  />
                </div>
              </div>

              <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">課程說明</label>
                  <select 
                    value={design.courseDescriptionType || ''} 
                    onChange={e => setDesign({...design, courseDescriptionType: e.target.value})}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium"
                  >
                    <option value="">請選擇課程說明</option>
                    <option value="外部課程">外部課程</option>
                    <option value="新提案課程">新提案課程</option>
                    <option value="現有課程">現有課程</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">預計訓練類型</label>
                  <select 
                    value={design.trainingType || ''} 
                    onChange={e => setDesign({...design, trainingType: e.target.value})}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium"
                  >
                    <option value="">請選擇訓練類型</option>
                    <option value="外師內訓">外師內訓</option>
                    <option value="內師內訓">內師內訓</option>
                    <option value="外訓">外訓</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">上課方式</label>
                  <select 
                    value={design.deliveryType || ''} 
                    onChange={e => setDesign({...design, deliveryType: e.target.value})}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium"
                  >
                    <option value="">請選擇上課方式</option>
                    <option value="實體課程">實體課程</option>
                    <option value="線上課程">線上課程</option>
                    <option value="混和課程">混和課程</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-slate-700 mb-1">課程類別</label>
                  <select 
                    value={design.courseCategory || ''} 
                    onChange={e => setDesign({...design, courseCategory: e.target.value})}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium"
                  >
                    <option value="">請選擇課程類別</option>
                    <optgroup label="類別一 職前專業訓練">
                      <option value="1-1 職前基本通識訓練">1-1 職前基本通識訓練</option>
                      <option value="1-2 一般職業安全衛生訓練">1-2 一般職業安全衛生訓練</option>
                      <option value="1-3 工作職掌說明">1-3 工作職掌說明</option>
                    </optgroup>
                    <optgroup label="類別二 在職專業訓練">
                      <option value="2-1 一般通識訓練(工作態度及職場倫理)">2-1 一般通識訓練(工作態度及職場倫理)</option>
                      <option value="2-2 基礎技能訓練(單位管理辦法及單位績效標準)">2-2 基礎技能訓練(單位管理辦法及單位績效標準)</option>
                      <option value="2-3 專業技能(部門初階職務)">2-3 專業技能(部門初階職務)</option>
                      <option value="2-4 專業技能(部門中階職務)">2-4 專業技能(部門中階職務)</option>
                      <option value="2-5 專業技能(部門高階職務)">2-5 專業技能(部門高階職務)</option>
                      <option value="2-6 法遵訓練(勞安衛訓練、消防訓練等等)">2-6 法遵訓練(勞安衛訓練、消防訓練等等)</option>
                    </optgroup>
                    <optgroup label="類別三 儲備專業訓練">
                      <option value="3-1 晉升管理階(組級)培訓">3-1 晉升管理階(組級)培訓</option>
                      <option value="3-2 晉升管理階(課級)培訓">3-2 晉升管理階(課級)培訓</option>
                      <option value="3-3 晉升管理階(理級)培訓">3-3 晉升管理階(理級)培訓</option>
                      <option value="3-4 關鍵人才培訓">3-4 關鍵人才培訓</option>
                    </optgroup>
                    <optgroup label="類別四 內部講師訓練">
                      <option value="4 內部講師訓練">4 內部講師訓練</option>
                    </optgroup>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">預計上課地點</label>
                  <div className="flex gap-2">
                    <select 
                      value={design.locationType || ''} 
                      onChange={e => setDesign({...design, locationType: e.target.value})}
                      className="flex-1 px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium"
                    >
                      <option value="">請選擇地點</option>
                      <option value="太平廠">太平廠</option>
                      <option value="彰濱廠">彰濱廠</option>
                      <option value="其他">其他 (請手動輸入)</option>
                    </select>
                    {design.locationType === '其他' && (
                      <input 
                        type="text"
                        value={design.locationCustom || ''}
                        onChange={e => setDesign({...design, locationCustom: e.target.value})}
                        placeholder="請輸入地點..."
                        className="flex-1 px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium"
                      />
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">預計訓練費用</label>
                  <div className="flex gap-2">
                    <input 
                      type="number"
                      value={design.trainingCost || ''} 
                      onChange={e => setDesign({...design, trainingCost: e.target.value})}
                      placeholder="費用"
                      className="flex-1 px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium"
                    />
                    <select 
                      value={design.trainingCostUnit || ''} 
                      onChange={e => setDesign({...design, trainingCostUnit: e.target.value})}
                      className="w-24 px-2 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-xs font-medium"
                    >
                      <option value="每小時">每小時</option>
                      <option value="每人">每人</option>
                      <option value="每堂課">每堂課</option>
                      <option value="其他">其他</option>
                    </select>
                    {design.trainingCostUnit === '其他' && (
                      <input 
                        type="text"
                        value={design.trainingCostUnitCustom || ''}
                        onChange={e => setDesign({...design, trainingCostUnitCustom: e.target.value})}
                        placeholder="單位..."
                        className="w-20 px-2 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-xs font-medium"
                      />
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">建議講師</label>
                  <div className="flex gap-2">
                    <input 
                      type="text"
                      value={design.recommendedInstructor || ''} 
                      onChange={e => setDesign({...design, recommendedInstructor: e.target.value})}
                      placeholder="手動輸入或從資料庫挑選"
                      className="flex-1 px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium"
                    />
                    <button 
                      type="button"
                      onClick={() => setIsInstructorPickerOpen(true)}
                      className="px-4 bg-slate-100 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-200 transition-all flex items-center gap-2 text-xs font-bold"
                    >
                      <Search size={14} />
                      遴選
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">建議時數</label>
                  <input 
                    type="text"
                    value={design.duration || ''} 
                    onChange={e => setDesign({...design, duration: e.target.value})}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium"
                  />
                </div>
              </div>

              {/* Dismissal Notes Field */}
              <div className="bg-red-50 p-6 rounded-3xl border border-red-100">
                <label className="block text-sm font-bold text-red-900 mb-2 flex items-center gap-2">
                  <X size={16} /> 部門不挑選原因備註
                </label>
                <textarea 
                  value={dismissalNotes} 
                  onChange={e => setDismissalNotes(e.target.value)}
                  placeholder="若此課程暫不考慮開課，請在此填寫原因..."
                  className="w-full h-24 p-4 bg-white border border-red-200 rounded-2xl focus:ring-2 focus:ring-red-500 outline-none transition-all text-sm leading-relaxed"
                />
              </div>
            </div>
          </div>
        </div>

        {showHistory && (
          <div className="absolute right-0 top-[88px] bottom-0 w-80 bg-slate-50 border-l border-slate-200 shadow-xl p-4 overflow-y-auto z-10 animate-in slide-in-from-right duration-300">
            <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Clock size={16} /> 版本紀錄
            </h3>
            <div className="space-y-3">
              {(course.versions || []).slice().reverse().map((v, idx) => (
                <div key={idx} className="p-3 bg-white rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-blue-600">v{v.version}</span>
                    <span className="text-[10px] text-slate-400">
                      {format(new Date(v.updatedAt), 'yyyy/MM/dd HH:mm', { locale: zhTW })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 italic mb-2">{v.notes || '無備註'}</p>
                  <button 
                    onClick={() => {
                      if(confirm(`確定要還原到版本 v${v.version} 嗎？`)) {
                        setDesign(v.design);
                        setShowHistory(false);
                      }
                    }}
                    className="w-full py-1.5 text-[10px] font-bold text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded border border-slate-100 transition-colors"
                  >
                    還原此內容至編輯區
                  </button>
                </div>
              ))}
              {(!course.versions || course.versions.length === 0) && (
                <div className="text-center py-10">
                  <p className="text-xs text-slate-400">尚無修訂版本</p>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex justify-end gap-3">
          <button 
            onClick={onClose}
            className="px-6 py-2.5 font-bold text-slate-500 hover:bg-slate-200 rounded-2xl transition-all"
          >
            取消
          </button>
          <button 
            onClick={() => handleSave(false)}
            disabled={saving || publishing}
            className="px-6 py-2.5 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold rounded-2xl shadow-sm disabled:opacity-50 flex items-center gap-2 transition-all"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            儲存草稿
          </button>
          <button 
            onClick={() => handleSave(true)}
            disabled={saving || publishing}
            className="px-8 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl shadow-lg shadow-blue-500/20 disabled:opacity-50 flex items-center gap-2 transition-all"
          >
            {publishing ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            {course.status === 'PLANNING' ? '確認並完成規劃' : '正式發布'}
          </button>
        </div>
      </div>

      {/* Instructor Picker Modal */}
      {isInstructorPickerOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
          >
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div>
                <h3 className="text-xl font-bold text-slate-900">從講師資料庫遴選</h3>
                <p className="text-xs text-slate-500">檢視講師資歷與遴選資格以符合開課需求</p>
              </div>
              <button 
                onClick={() => setIsInstructorPickerOpen(false)}
                className="p-2 hover:bg-slate-200 rounded-full transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <div className="p-4 border-b border-slate-100">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="text"
                  placeholder="搜尋姓名或專長領域..."
                  value={instructorSearch}
                  onChange={(e) => setInstructorSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {filteredInstructorsByRelevancy().length > 0 ? (
                filteredInstructorsByRelevancy().map(inst => {
                  const score = getMatchScore(inst);
                  return (
                    <div 
                      key={inst.id}
                      className={`p-4 border rounded-2xl hover:border-blue-500 hover:bg-blue-50/30 transition-all group relative ${
                        score > 0 ? 'border-blue-100 bg-blue-50/10' : 'border-slate-200'
                      }`}
                    >
                      {score > 0 && !instructorSearch && (
                        <div className="absolute -top-2 left-4 px-2 py-0.5 bg-blue-600 text-white text-[10px] font-bold rounded-full shadow-sm">
                          AI 推薦符合專長
                        </div>
                      )}
                      
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">{inst.name}</span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              inst.type === 'INTERNAL' ? 'bg-emerald-100 text-emerald-700' :
                              'bg-blue-100 text-blue-700'
                            }`}>
                              {inst.type === 'INTERNAL' ? '內部' : inst.type === 'EXTERNAL' ? '外部' : '機構'}
                            </span>
                          </div>
                          {inst.institutionName && <p className="text-xs text-slate-500">{inst.institutionName}</p>}
                          
                          <div className="mt-2 flex flex-wrap gap-1">
                            {inst.expertise.map((exp, i) => {
                              const isMatch = `${course.title} ${design.goals || ''} ${design.outline || ''}`.toLowerCase().includes(exp.toLowerCase());
                              return (
                                <span 
                                  key={i} 
                                  className={`text-[10px] px-2 py-0.5 rounded border transition-colors ${
                                    isMatch 
                                      ? 'bg-blue-100 border-blue-200 text-blue-700 font-bold' 
                                      : 'bg-white border-slate-200 text-slate-600'
                                  }`}
                                >
                                  {exp}
                                </span>
                              );
                            })}
                          </div>

                        {inst.qualifications && inst.qualifications.length > 0 && (
                          <div className="mt-2 flex items-start gap-1 p-2 bg-amber-50 rounded-lg border border-amber-100">
                            <Info size={12} className="text-amber-500 mt-0.5" />
                            <div>
                              <p className="text-[10px] font-bold text-amber-700">遴選資格 / 認證:</p>
                              <p className="text-[10px] text-amber-600">{inst.qualifications.join(', ')}</p>
                            </div>
                          </div>
                        )}
                      </div>
                      <button 
                        onClick={() => {
                          setDesign({...design, recommendedInstructor: inst.name});
                          setIsInstructorPickerOpen(false);
                        }}
                        className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 transition-all opacity-0 group-hover:opacity-100"
                      >
                        選用此講師
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
                <div className="text-center py-10">
                  <p className="text-sm text-slate-400">找不到符合規則的講師，請嘗試不同關鍵字或是從外部尋找。</p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
