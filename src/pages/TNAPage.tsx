import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { generateTNADirections, generateDetailedCourseDesign } from '../services/geminiService';
import { collection, addDoc, query, where, getDocs, orderBy, deleteDoc, doc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../components/AuthContext';
import { useTNA } from '../contexts/TNAContext';
import { 
  Target, 
  Lightbulb, 
  ChevronRight, 
  Sparkles, 
  FileText, 
  Save, 
  Loader2,
  CheckCircle,
  BookOpen,
  History,
  Trash2,
  Clock,
  User,
  FileDown,
  Users
} from 'lucide-react';
import { exportTNAReport, exportCourseDesignDoc, exportConsolidatedDepartmentalPlan } from '../lib/exportUtils';

export const TNAPage: React.FC = () => {
  const { profile } = useAuth();
  const {
    vision, setVision,
    directions, setDirections,
    selectedDirection, setSelectedDirection,
    selectedCourseTitle, setSelectedCourseTitle,
    courseDesign, setCourseDesign,
    selectedBatchCourses, setSelectedBatchCourses,
    courseDeptMap, setCourseDeptMap,
    designCache, setDesignCache
  } = useTNA();

  const [loading, setLoading] = useState(false);
  const [designLoading, setDesignLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [historySearch, setHistorySearch] = useState('');
  const [savingTNA, setSavingTNA] = useState(false);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);

  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedSupervisorId, setSelectedSupervisorId] = useState<string>('');
  const [simulatedEmail, setSimulatedEmail] = useState<{
    isOpen: boolean;
    supervisorName: string;
    supervisorEmail: string;
    courseTitle: string;
    courseId: string;
  } | null>(null);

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

  const toggleCourseSelection = (title: string, defaultDept?: string) => {
    setSelectedBatchCourses(prev => {
      if (prev.includes(title)) {
        return prev.filter(t => t !== title);
      } else {
        if (!courseDeptMap[title] && defaultDept) {
          setCourseDeptMap(m => ({ ...m, [title]: defaultDept }));
        }
        return [...prev, title];
      }
    });
  };

  const handleBatchExport = async () => {
    if (selectedBatchCourses.length === 0) return;
    setIsBatchProcessing(true);
    setBatchProgress(0);

    const groupedDesigns: Record<string, any[]> = {};
    const total = selectedBatchCourses.length;
    let successCount = 0;
    let alreadyExistsCount = 0;

    try {
      const instQuery = query(collection(db, 'users'), where('role', '==', 'INSTRUCTOR'));
      const instSnap = await getDocs(instQuery);
      const availableInstructors = instSnap.docs.map(d => d.data().name);

      const provSnap = await getDocs(collection(db, 'providers'));
      const availableProviders = provSnap.docs.map(d => d.data().name);

      for (let i = 0; i < total; i++) {
        const title = selectedBatchCourses[i];
        let design = designCache[title];

        // 1. Generate design if not in cache
        if (!design) {
          const parentDir = directions.find(d => (d.recommendedCourseTitles || []).includes(title));
          const dirTitle = parentDir?.title || '通用發展';

          design = await generateDetailedCourseDesign(
            title,
            dirTitle,
            availableInstructors,
            availableProviders
          );
          if (design) {
            setDesignCache(prev => ({ ...prev, [title]: design }));
          }
        }

        const safeDesign = design || { title: title, goals: "待開發之培訓課程設計案。" };
        const rawDept = courseDeptMap[title] || safeDesign.targetDepartment || '未分類客制部門';
        const formattedDept = rawDept.replace(/[∟\s]/g, '').trim();
        const parentDir = directions.find(d => (d.recommendedCourseTitles || []).includes(title));
        const dirTitle = parentDir?.title || '通用發展';

        // 2. Prepare course data
        const courseData = {
          title: safeDesign.title || title,
          description: safeDesign.goals ? safeDesign.goals.substring(0, 300) : "由 TNA 系統導入之培訓課程。",
          department: formattedDept,
          instructor: safeDesign.recommendedInstructor || "洽詢中",
          type: 'OFFLINE',
          status: 'PLANNING' as const,
          competencies: [dirTitle],
          tnaDesign: safeDesign,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        // 3. Check for existing course to avoid duplicates
        try {
          const checkQ = query(
            collection(db, 'courses'), 
            where('title', '==', courseData.title)
          );
          const checkSnap = await getDocs(checkQ);
          
          let existsAndActive = false;
          checkSnap.forEach(doc => {
            const data = doc.data();
            if (data.status !== 'SKIPPED') {
              existsAndActive = true;
            }
          });

          if (!existsAndActive) {
            // 4. Perform Transfer (Add or Update if was skipped)
            await addDoc(collection(db, 'courses'), courseData).catch(err => {
              handleFirestoreError(err, OperationType.WRITE, 'courses');
            });
            safeDesign.transferStatus = "成功導入課程模組 (新備課)";
            successCount++;
          } else {
            safeDesign.transferStatus = "課程已存在且進行中 (略過重複導入)";
            alreadyExistsCount++;
          }
        } catch (dbError) {
          console.error("DB Check error during export:", dbError);
          safeDesign.transferStatus = "導入失敗 (資料庫連線錯誤)";
        }

        // 5. Group for final report
        const deptKey = courseDeptMap[title] || safeDesign.targetDepartment || '未分類客制部門';
        if (!groupedDesigns[deptKey]) groupedDesigns[deptKey] = [];
        groupedDesigns[deptKey].push(safeDesign);
        
        setBatchProgress(Math.round(((i + 1) / total) * 100));
      }

      // 6. Execute Export
      await exportConsolidatedDepartmentalPlan(groupedDesigns);
      
      alert(`🎉 任務完成！\n本次匯出：${total} 門課程\n新導入備課：${successCount} 門\n已存在略過：${alreadyExistsCount} 門\n\n報告中已自動註記每門課程的備課移轉結果。`);
      
      if (successCount > 0 && confirm('是否現在前往課程模組確認結果？')) {
        window.location.href = '/courses';
      }
    } catch (error) {
      console.error("Batch process error:", error);
      alert('批次處理報告與轉移時發生錯誤。');
    } finally {
      setIsBatchProcessing(false);
      setBatchProgress(0);
    }
  };

  useEffect(() => {
    const fetchHistory = async () => {
      if (!profile) return;
      try {
        const currentYear = new Date().getFullYear().toString();
        const startOfYear = `${currentYear}-01-01T00:00:00.000Z`;
        
        const q = query(
          collection(db, 'tna_results'), 
          where('authorId', '==', profile.uid),
          where('createdAt', '>=', startOfYear),
          orderBy('createdAt', 'desc')
        );
        const snap = await getDocs(q);
        setHistory(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (error) {
        console.error("Fetch history error:", error);
      }
    };

    const fetchEmployeesList = async () => {
      try {
        const snap = await getDocs(collection(db, 'employees'));
        setEmployees(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (error) {
        console.error("Fetch employees error in TNA:", error);
      }
    };

    fetchHistory();
    fetchEmployeesList();
  }, [profile]);

  const presets = [
    { title: '數位轉型', content: '公司未來三年致力於數位轉型，提升 40% 的作業效率，並將所有溝通流程雲端化。' },
    { title: 'ESG 永續', content: '達成供應鏈綠色轉型，落實碳盤查機制，並在 2030 年前達成淨零排放目標。' },
    { title: 'AI 賦能', content: '導入生成式 AI 提升全體員工生產力，開發 AI 輔助決策工具，重塑客戶服務體驗。' }
  ];

  const handleGenerateDirections = async (customVision?: string) => {
    const finalVision = customVision || vision;
    if (!finalVision.trim()) return;
    setVision(finalVision);
    setLoading(true);
    setDirections([]);
    setSelectedDirection(null);
    setCourseDesign(null);
    
    try {
      const result = await generateTNADirections(finalVision);
      const newDirections = result.directions || [];
      setDirections(newDirections);

      // Automatically save to history on every successful generation
      if (profile && newDirections.length > 0) {
        const timestamp = new Date().toISOString();
        const docRef = await addDoc(collection(db, 'tna_results'), {
          vision: finalVision,
          directions: newDirections,
          authorId: profile.uid,
          createdAt: timestamp,
          autoSaved: true,
          assignments: courseDeptMap
        });
        setHistory(prev => [{ 
          id: docRef.id, 
          vision: finalVision, 
          directions: newDirections, 
          createdAt: timestamp,
          autoSaved: true,
          assignments: courseDeptMap
        }, ...prev]);
      }
    } catch (error) {
      console.error("Generate directions error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTNA = async () => {
    if (!directions.length || !profile) return;
    setSavingTNA(true);
    try {
      const docRef = await addDoc(collection(db, 'tna_results'), {
        vision,
        directions,
        authorId: profile.uid,
        createdAt: new Date().toISOString(),
        assignments: courseDeptMap
      });
      setHistory([{ id: docRef.id, vision, directions, createdAt: new Date().toISOString(), assignments: courseDeptMap }, ...history]);
      alert('分析結果與指派紀錄已成功儲存！');
    } catch (error) {
      console.error("Save TNA error:", error);
      alert('儲存失敗。');
    } finally {
      setSavingTNA(false);
    }
  };

  const loadFromHistory = (item: any) => {
    setVision(item.vision);
    setDirections(item.directions);
    setCourseDeptMap(item.assignments || {});
    setSelectedDirection(null);
    setCourseDesign(null);
    setSelectedBatchCourses([]);
  };

  const filteredHistory = history.filter(item => 
    item.vision.toLowerCase().includes(historySearch.toLowerCase())
  );

  const handleSelectDirection = (dir: any) => {
    setSelectedDirection(dir);
    setSelectedCourseTitle(null);
    setCourseDesign(null);
  };

  const handleSelectCourse = async (courseTitle: string) => {
    if (!selectedDirection) return;
    setSelectedCourseTitle(courseTitle);
    setDesignLoading(true);
    setCourseDesign(null);

    try {
      const instQuery = query(collection(db, 'users'), where('role', '==', 'INSTRUCTOR'));
      const instSnap = await getDocs(instQuery);
      const availableInstructors = instSnap.docs.map(d => d.data().name);

      const provSnap = await getDocs(collection(db, 'providers'));
      const availableProviders = provSnap.docs.map(d => d.data().name);

      const design = await generateDetailedCourseDesign(
        courseTitle, 
        selectedDirection.title, 
        availableInstructors, 
        availableProviders
      );
      setCourseDesign(design);
      setDesignCache(prev => ({ ...prev, [courseTitle]: design }));
    } catch (error) {
      console.error("Fetch resources error:", error);
    } finally {
      setDesignLoading(false);
    }
  };

  const handleImportToSystem = async () => {
    if (!courseDesign) return;
    setImporting(true);
    try {
      // Check for duplicate first
      const checkQ = query(collection(db, 'courses'), where('title', '==', courseDesign.title));
      const checkSnap = await getDocs(checkQ);
      
      let existsAndActive = false;
      checkSnap.forEach(doc => {
        if (doc.data().status !== 'SKIPPED') existsAndActive = true;
      });

      if (existsAndActive) {
        alert(`「${courseDesign.title}」已存在於系統中且非略過狀態，無需重複導入。`);
        setImporting(false);
        return;
      }

      const rawDept = courseDeptMap[selectedCourseTitle || ''] || courseDesign.targetDepartment || '未分類客制部門';
      const formattedDept = rawDept.replace(/[∟\s]/g, '').trim();

      const supervisor = employees.find(e => e.id === selectedSupervisorId);

      const courseData: any = {
        title: courseDesign.title,
        description: courseDesign.goals ? courseDesign.goals.substring(0, 300) : "由 TNA 系統導入之培訓課程。",
        department: formattedDept,
        instructor: courseDesign.recommendedInstructor || '待分派',
        type: 'OFFLINE',
        status: 'PLANNING',
        competencies: [selectedDirection?.title || '專業成長'],
        tnaDesign: courseDesign,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        supervisorId: supervisor ? supervisor.id : null,
        supervisorEmployeeId: supervisor ? supervisor.employeeId : null,
        supervisorName: supervisor ? supervisor.name : null,
        supervisorEmail: supervisor ? supervisor.email : null,
        isDesignLinkSent: supervisor ? true : false,
        sentLinkAt: supervisor ? new Date().toISOString() : null,
      };

      const addedDoc = await addDoc(collection(db, 'courses'), courseData).catch(err => {
        handleFirestoreError(err, OperationType.WRITE, 'courses');
      });
      const newCourseId = addedDoc ? addedDoc.id : '';

      if (supervisor && newCourseId) {
        setSimulatedEmail({
          isOpen: true,
          supervisorName: supervisor.name,
          supervisorEmail: supervisor.email,
          courseTitle: courseData.title,
          courseId: newCourseId
        });
      } else {
        alert(`已成功將「${courseDesign.title}」導入開課管理系統！\n分派部門：${formattedDept}`);
        if (confirm('是否現在前往課程模組確認？')) {
          window.location.href = '/courses';
        }
      }
    } catch (error) {
      console.error("Import error:", error);
      alert('導入失敗。');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-20">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-2">
            <Target className="text-blue-600" />
            訓練需求分析 (TNA)
          </h1>
          <p className="text-slate-500">基於組織策略產出具體的培訓發展計畫</p>
        </div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
        {/* Left: Input & History */}
        <div className="xl:col-span-1 space-y-6">
          <section className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col h-full max-h-[600px]">
            <div className="flex flex-col gap-4 mb-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <History size={18} className="text-blue-500" />
                分析歷史
              </h3>
              <div className="relative">
                <input 
                  type="text" 
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="搜尋歷史紀錄..."
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500/20 outline-none transition-all"
                />
                <Target size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            <div className="space-y-2 overflow-y-auto pr-2 flex-1 scrollbar-thin scrollbar-thumb-slate-200">
              {filteredHistory.map((item) => (
                <div 
                  key={item.id} 
                  className="group bg-white rounded-xl border border-transparent hover:border-blue-100 hover:bg-blue-50/30 transition-all"
                >
                  <button
                    onClick={() => loadFromHistory(item)}
                    className="w-full p-3 text-left overflow-hidden"
                  >
                    <p className="text-xs font-bold text-slate-900 line-clamp-2 mb-1 group-hover:text-blue-700 transition-colors">
                      {item.vision}
                    </p>
                    <div className="flex items-center gap-2">
                      <p className="text-[10px] text-slate-400">
                        {new Date(item.createdAt).toLocaleDateString()} {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                      {item.autoSaved && (
                        <span className="text-[8px] bg-slate-200 text-slate-500 px-1 rounded">自動儲存</span>
                      )}
                    </div>
                  </button>
                </div>
              ))}
              {filteredHistory.length === 0 && (
                <div className="text-center py-10">
                  <p className="text-xs text-slate-400 italic">
                    {historySearch ? '找不到相符的紀錄' : '尚無儲存紀錄'}
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right: Main Content */}
        <div className="xl:col-span-3 space-y-8">
          <section className="bg-white p-8 rounded-4xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <label className="block text-sm font-bold text-slate-700">組織願景與策略目標</label>
              <div className="flex gap-2">
                {presets.map(p => (
                  <button 
                    key={p.title}
                    onClick={() => handleGenerateDirections(p.content)}
                    className="text-[10px] px-2 py-1 bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-600 rounded-lg transition-all font-bold uppercase tracking-wider"
                  >
                    範本: {p.title}
                  </button>
                ))}
              </div>
            </div>
            <textarea 
              value={vision}
              onChange={(e) => setVision(e.target.value)}
              placeholder="例如：公司未來三年致力於數位轉型，提升 40% 的作業效率，並在 ESG 指標上達成碳中和預備..."
              className="w-full h-32 p-4 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all resize-none"
            />
            <div className="flex justify-between items-center mt-4">
              <button 
                onClick={() => handleGenerateDirections()}
                disabled={loading || !vision.trim()}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl flex items-center gap-2 disabled:opacity-50 transition-all shadow-lg shadow-blue-500/20"
              >
                {loading ? <Loader2 className="animate-spin" /> : <Sparkles size={18} />}
                AI 分析與需求產出
              </button>

              {directions.length > 0 && (
                <div className="flex gap-2">
                  <button 
                    onClick={() => exportTNAReport(vision, directions)}
                    className="px-4 py-3 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-2xl flex items-center gap-2 transition-all shadow-sm"
                  >
                    <FileDown size={18} className="text-blue-600" />
                    匯出策略報告
                  </button>
                  <button 
                    onClick={handleSaveTNA}
                    disabled={savingTNA}
                    className="px-4 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl flex items-center gap-2 transition-all shadow-lg"
                  >
                    {savingTNA ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                    儲存分析結果
                  </button>
                </div>
              )}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Directions List */}
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Lightbulb className="text-yellow-500" />
                建議訓練主軸 (Strategic Pillars)
              </h2>
              <AnimatePresence mode="popLayout">
                {directions.map((dir, idx) => (
                  <motion.div
                    key={dir.id || idx}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className={`w-full p-6 rounded-3xl border transition-all ${
                      selectedDirection?.title === dir.title 
                        ? 'border-blue-600 bg-blue-50/50 shadow-md ring-1 ring-blue-600' 
                        : 'border-slate-200 bg-white hover:border-blue-300'
                    }`}
                  >
                    <button 
                      onClick={() => handleSelectDirection(dir)}
                      className="w-full text-left"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h3 className="font-bold text-slate-900 mb-1">{dir.title}</h3>
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-[10px] px-2 py-0.5 bg-blue-100 text-blue-700 font-bold rounded-full uppercase tracking-wider">
                              對齊：{dir.strategicAlignment || '組織策略'}
                            </span>
                          </div>
                          <p className="text-sm text-slate-500 leading-relaxed mb-4">{dir.description}</p>
                        </div>
                        <ChevronRight className={`transition-transform duration-300 ${selectedDirection?.title === dir.title ? 'rotate-90 text-blue-600' : 'text-slate-300'}`} />
                      </div>
                    </button>

                    {selectedDirection?.title === dir.title && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="space-y-4 border-t border-blue-100 pt-4"
                      >
                        <div className="flex flex-wrap justify-between items-center gap-2 px-1">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">推薦延伸課程與部門指派</p>
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={() => {
                                const titles = dir.recommendedCourseTitles || [];
                                const allSelected = titles.every((t: string) => selectedBatchCourses.includes(t));
                                if (allSelected) {
                                  setSelectedBatchCourses(prev => prev.filter(t => !titles.includes(t)));
                                } else {
                                  setSelectedBatchCourses(prev => Array.from(new Set([...prev, ...titles])));
                                }
                              }}
                              className="text-[10px] text-blue-600 hover:bg-blue-50 px-2 py-0.5 rounded font-bold transition-all"
                            >
                              {dir.recommendedCourseTitles?.every((t: string) => selectedBatchCourses.includes(t)) ? '取消全選' : '全選主軸課程'}
                            </button>
                            {selectedBatchCourses.length > 0 && (
                              <div className="flex gap-2">
                                <button
                                  onClick={handleBatchExport}
                                  disabled={isBatchProcessing}
                                  className="text-[10px] bg-indigo-600 text-white px-4 py-1.5 rounded-full font-bold flex items-center gap-2 hover:bg-indigo-700 disabled:opacity-50 shadow-sm transition-all"
                                >
                                  {isBatchProcessing ? (
                                    <><Loader2 size={12} className="animate-spin" /> 正在匯出與轉移 ({batchProgress}%)</>
                                  ) : (
                                    <><FileDown size={12} /> 一鍵匯出報告並備課 ({selectedBatchCourses.length})</>
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                        {dir.recommendedCourseTitles?.map((title: string) => (
                          <div
                            key={title}
                            className={`w-full p-2 rounded-xl transition-all border flex flex-col gap-2 ${
                              selectedCourseTitle === title 
                                ? 'border-blue-600 bg-blue-50/30' 
                                : 'border-slate-100 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <input 
                                type="checkbox"
                                checked={selectedBatchCourses.includes(title)}
                                onChange={() => toggleCourseSelection(title)}
                                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                              />
                              <button
                                onClick={() => handleSelectCourse(title)}
                                className={`flex-1 text-left text-sm font-medium transition-all truncate ${
                                  selectedCourseTitle === title ? 'text-blue-700' : 'text-slate-600'
                                }`}
                              >
                                {title}
                              </button>
                              {selectedCourseTitle === title && <Sparkles size={14} className="text-blue-600 shrink-0" />}
                            </div>
                            
                            <div className="flex items-center gap-2 pl-7">
                              <span className="text-[10px] text-slate-400 font-bold uppercase shrink-0">指派部門:</span>
                              <select 
                                value={courseDeptMap[title] || ''}
                                onChange={(e) => setCourseDeptMap(m => ({ ...m, [title]: e.target.value }))}
                                className="text-[10px] bg-slate-50 border border-slate-200 rounded px-1 py-0.5 outline-none focus:ring-1 focus:ring-blue-500 text-slate-600 font-medium flex-1 cursor-pointer"
                              >
                                <option value="">選擇部門...</option>
                                {departments.map(dept => (
                                  <option key={dept} value={dept}>{dept}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                        ))}
                      </motion.div>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
              {!loading && directions.length === 0 && (
                <div className="p-12 border-2 border-dashed border-slate-200 rounded-3xl text-center text-slate-400 italic">
                  產出的需求主軸將顯示於此
                </div>
              )}
            </div>

            {/* Detailed Design */}
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <FileText className="text-indigo-600" />
                課程設計與開發 (ADDIE)
              </h2>
              <AnimatePresence>
                {designLoading ? (
                  <div className="flex flex-col items-center justify-center p-20 bg-white rounded-4xl border border-slate-200 text-slate-500">
                    <Loader2 className="animate-spin mb-4" size={32} />
                    <p>Gemini 正在規劃「{selectedCourseTitle}」課程細節...</p>
                  </div>
                ) : courseDesign ? (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-white rounded-4xl border border-slate-200 p-8 shadow-xl relative overflow-hidden"
                  >
                    <div className="flex justify-between items-start mb-6">
                      <div className="flex-1">
                        <h3 className="text-2xl font-bold text-blue-600 mb-2">{courseDesign.title}</h3>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-100">
                            建議授課部門：{courseDesign.targetDepartment || '全體員工'}
                          </span>
                        </div>
                      </div>
                      <button 
                        onClick={() => exportCourseDesignDoc(courseDesign)}
                        className="p-3 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-2xl transition-all"
                        title="匯出課程計畫 (Word)"
                      >
                        <FileDown size={20} />
                      </button>
                    </div>
                    
                    <div className="space-y-6 relative z-10">
                      <div className="flex items-start gap-4 py-3 px-4 bg-blue-50 rounded-2xl border border-blue-100 max-w-sm">
                        <Clock size={20} className="text-blue-600 shrink-0 mt-1" />
                        <div>
                          <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">建議授課時數</p>
                          <p className="text-sm font-bold text-blue-900">{courseDesign.duration || '視需求調整'}</p>
                        </div>
                      </div>
                      
                      <DetailItem title="講師媒合建議" content={courseDesign.recommendedInstructor} />
                      <DetailItem title="課程目標" content={courseDesign.goals} />
                      <DetailItem title="課程大綱" content={courseDesign.outline} />
                      <DetailItem title="訓練方法" content={courseDesign.methods} />
                      <DetailItem title="評估方式" content={courseDesign.evaluation} />
                      <DetailItem title="預期訓練成果" content={courseDesign.expectedResults} />
                    </div>

                    {/* Department Supervisor Assignment Dropdown */}
                    <div className="mt-8 border border-blue-100 bg-blue-50/20 rounded-2xl p-5 space-y-3 relative z-10">
                      <p className="text-xs font-extrabold text-blue-900 flex items-center gap-1.5 uppercase tracking-wide">
                        <Users size={14} className="text-blue-600" />
                        指定審查修訂部門主管 (選填)
                      </p>
                      <select
                        value={selectedSupervisorId}
                        onChange={(e) => setSelectedSupervisorId(e.target.value)}
                        className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 font-semibold text-slate-700 cursor-pointer"
                      >
                        <option value="">-- 自公司員工名冊中挑選部門主管 --</option>
                        {employees.map(emp => (
                          <option key={emp.id} value={emp.id}>
                            [{emp.department}] {emp.name} | {emp.title} ({emp.email})
                          </option>
                        ))}
                      </select>
                      <p className="text-[10px] text-slate-400 leading-relaxed">
                        * 指派後，系統將一鍵自動寄送微調通知信至該主管信箱，主管可直接經由連結進入系統修訂課產出細節。
                      </p>
                    </div>

                    <button 
                      onClick={handleImportToSystem}
                      disabled={importing}
                      className="mt-4 w-full py-4 bg-slate-900 hover:bg-black text-white font-bold rounded-2xl flex items-center justify-center gap-2 transition-all"
                    >
                      {importing ? <Loader2 className="animate-spin" /> : <Save size={18} />}
                      一鍵匯入課程管理系統並發送主管通知
                    </button>
                  </motion.div>
                ) : (
                  <div className="p-12 border-2 border-dashed border-slate-200 rounded-4xl text-center text-slate-400 italic">
                    {selectedDirection ? '請稍候...' : '選擇主軸方向以生成課程設計'}
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      {/* Simulated SMTP Email Notification Modal */}
      {simulatedEmail && simulatedEmail.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-slate-200"
          >
            {/* Header */}
            <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse shrink-0" />
                <h3 className="font-bold tracking-tight text-sm">📬 EduTrain Pro 系統信件模擬傳送中心 (SMTP Simulator)</h3>
              </div>
              <button 
                onClick={() => {
                  setSimulatedEmail(null);
                  if (confirm('是否現在前往課程模組確認？')) {
                    window.location.href = '/courses';
                  }
                }}
                className="text-slate-400 hover:text-white transition-colors text-xs font-bold"
              >
                關閉
              </button>
            </div>

            {/* Email Frame */}
            <div className="p-8 bg-slate-50 space-y-4 flex-1 overflow-y-auto">
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 shadow-sm text-xs text-slate-600 font-sans">
                <div className="flex border-b border-slate-100 pb-2">
                  <span className="w-16 font-bold text-slate-400 shrink-0">寄件人：</span>
                  <span className="text-slate-800 font-semibold truncate">EduTrain Pro 系統通知小組 &lt;system.notification@edutrain.com&gt;</span>
                </div>
                <div className="flex border-b border-slate-100 pb-2">
                  <span className="w-16 font-bold text-slate-400 shrink-0">收件人：</span>
                  <span className="text-blue-600 font-bold truncate">{simulatedEmail.supervisorName} &lt;{simulatedEmail.supervisorEmail}&gt;</span>
                </div>
                <div className="flex border-b border-slate-100 pb-2">
                  <span className="w-16 font-bold text-slate-400 shrink-0">主旨：</span>
                  <span className="text-slate-900 font-extrabold text-sm truncate">【培訓規劃通知】組織指派課程「{simulatedEmail.courseTitle}」課綱暨課程設計修訂邀請信</span>
                </div>

                {/* Email Body */}
                <div className="pt-4 text-slate-700 leading-relaxed space-y-3 text-sm">
                  <p className="font-bold">親愛的主管 {simulatedEmail.supervisorName} 您好：</p>
                  
                  <p>
                    系統已順利完成本學年度之 <strong>訓練需求分析 (TNA)</strong>，其中一門推薦延伸課程<strong>「{simulatedEmail.courseTitle}」</strong>已指派至您的部門，系統並推選您為主責該課程設計之<strong>合規審查/校訂主管</strong>。
                  </p>
                  
                  <p>
                    請點擊以下 EduTrain Pro 系統專屬免編譯修訂連結，進到平台中對本課程的「課程大綱、課程目標、時數大綱、核心教法、評鑑指標」等詳細 ADDIE 設計案進行編輯與部署微調：
                  </p>

                  <div className="my-4 p-4 bg-blue-50 border border-blue-100 rounded-xl font-mono text-xs select-all break-all text-blue-700 hover:text-blue-800 font-bold flex items-center justify-between">
                    <span>{window.location.origin}/courses?editCourseId={simulatedEmail.courseId}</span>
                  </div>

                  <p className="text-xs text-slate-400 italic">
                    * 編輯核實完課綱後，請在系統內點選<strong>「完成規劃」</strong>，以接續送至人資管理階層與高階簽核流程。
                  </p>
                  
                  <p className="pt-4 border-t border-slate-100 text-xs text-slate-400">
                    EduTrain Pro 全方位企業能力與培訓系統 敬上
                  </p>
                </div>
              </div>
            </div>

            {/* Actions Footer */}
            <div className="p-6 border-t border-slate-100 bg-slate-50 flex flex-col sm:flex-row gap-3 justify-end">
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}/courses?editCourseId=${simulatedEmail.courseId}`);
                  alert('專屬編輯連結已複製到剪貼簿！');
                }}
                className="px-4 py-2.5 bg-white border border-slate-200 text-slate-650 font-bold rounded-xl text-xs hover:bg-slate-100 transition-colors"
              >
                📋 僅複製編輯連結
              </button>

              <button 
                onClick={() => {
                  window.location.href = `/courses?editCourseId=${simulatedEmail.courseId}`;
                }}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg hover:shadow-blue-500/10 transition-colors"
              >
                🚀 模擬主管立即點選連結 (進入系統編修)
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

const DetailItem: React.FC<{ title: string; content: string }> = ({ title, content }) => (
  <div>
    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2">
      <CheckCircle size={14} className="text-blue-500" />
      {title}
    </h4>
    <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{content}</p>
  </div>
);
