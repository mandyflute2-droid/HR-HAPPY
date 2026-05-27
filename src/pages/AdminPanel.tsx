import React, { useState, useEffect } from 'react';
import { useAuth } from '../components/AuthContext';
import { collection, addDoc, doc, setDoc, getDocs, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { 
  GraduationCap, 
  Database, 
  Plus, 
  Users, 
  ShieldAlert, 
  Trash2, 
  Search, 
  Upload, 
  FileSpreadsheet, 
  UserPlus, 
  ClipboardCheck, 
  Building2, 
  Briefcase,
  Mail,
  Loader2,
  Sliders,
  Sparkles
} from 'lucide-react';
import { Employee } from '../types';

export const AdminPanel: React.FC = () => {
  const { profile, isAdmin } = useAuth();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'EMPLOYEES'>('OVERVIEW');

  // Employee Management States
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  
  // Single Add Employee States
  const [empIdInput, setEmpIdInput] = useState('');
  const [empNameInput, setEmpNameInput] = useState('');
  const [empDeptInput, setEmpDeptInput] = useState('');
  const [empTitleInput, setEmpTitleInput] = useState('');
  const [empEmailInput, setEmpEmailInput] = useState('');
  const [singleAddError, setSingleAddError] = useState('');

  // Bulk Import States
  const [bulkTextInput, setBulkTextInput] = useState('');
  const [bulkImportError, setBulkImportError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const departments = [
    '廠務工程部',
    '生產管理課',
    '組立裝配課',
    '加工技術課',
    '廠務營運部',
    '職業安全室',
    '產品實驗室',
    '品質保證部',
    '人力資源部',
    '財務會計部',
    '總務組',
    '會計組',
    '經營管理部',
    '研究開發部',
    '市場開發部',
    '商務開發課',
    '品牌事業課'
  ];

  const defaultDemoEmployees = [
    { employeeId: 'EMP-001', name: '陸建宏', department: '廠務工程部', title: '部門總監', email: 'director.lu@edutrain.com' },
    { employeeId: 'EMP-002', name: '黃雅雯', department: '廠務營運部', title: '營運經理', email: 'manager.huang@edutrain.com' },
    { employeeId: 'EMP-003', name: '林宗憲', department: '生產管理課', title: '課長', email: 'chief.lin@edutrain.com' },
    { employeeId: 'EMP-004', name: '施淑君', department: '人力資源部', title: '人資經理', email: 'hr.shih@edutrain.com' },
    { employeeId: 'EMP-005', name: '鄭志偉', department: '品質保證部', title: '品質主管', email: 'qa.cheng@edutrain.com' },
    { employeeId: 'EMP-006', name: '陳美玲', department: '市場開發部', title: '行銷協理', email: 'mkt.chen@edutrain.com' },
    { employeeId: 'EMP-007', name: '許明輝', department: '財務會計部', title: '財務長', email: 'finance.hsu@edutrain.com' },
    { employeeId: 'EMP-008', name: '吳冠廷', department: '研究開發部', title: '研發處長', email: 'rd.wu@edutrain.com' },
    { employeeId: 'EMP-009', name: '宋佳蓉', department: '職業安全室', title: '課長', email: 'safety.song@edutrain.com' }
  ];

  // Fetch Employees
  const fetchEmployees = async () => {
    setEmployeesLoading(true);
    try {
      const querySnapshot = await getDocs(collection(db, 'employees'));
      const empList = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Employee));
      setEmployees(empList);
    } catch (error) {
      console.error("Fetch employees error:", error);
    } finally {
      setEmployeesLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      fetchEmployees();
    }
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <ShieldAlert size={64} className="text-red-500 mb-4" />
        <h1 className="text-2xl font-bold">權限不足</h1>
        <p className="text-slate-500">只有管理員可以存取此頁面。</p>
      </div>
    );
  }

  // Pre-populate Demo Employees
  const seedDemoEmployees = async () => {
    setEmployeesLoading(true);
    try {
      const batch = writeBatch(db);
      
      // Delete existing employees first to prevent endless duplicates during testing
      const querySnapshot = await getDocs(collection(db, 'employees'));
      querySnapshot.forEach((doc) => {
        batch.delete(doc.ref);
      });
      await batch.commit();

      // Write default employees
      const writeBatch2 = writeBatch(db);
      defaultDemoEmployees.forEach((emp) => {
        const docRef = doc(collection(db, 'employees'));
        writeBatch2.set(docRef, {
          employeeId: emp.employeeId,
          name: emp.name,
          department: emp.department,
          title: emp.title,
          email: emp.email,
          createdAt: new Date().toISOString()
        });
      });
      await writeBatch2.commit();
      
      alert('🎉 成功一次匯入 9 筆預設主管員工資料！已自動分配各大開發學群。');
      fetchEmployees();
    } catch (error) {
      console.error("Seed employees error:", error);
      alert('匯入測試員工失敗。');
    } finally {
      setEmployeesLoading(false);
    }
  };

  const seedData = async () => {
    setLoading(true);
    try {
      // 1. Seed Competencies
      const competencies = [
        { name: '數位轉型', category: '專業職能', benchmark: 4, description: '理解並應用數位科技於業務流程' },
        { name: 'ESG 永續經營', category: '核心職能', benchmark: 4, description: '企業社會責任與環境永續實務' },
        { name: '專案管理', category: '管理職能', benchmark: 5, description: '時程控管、溝通協調與資源分配' },
        { name: '簡報溝通', category: '軟實力', benchmark: 3, description: '邏輯表達與視覺化呈現能力' },
        { name: 'AI 工具應用', category: '專業職能', benchmark: 4, description: '使用生成式 AI 提升工作效率' },
      ];

      for (const comp of competencies) {
        await addDoc(collection(db, 'competencies'), comp);
      }

      // 2. Seed Courses
      const courses = [
        {
          title: '數位轉型實戰：從 0 到 1',
          description: '案例導向的數位轉型方法論 learning',
          instructor: '李大維',
          type: 'ONLINE',
          startDate: '2026-06-01T09:00:00Z',
          endDate: '2026-06-30T18:00:00Z',
          status: 'OPEN',
          competencies: ['數位轉型', '專案管理'],
          capacity: 50,
          providerId: 'p1'
        },
        {
          title: 'ESG 永續報告書撰寫班',
          description: '符合 GRI 準則的報告書編制實習',
          instructor: '王小芬',
          type: 'OFFLINE',
          startDate: '2026-07-15T09:00:00Z',
          endDate: '2026-07-16T18:00:00Z',
          status: 'OPEN',
          competencies: ['ESG 永續經營'],
          capacity: 30,
          location: '台北總部 501 會議室',
          providerId: 'p2'
        }
      ];

      for (const course of courses) {
        await addDoc(collection(db, 'courses'), course);
      }

      alert('資料初始化成功！');
    } catch (error) {
      console.error("Seed error:", error);
      alert('初始化失敗。');
    } finally {
      setLoading(false);
    }
  };

  // Add individual Employee
  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setSingleAddError('');

    if (!empIdInput.trim() || !empNameInput.trim() || !empDeptInput || !empTitleInput.trim() || !empEmailInput.trim()) {
      setSingleAddError('請填寫所有必填欄位。');
      return;
    }

    if (!empEmailInput.includes('@')) {
      setSingleAddError('電子信箱格式不正確。');
      return;
    }

    // Check for duplicate ID locally
    if (employees.some(emp => emp.employeeId.toUpperCase() === empIdInput.trim().toUpperCase())) {
      setSingleAddError(`工號「${empIdInput.toUpperCase()}」已存在於系統中。`);
      return;
    }

    setEmployeesLoading(true);
    try {
      const payload = {
        employeeId: empIdInput.trim().toUpperCase(),
        name: empNameInput.trim(),
        department: empDeptInput,
        title: empTitleInput.trim(),
        email: empEmailInput.trim(),
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, 'employees'), payload);
      
      // Reset inputs
      setEmpIdInput('');
      setEmpNameInput('');
      setEmpDeptInput('');
      setEmpTitleInput('');
      setEmpEmailInput('');

      alert(`✅ 員工「${payload.name}」已成功新增。`);
      fetchEmployees();
    } catch (error) {
      console.error("Add employee error:", error);
      setSingleAddError('寫入資料庫失敗。');
    } finally {
      setEmployeesLoading(false);
    }
  };

  // Delete individual Employee
  const handleDeleteEmployee = async (empId: string, empName: string) => {
    if (!confirm(`確定要刪除員工「${empName}」嗎？這將會使後續對應該員的任何通知連結失效。`)) return;

    setEmployeesLoading(true);
    try {
      await deleteDoc(doc(db, 'employees', empId));
      setEmployees(prev => prev.filter(emp => emp.id !== empId));
      alert('員工資料已被永久移除。');
    } catch (error) {
      console.error("Delete employee error:", error);
      alert('刪除失敗。');
    } finally {
      setEmployeesLoading(false);
    }
  };

  // Bulk Import text parser (CSV or JSON)
  const handleBulkImport = async () => {
    setBulkImportError('');
    const rawVal = bulkTextInput.trim();
    if (!rawVal) {
      setBulkImportError('請輸入或貼上 CSV 或是 JSON 內容。');
      return;
    }

    setEmployeesLoading(true);
    let parsedEmployees: Omit<Employee, 'id'>[] = [];

    try {
      if (rawVal.startsWith('[') || rawVal.startsWith('{')) {
        // Try parsing as JSON
        const json = JSON.parse(rawVal);
        const list = Array.isArray(json) ? json : [json];
        
        for (const item of list) {
          const empId = item.employeeId || item.id || item['工號'];
          const name = item.name || item['姓名'];
          const department = item.department || item['部門'];
          const title = item.title || item.jobTitle || item['職稱'];
          const email = item.email || item.mail || item['信箱'] || item['email'];

          if (!empId || !name || !department || !title || !email) {
            throw new Error('JSON 格式不完整，需包含：employeeId, name, department, title, email');
          }

          parsedEmployees.push({
            employeeId: String(empId).trim().toUpperCase(),
            name: String(name).trim(),
            department: String(department).trim(),
            title: String(title).trim(),
            email: String(email).trim()
          });
        }
      } else {
        // Parse as CSV
        const lines = rawVal.split(/\r?\n/).filter(line => line.trim().length > 0);
        if (lines.length < 2) {
          throw new Error('CSV 資料行數不足（首列需為標題，第二列開始為資料）');
        }

        // Detect CSV delimiter (comma or tab)
        const delimiter = lines[0].includes('\t') ? '\t' : ',';
        const headers = lines[0].split(delimiter).map(h => h.trim().replace(/^["']|["']$/g, ''));

        // Find matches for each key
        const idIdx = headers.findIndex(h => /工號|id|code|employeeid/i.test(h));
        const nameIdx = headers.findIndex(h => /姓名|name/i.test(h));
        const deptIdx = headers.findIndex(h => /部門|department|dept/i.test(h));
        const titleIdx = headers.findIndex(h => /職稱|title|job/i.test(h));
        const emailIdx = headers.findIndex(h => /信箱|mail|email/i.test(h));

        if (idIdx === -1 || nameIdx === -1 || deptIdx === -1 || titleIdx === -1 || emailIdx === -1) {
          throw new Error('CSV 標題欄位不匹配。必須包含：工號、姓名、部門、職稱、信箱');
        }

        for (let i = 1; i < lines.length; i++) {
          const cells = lines[i].split(delimiter).map(c => c.trim().replace(/^["']|["']$/g, ''));
          if (cells.length < 5) continue; // Skip incomplete lines

          parsedEmployees.push({
            employeeId: cells[idIdx].toUpperCase(),
            name: cells[nameIdx],
            department: cells[deptIdx],
            title: cells[titleIdx],
            email: cells[emailIdx]
          });
        }
      }

      if (parsedEmployees.length === 0) {
        throw new Error('未成功解析到任何員工資料');
      }

      // Check for duplicates inside current DB
      const existingIds = new Set(employees.map(e => e.employeeId.toUpperCase()));
      const filteredToInsert: Omit<Employee, 'id'>[] = [];
      let skippedCount = 0;

      parsedEmployees.forEach(item => {
        if (existingIds.has(item.employeeId)) {
          skippedCount++;
        } else {
          filteredToInsert.push(item);
          existingIds.add(item.employeeId); // Add to local set to avoid duplicates within selection list
        }
      });

      if (filteredToInsert.length === 0) {
        setEmployeesLoading(false);
        alert(`⚠️ 解析完成，但所有 ${parsedEmployees.length} 筆員工資料之工號皆已存在系統中，略過不寫入。`);
        return;
      }

      // Firestore Batch Write
      const batch = writeBatch(db);
      filteredToInsert.forEach(emp => {
        const docRef = doc(collection(db, 'employees'));
        batch.set(docRef, {
          ...emp,
          createdAt: new Date().toISOString()
        });
      });
      await batch.commit();

      alert(`🎉 批次匯入完成！\n成功匯入新進員工：${filteredToInsert.length} 筆\n因工號重複略過：${skippedCount} 筆`);
      setBulkTextInput('');
      fetchEmployees();
    } catch (err: any) {
      console.error(err);
      setBulkImportError(err.message || '檔案或文字解析錯誤，請確認欄位格式。');
    } finally {
      setEmployeesLoading(false);
    }
  };

  // Drag and drop file parser mockup
  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      if (evt.target?.result && typeof evt.target.result === 'string') {
        setBulkTextInput(evt.target.result);
      }
    };
    reader.readAsText(file);
  };

  // Filter & search employees
  const filteredEmployees = employees.filter(emp => {
    const matchesSearch = 
      emp.employeeId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.email.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesDept = deptFilter === 'ALL' || emp.department === deptFilter;
    return matchesSearch && matchesDept;
  });

  return (
    <div className="space-y-8 pb-20">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Sliders className="text-blue-600" />
            系統管理與流程設定
          </h1>
          <p className="text-slate-500 mt-1">設定系統參數、職能模型、以及全公司員工通訊簿</p>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
          <button 
            onClick={() => setActiveTab('OVERVIEW')}
            className={`px-5 py-2.5 text-xs font-black rounded-xl transition-all ${
              activeTab === 'OVERVIEW' 
                ? 'bg-white text-blue-600 shadow-sm' 
                : 'text-slate-500 hover:text-slate-850'
            }`}
          >
            📊 常用快速工具
          </button>
          <button 
            onClick={() => {
              setActiveTab('EMPLOYEES');
              fetchEmployees();
            }}
            className={`px-5 py-2.5 text-xs font-black rounded-xl transition-all ${
              activeTab === 'EMPLOYEES' 
                ? 'bg-white text-blue-600 shadow-sm' 
                : 'text-slate-500 hover:text-slate-850'
            }`}
          >
            👥 全公司員工檔案管理
          </button>
        </div>
      </header>

      {activeTab === 'OVERVIEW' ? (
        <div className="space-y-8 animate-fadeIn">
          {/* Dashboard view content */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <section className="col-span-1 md:col-span-2 bg-white rounded-3xl border border-slate-200 p-8">
              <h2 className="text-lg font-bold mb-6 flex items-center gap-2 text-slate-800">
                <Users size={20} className="text-blue-600" />
                預設初始化工具
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button 
                  onClick={seedData}
                  disabled={loading}
                  className="flex flex-col items-center justify-center p-8 bg-slate-50 border border-slate-200 rounded-2xl hover:border-blue-500 hover:bg-blue-50/50 transition-all group"
                >
                  <Database size={32} className="text-slate-400 group-hover:text-blue-600 mb-4" />
                  <span className="font-bold text-slate-900">初始化系統種子資料</span>
                  <span className="text-xs text-slate-500 mt-1">建立職能模型與測試課程</span>
                </button>
                
                <button 
                  onClick={seedDemoEmployees}
                  className="flex flex-col items-center justify-center p-8 bg-slate-50 border border-slate-200 rounded-2xl hover:border-blue-500 hover:bg-blue-50/50 transition-all group"
                >
                  <Sparkles size={32} className="text-slate-400 group-hover:text-amber-500 mb-4 animate-pulse" />
                  <span className="font-bold text-slate-900">載入 9 筆示範主管數據</span>
                  <span className="text-xs text-slate-500 mt-1">快速載入全功能各大部門主管信箱</span>
                </button>
              </div>
            </section>

            <section className="bg-slate-900 rounded-3xl p-8 text-white relative overflow-hidden">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                <GraduationCap size={20} className="text-blue-400" />
                培訓系統概況
              </h2>
              <div className="space-y-4">
                <div className="flex justify-between items-center py-3 border-b border-white/10">
                  <span className="text-slate-400">登入系統名冊</span>
                  <span className="font-bold">128 人</span>
                </div>
                <div className="flex justify-between items-center py-3 border-b border-white/10">
                  <span className="text-slate-400">進行中專案課堂</span>
                  <span className="font-bold font-mono text-emerald-400">12 堂</span>
                </div>
                <div className="flex justify-between items-center py-3">
                  <span className="text-slate-400">平均意見調查 (Avg)</span>
                  <span className="font-bold text-yellow-400">4.8 / 5.0</span>
                </div>
              </div>
            </section>
          </div>

          <section className="bg-white rounded-3xl border border-slate-200 p-8">
            <h2 className="text-lg font-bold mb-6">講師與機構遴選預設合約</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-slate-400 text-sm border-b border-slate-100">
                    <th className="pb-4 font-medium italic">機構/講師名稱</th>
                    <th className="pb-4 font-medium italic">類型</th>
                    <th className="pb-4 font-medium italic">服務評分</th>
                    <th className="pb-4 font-medium italic">狀態</th>
                    <th className="pb-4 font-medium italic text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {[
                    { name: '政大公共行政中心', type: '學術單位', rating: 4.9, status: '良好' },
                    { name: 'AWS 核心訓練師', type: '原廠講師', rating: 4.7, status: '優選' },
                    { name: '某某企管顧問有限公司', type: '外部機構', rating: 3.2, status: '觀察中' },
                  ].map((p, i) => (
                    <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-4 font-bold text-slate-800">{p.name}</td>
                      <td className="py-4 text-sm text-slate-600">{p.type}</td>
                      <td className="py-4">
                        <div className="flex items-center gap-1 text-yellow-500 font-bold">
                          ★ {p.rating}
                        </div>
                      </td>
                      <td className="py-4">
                        <span className={`px-2 py-1 rounded-lg text-xs font-bold ${
                          p.status === '優選' ? 'bg-blue-100 text-blue-700' : 
                          p.status === '良好' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-4 text-right">
                        <button className="text-blue-600 text-sm font-bold hover:underline">查看合約</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-8 animate-fadeIn">
          {/* Employee Directory Management Tab */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            
            {/* Left Column: Forms */}
            <div className="xl:col-span-1 space-y-6">
              
              {/* Box 1: Manual Addition Form */}
              <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
                <h3 className="font-bold text-slate-940 mb-4 flex items-center gap-2 text-sm border-b border-slate-100 pb-3">
                  <UserPlus size={16} className="text-blue-600" />
                  逐筆手動新增
                </h3>
                
                <form onSubmit={handleAddEmployee} className="space-y-4">
                  {singleAddError && (
                    <div className="p-3 bg-red-50 text-red-600 border border-red-100 rounded-xl text-xs font-bold">
                      ⚠️ {singleAddError}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">員工工號 (唯一值)</label>
                    <input 
                      type="text"
                      placeholder="例如: EMP-001"
                      value={empIdInput}
                      onChange={e => setEmpIdInput(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">同仁姓名</label>
                      <input 
                        type="text"
                        placeholder="姓名"
                        value={empNameInput}
                        onChange={e => setEmpNameInput(e.target.value)}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">指派職稱</label>
                      <input 
                        type="text"
                        placeholder="如: 課長、經理"
                        value={empTitleInput}
                        onChange={e => setEmpTitleInput(e.target.value)}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">所屬組織部門</label>
                    <select 
                      value={empDeptInput}
                      onChange={e => setEmpDeptInput(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none cursor-pointer"
                    >
                      <option value="">-- 選擇部門 --</option>
                      {departments.map(dept => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">電子信箱 / Mail</label>
                    <input 
                      type="text"
                      placeholder="例: chief.lin@company.com"
                      value={empEmailInput}
                      onChange={e => setEmpEmailInput(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all font-mono"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={employeesLoading}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg hover:shadow-blue-550/10 transition-all disabled:opacity-50"
                  >
                    <Plus size={16} /> 逐筆新增員工
                  </button>
                </form>
              </section>

              {/* Box 2: Bulk Import Form (CSV / JSON Textarea & Drop zone) */}
              <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
                <h3 className="font-bold text-slate-940 mb-2 flex items-center gap-2 text-sm border-b border-slate-100 pb-3 justify-between">
                  <span className="flex items-center gap-2">
                    <FileSpreadsheet size={16} className="text-emerald-600" />
                    檔案一次匯入 (CSV / JSON)
                  </span>
                  <span className="text-[9px] bg-slate-100 hover:bg-slate-200 font-bold px-2 py-0.5 rounded text-slate-400 uppercase tracking-widest cursor-pointer" onClick={() => {
                    setBulkTextInput(
`工號,姓名,部門,職稱,信箱
EMP-201,王小亮,加工技術課,課長,light.wang@edutrain.com
EMP-202,卓芳妤,組立裝配課,課長,fangyu.cho@edutrain.com
EMP-203,高志成,經營管理部,協理,director.kao@edutrain.com`
                    );
                  }}>
                    貼上範本
                  </span>
                </h3>
                
                <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                  可一次匯入大量員工資料。您可以複製 CSV (首列須包含工號、姓名、部門、職稱、信箱) 或是 JSON 陣列直接貼在下方：
                </p>

                <div className="space-y-4">
                  <textarea 
                    value={bulkTextInput}
                    onChange={e => setBulkTextInput(e.target.value)}
                    placeholder="工號,姓名,部門,職稱,信箱&#10;E001,陳一,廠務工程部,課長,one@example.com"
                    className="w-full h-32 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:bg-white outline-none focus:ring-2 focus:ring-blue-500/20"
                  />

                  {/* Mock File Drag Area */}
                  <div 
                    onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleFileDrop}
                    className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors ${
                      isDragging 
                        ? 'border-blue-500 bg-blue-50/20 text-blue-600' 
                        : 'border-slate-200 hover:border-slate-400 text-slate-400'
                    }`}
                  >
                    <Upload className="mx-auto block mb-1 text-slate-350" size={24} />
                    <p className="text-[10px] font-bold">拖曳 CSV/JSON 檔案到此處立即載入文字</p>
                  </div>

                  {bulkImportError && (
                    <div className="p-3 bg-red-50 text-red-600 border border-red-100 rounded-xl text-xs font-bold leading-relaxed">
                      ⚠️ {bulkImportError}
                    </div>
                  )}

                  <button 
                    onClick={handleBulkImport}
                    disabled={employeesLoading || !bulkTextInput.trim()}
                    className="w-full py-3 bg-slate-900 override:hover:bg-black text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                  >
                    <ClipboardCheck size={16} /> 批次確認與一次匯入
                  </button>
                </div>
              </section>

            </div>

            {/* Right Column: Employee Table Directory */}
            <div className="xl:col-span-2 space-y-6">
              <section className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
                
                {/* Search & filters head bar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-xl font-bold flex items-center gap-2 text-slate-800">
                      <Users size={22} className="text-blue-600 animate-pulse" />
                      全公司同仁名冊 ({filteredEmployees.length} / {employees.length} 筆)
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      設定與維護內部通訊錄，供需求分析一鍵派案至指定主管信箱。
                    </p>
                  </div>

                  {/* Seed Shortcut for Empty Database */}
                  {employees.length === 0 && (
                    <button 
                      onClick={seedDemoEmployees}
                      className="px-4 py-2 bg-amber-50 text-amber-700 hover:bg-amber-100 rounded-xl text-xs font-bold border border-amber-200 flex items-center gap-2"
                    >
                      <Sparkles size={14} /> 一鍵載入預設 9 筆主管資料
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <div className="relative md:col-span-2">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input 
                      type="text"
                      placeholder="快速檢索工號、同仁姓名、職稱職掌、信箱..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>

                  <div>
                    <select 
                      value={deptFilter}
                      onChange={e => setDeptFilter(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
                    >
                      <option value="ALL">所有部門</option>
                      {departments.map(dept => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  {employeesLoading ? (
                    <div className="text-center py-20 text-slate-400">
                      <Loader2 className="animate-spin mx-auto text-blue-600 mb-2" />
                      <p className="text-xs">正在載入並更新同仁通訊庫員檔...</p>
                    </div>
                  ) : filteredEmployees.length > 0 ? (
                    <table className="w-full text-left">
                      <thead>
                        <tr className="text-slate-400 text-xs border-b border-slate-150 uppercase tracking-widest font-bold">
                          <th className="pb-4 font-semibold md:w-28 pl-2">工號 (ID)</th>
                          <th className="pb-4 font-semibold md:w-32">主管姓名</th>
                          <th className="pb-4 font-semibold">組織部門</th>
                          <th className="pb-4 font-semibold md:w-32">職稱職務</th>
                          <th className="pb-4 font-semibold">電子郵件 / Mail</th>
                          <th className="pb-4 font-semibold text-center w-20">操作</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {filteredEmployees.map((emp) => (
                          <tr key={emp.id} className="hover:bg-slate-50/50 transition-colors text-slate-700 text-sm">
                            <td className="py-4 font-mono font-bold text-slate-900 pl-2">
                              {emp.employeeId}
                            </td>
                            <td className="py-4 font-bold text-slate-800">
                              {emp.name}
                            </td>
                            <td className="py-4 text-xs">
                              <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded">
                                <Building2 size={12} className="text-slate-400" />
                                {emp.department}
                              </span>
                            </td>
                            <td className="py-4 font-medium text-slate-600">
                              <span className="inline-flex items-center gap-1 font-bold">
                                <Briefcase size={13} className="text-slate-400" />
                                {emp.title}
                              </span>
                            </td>
                            <td className="py-4 font-mono text-slate-500 select-all text-xs">
                              <span className="inline-flex items-center gap-1.5 hover:text-blue-600 transition-colors">
                                <Mail size={12} className="text-slate-450" />
                                {emp.email}
                              </span>
                            </td>
                            <td className="py-4 text-center">
                              <button 
                                onClick={() => handleDeleteEmployee(emp.id!, emp.name)}
                                className="p-2 text-slate-350 hover:bg-red-50 hover:text-red-650 rounded-xl transition-all"
                                title="刪除本員檔案"
                              >
                                <Trash2 size={16} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="text-center py-20 border-2 border-dashed border-slate-150 rounded-3xl">
                      <Users className="mx-auto block mb-4 text-slate-300" size={48} />
                      <p className="text-sm text-slate-400 font-bold">通訊名簿中目前沒有同仁檔案</p>
                      <p className="text-xs text-slate-300 mt-1">請在左側表單新增同仁檔案，或一鍵載入 9 筆預設主管資料測試一鍵派案功能。</p>
                    </div>
                  )}
                </div>
              </section>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};
