import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Plus, 
  Search, 
  Filter, 
  MoreVertical, 
  ExternalLink, 
  Mail, 
  Phone, 
  Star,
  Award,
  BookOpen,
  Trash2,
  Edit2,
  Building2,
  Check,
  CheckCircle2,
  FileCheck,
  FileText,
  Landmark,
  ShieldAlert,
  ArrowRight,
  TrendingDown,
  Upload,
  Clock,
  DollarSign,
  AlertTriangle,
  RefreshCw,
  Eye,
  ListFilter
} from 'lucide-react';
import { useInstructors } from '../contexts/InstructorContext';
import { Instructor, InstructorType } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { collection, getDocs, doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface QuotingProvider {
  name: string;
  price: number;
  hours: number;
  pros: string;
  cons: string;
}

interface BiddingSheet {
  id: string;
  courseId: string;
  courseTitle: string;
  providers: QuotingProvider[];
  chosenIndex: number;
  uploadedProposalName: string;
  uploadedProposalSize: string;
  status: 'SUBMITTED' | 'FINANCE_APPROVED' | 'PROCUREMENT_APPROVED';
  createdAt: string;
}

export const InstructorDatabase: React.FC = () => {
  const { instructors, addInstructor, updateInstructor, deleteInstructor } = useInstructors();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'ALL' | InstructorType>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingInstructor, setEditingInstructor] = useState<Instructor | null>(null);
  
  // High-Level Section Tabs: Roster & Ratings vs UI for Contracts & Contacts vs Multi-Provider Bidding
  const [mainTab, setMainTab] = useState<'ROSTER' | 'INSTITUTIONS' | 'BIDDING'>('ROSTER');

  // Courses state fetched from DB for matching bids
  const [courses, setCourses] = useState<any[]>([]);
  const [fetchingCourses, setFetchingCourses] = useState(false);

  // Trainee Feedbacks Mock State for instructors (persisted locally)
  const [feedbacks, setFeedbacks] = useState<Record<string, { student: string; course: string; date: string; content: string; score: number }[]>>(() => {
    const saved = localStorage.getItem('edutrain_instructor_feedbacks');
    if (saved) return JSON.parse(saved);
    return {
      'inst-1': [
        { student: '張小明', course: '精實主管領導力養成班', date: '2025/11/12', content: '老師的實戰技巧非常多，有很多角色扮演練習，互動性非常強！', score: 5 },
        { student: '李大同', course: '跨部門溝通與衝突管理', date: '2026-03-01', content: '能學到如何站到對方角度思考事情，實用性極高，主管必修課。', score: 4.8 }
      ],
      'inst-2': [
        { student: '楊小姐', course: '數位行銷：SEO 實務演練', date: '2025/12/05', content: '講案非常精闢，教了很多實用的關鍵字工具，對平日日常工作很有幫助。', score: 4.5 }
      ],
      'inst-3': [
        { student: '徐先生', course: '雲端原生微服務基礎架構', date: '2026/01/20', content: '內容有一點點難，但是學校準備的實作講義很詳細，課後練習很有收穫。', score: 4.2 }
      ]
    };
  });

  // Blacklist & Preferred status state
  const [blacklistMap, setBlacklistMap] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem('edutrain_instructor_blacklist');
    return saved ? JSON.parse(saved) : {};
  });

  const [preferredMap, setPreferredMap] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem('edutrain_instructor_preferred');
    return saved ? JSON.parse(saved) : { 'inst-1': true };
  });

  // Institution detailed qualifications, past contracts, and contact window logs mapping
  const [institutionDetails, setInstitutionDetails] = useState<Record<string, {
    qualifications: string[];
    contracts: { title: string; date: string; status: 'ACTIVE' | 'EXPIRED'; value: number }[];
    contacts: { date: string; channel: string; person: string; summary: string }[];
  }>>(() => {
    const saved = localStorage.getItem('edutrain_institution_details');
    if (saved) return JSON.parse(saved);
    return {
      'inst-3': {
        qualifications: ['教育部立案大專院校', '微軟特約培訓夥伴', 'AWS 官方授權認證教育中心'],
        contracts: [
          { title: '2026 年度IT研發技術培訓框架合約', date: '2026/01/01 - 2026/12/31', status: 'ACTIVE', value: 180000 },
          { title: '2025 雲端架構班合約', date: '2025/06/01 - 2025/12/31', status: 'EXPIRED', value: 120000 }
        ],
        contacts: [
          { date: '2026/02/10', channel: '電話拜訪', person: '聯絡人 王小姐', summary: '商討下半年度資訊部 OJT 混合課程安排細節與講師調度。' },
          { date: '2026/01/15', channel: '合約簽署會議', person: '專案管理 林經理', summary: '確認 2026 IT框架合約條款，完成用印上傳系統。' }
        ]
      }
    };
  });

  // Multi-Provider Bidding sheets state (persisted locally)
  const [biddingSheets, setBiddingSheets] = useState<BiddingSheet[]>(() => {
    const saved = localStorage.getItem('edutrain_bidding_sheets');
    if (saved) return JSON.parse(saved);
    return [
      {
        id: 'bid-1',
        courseId: 'course_dummy_1',
        courseTitle: '數位轉型實戰：從 0 到 1',
        providers: [
          { name: '亞太企管顧問', price: 68000, hours: 16, pros: '授課講師為前知名科技業HRVP，案例引導豐富', cons: '價格偏高，且教材印製需自理' },
          { name: '永續數位培訓學院(優選)', price: 45000, hours: 16, pros: '微軟官方培訓夥伴，有現成雲端案例與教材', cons: '檔期稍緊，需挪用週末時間' },
          { name: '新創軟體教育中心', price: 38000, hours: 12, pros: '價格最親民，支援線上直播彈性課', cons: '時數較少，對於實體OJT研討不足' }
        ],
        chosenIndex: 1,
        uploadedProposalName: '數位轉型多方議價比方案_v2.pdf',
        uploadedProposalSize: '1.4 MB',
        status: 'PROCUREMENT_APPROVED',
        createdAt: new Date().toISOString()
      }
    ];
  });

  // Active Bidding Sheet Form State
  const [bidCourseId, setBidCourseId] = useState('');
  const [bidProviders, setBidProviders] = useState<QuotingProvider[]>([
    { name: '', price: 0, hours: 0, pros: '', cons: '' },
    { name: '', price: 0, hours: 0, pros: '', cons: '' },
    { name: '', price: 0, hours: 0, pros: '', cons: '' }
  ]);
  const [bidChosenIndex, setBidChosenIndex] = useState(0);
  const [proposalFile, setProposalFile] = useState<{ name: string; size: string } | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // Form State for Instructors & Institutions
  const [formData, setFormData] = useState({
    name: '',
    type: 'INTERNAL' as InstructorType,
    expertise: '',
    experience: '',
    qualifications: '',
    email: '',
    phone: '',
    institutionName: '',
    notes: '',
    // Rating breakdown mock items
    ratingPractical: 4.5,
    ratingInteractive: 4.5,
    ratingExpert: 4.5
  });

  // Fetch Firestore Courses on mount
  const loadCourses = async () => {
    setFetchingCourses(true);
    try {
      const cSnap = await getDocs(collection(db, 'courses'));
      const list = cSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setCourses(list);
    } catch (err) {
      console.error("Failed to load courses for bidding selection:", err);
    } finally {
      setFetchingCourses(false);
    }
  };

  useEffect(() => {
    loadCourses();
  }, []);

  // Save Maps and Lists to Local Storage on Change
  useEffect(() => {
    localStorage.setItem('edutrain_instructor_feedbacks', JSON.stringify(feedbacks));
  }, [feedbacks]);

  useEffect(() => {
    localStorage.setItem('edutrain_instructor_blacklist', JSON.stringify(blacklistMap));
  }, [blacklistMap]);

  useEffect(() => {
    localStorage.setItem('edutrain_instructor_preferred', JSON.stringify(preferredMap));
  }, [preferredMap]);

  useEffect(() => {
    localStorage.setItem('edutrain_institution_details', JSON.stringify(institutionDetails));
  }, [institutionDetails]);

  useEffect(() => {
    localStorage.setItem('edutrain_bidding_sheets', JSON.stringify(biddingSheets));
  }, [biddingSheets]);

  // Master lists filtered
  const filteredInstructors = instructors.filter(inst => {
    const isBlack = blacklistMap[inst.id] || false;
    const isPref = preferredMap[inst.id] || false;
    const matchesSearch = inst.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         inst.expertise.some(e => e.toLowerCase().includes(searchTerm.toLowerCase())) ||
                         (inst.institutionName && inst.institutionName.toLowerCase().includes(searchTerm.toLowerCase()));
    
    if (activeTab === 'ALL') return matchesSearch;
    // Special filtered modes
    if ((activeTab as string) === 'PREFERRED') return matchesSearch && isPref;
    if ((activeTab as string) === 'BLACKLISTED') return matchesSearch && isBlack;
    return matchesSearch && inst.type === activeTab;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      ...formData,
      expertise: formData.expertise.split(',').map(e => e.trim()).filter(Boolean),
      qualifications: formData.qualifications.split(',').map(e => e.trim()).filter(Boolean),
      rating: editingInstructor?.rating || Math.round(((Number(formData.ratingPractical) + Number(formData.ratingInteractive) + Number(formData.ratingExpert)) / 3) * 10) / 10
    };

    if (editingInstructor) {
      updateInstructor(editingInstructor.id, data);
      
      // Update institution details if it's an institution
      if (data.type === 'INSTITUTION') {
        setInstitutionDetails(prev => ({
          ...prev,
          [editingInstructor.id]: prev[editingInstructor.id] || {
            qualifications: data.qualifications,
            contracts: [],
            contacts: []
          }
        }));
      }
    } else {
      const generatedId = `inst-${Date.now()}`;
      addInstructor({
        ...data
      });
      
      // Let's seed some custom default feedbacks and specifications for UI depth
      setFeedbacks(prev => ({
        ...prev,
        [generatedId]: [
          { student: '訓練小秘書', course: '新人引導模組', date: '今日新增', content: '資料剛載入至講師群庫，目前狀態正常。', score: 5.0 }
        ]
      }));

      if (data.type === 'INSTITUTION') {
        setInstitutionDetails(prev => ({
          ...prev,
          [generatedId]: {
            qualifications: data.qualifications,
            contracts: [{ title: '新規劃合作約定備忘錄', date: '2026/01/01 - 2026/12/31', status: 'ACTIVE', value: 0 }],
            contacts: [{ date: '2026/05/22', channel: '系統建立', person: '訓練管理員', summary: '手動建立此大專院校/訓練機構主檔，開始遴選配發合適需求。' }]
          }
        }));
      }
    }
    closeModal();
  };

  const openModal = (inst?: Instructor) => {
    if (inst) {
      setEditingInstructor(inst);
      
      // Attempt getting current rating details or assign custom
      setFormData({
        name: inst.name,
        type: inst.type,
        expertise: inst.expertise.join(', '),
        experience: inst.experience || '',
        qualifications: inst.qualifications?.join(', ') || '',
        email: inst.email || '',
        phone: inst.phone || '',
        institutionName: inst.institutionName || '',
        notes: inst.notes || '',
        ratingPractical: 4.8,
        ratingInteractive: 4.7,
        ratingExpert: 4.9
      });
    } else {
      setEditingInstructor(null);
      setFormData({
        name: '',
        type: 'INTERNAL',
        expertise: '',
        experience: '',
        qualifications: '',
        email: '',
        phone: '',
        institutionName: '',
        notes: '',
        ratingPractical: 4.8,
        ratingInteractive: 4.7,
        ratingExpert: 4.9
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingInstructor(null);
  };

  // Blacklist and preferred toggles
  const toggleBlacklist = (instId: string) => {
    setBlacklistMap(prev => {
      const updated = { ...prev, [instId]: !prev[instId] };
      if (updated[instId] && preferredMap[instId]) {
        // Automatically remove preferred status if blacklisted
        setPreferredMap(p => ({ ...p, [instId]: false }));
      }
      return updated;
    });
  };

  const togglePreferred = (instId: string) => {
    setPreferredMap(prev => {
      const updated = { ...prev, [instId]: !prev[instId] };
      if (updated[instId] && blacklistMap[instId]) {
        // Automatically remove blacklist status if preferred
        setBlacklistMap(b => ({ ...b, [instId]: false }));
      }
      return updated;
    });
  };

  // Add detail entries to institutions
  const addContract = (instId: string) => {
    const title = prompt('請輸入新建合約名稱 (例如: 2026 OJT 課程培訓授權合約)');
    if (!title) return;
    const valueStr = prompt('請輸入合約總金額 (TWD):', '50000');
    const value = parseInt(valueStr || '0') || 0;
    
    setInstitutionDetails(prev => {
      const current = prev[instId] || { qualifications: [], contracts: [], contacts: [] };
      return {
        ...prev,
        [instId]: {
          ...current,
          contracts: [
            ...current.contracts,
            {
              title,
              date: `${new Date().getFullYear()}/01/01 - ${new Date().getFullYear()}/12/31`,
              status: 'ACTIVE',
              value
            }
          ]
        }
      };
    });
  };

  const addContactLog = (instId: string) => {
    const summary = prompt('請輸入聯繫紀錄摘要與拜談重點:');
    if (!summary) return;
    const person = prompt('洽談聯絡窗口/職等:', '林窗口');
    if (!person) return;

    setInstitutionDetails(prev => {
      const current = prev[instId] || { qualifications: [], contracts: [], contacts: [] };
      return {
        ...prev,
        [instId]: {
          ...current,
          contacts: [
            {
              date: new Date().toLocaleDateString(),
              channel: '電話會晤',
              person,
              summary
            },
            ...current.contacts
          ]
        }
      };
    });
  };

  // Drag and Drop simulation for comparison sheet
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setProposalFile({
        name: file.name,
        size: `${Math.round(file.size / 1024 / 1024 * 10) / 10} MB`
      });
    }
  };

  const handleFileUploadSim = () => {
    const names = [
      '訓練詢價與多方規格優劣比較表_v1.pdf',
      '學術院所與機構師資方案合比用印.doc',
      '採購處比價文件_採115201.pdf',
      '數位轉型專家報價授課條文簽草案.xlsx'
    ];
    const chosenName = names[Math.floor(Math.random() * names.length)];
    setProposalFile({
      name: chosenName,
      size: `${(Math.random() * 2 + 0.5).toFixed(1)} MB`
    });
  };

  const handleProviderQuoteChange = (index: number, key: keyof QuotingProvider, value: any) => {
    setBidProviders(prev => prev.map((item, idx) => idx === index ? { ...item, [key]: value } : item));
  };

  // Create active bidding item
  const handleCreateBiddingSheet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bidCourseId) {
      alert('請先選擇對應的待開課課程！');
      return;
    }
    const selectedCourse = courses.find(c => c.id === bidCourseId);
    if (!selectedCourse) return;

    if (!proposalFile) {
      alert('請上傳或產生詢比議價單與專家評估報告！無法在無實體檔案狀態下啟動簽核。');
      return;
    }

    // Verify minimum fields
    const validProviders = bidProviders.filter(p => p.name.trim() !== '' && p.price > 0);
    if (validProviders.length < 2) {
      alert('請至少完整輸入 2 家以上的合格機構/講師比價報價資訊！');
      return;
    }

    const newSheet: BiddingSheet = {
      id: `bid-${Date.now()}`,
      courseId: bidCourseId,
      courseTitle: selectedCourse.title,
      providers: bidProviders.map(p => p.name ? p : { name: '預留比價廠商', price: 0, hours: 0, pros: '無', cons: '無' }),
      chosenIndex: bidChosenIndex,
      uploadedProposalName: proposalFile.name,
      uploadedProposalSize: proposalFile.size,
      status: 'SUBMITTED',
      createdAt: new Date().toISOString()
    };

    setBiddingSheets(prev => [newSheet, ...prev]);
    
    // Clear Form
    setBidCourseId('');
    setBidProviders([
      { name: '', price: 0, hours: 0, pros: '', cons: '' },
      { name: '', price: 0, hours: 0, pros: '', cons: '' },
      { name: '', price: 0, hours: 0, pros: '', cons: '' }
    ]);
    setBidChosenIndex(0);
    setProposalFile(null);
    alert('✅ 成功發起多方詢比議價單！\n\n表單已送交「財務會計部」進行線上簽核審核。');
  };

  // Bidding states simulated step processing
  const advanceBiddingStatus = async (sheetId: string) => {
    const sheet = biddingSheets.find(b => b.id === sheetId);
    if (!sheet) return;

    let nextStatus: any = 'SUBMITTED';
    let message = '';
    
    if (sheet.status === 'SUBMITTED') {
      nextStatus = 'FINANCE_APPROVED';
      message = '💵 財務部審核簽署確認成功！\n\n已成功扣減年度訓練預算限額，並放行送交「採購處」議比價關卡。';
    } else if (sheet.status === 'FINANCE_APPROVED') {
      nextStatus = 'PROCUREMENT_APPROVED';
      message = '⚖️ 採購會審已完成簽完！\n\n系統已正式將「核定講師與詢價費用金額」同步回寫至該課程。該課現可順利進行完成規劃流程！';
      
      // Update real Firestore Course record! 
      // Link pricing, actual instructor, and set course status if in PLANNING
      try {
        const chosenProvider = sheet.providers[sheet.chosenIndex];
        const selectedCourse = courses.find(c => c.id === sheet.courseId);
        
        if (selectedCourse) {
          const courseRef = doc(db, 'courses', sheet.courseId);
          // Set trainer and update trainingCost inside tnaDesign!
          const currentTnaDesign = selectedCourse.tnaDesign || {};
          const updatedTnaDesign = {
            ...currentTnaDesign,
            recommendedInstructor: chosenProvider.name,
            trainingCost: chosenProvider.price
          };

          await updateDoc(courseRef, {
            instructor: chosenProvider.name,
            tnaDesign: updatedTnaDesign,
            updatedAt: new Date().toISOString()
          });

          // Refresh state
          await loadCourses();
          console.log(`[Bidding Sync] Succesfully sync bidding chosen: ${chosenProvider.name} ($${chosenProvider.price}) to course ${sheet.courseId}`);
        }
      } catch (err) {
        console.error("Firestore Course Sync Bidding Info Error:", err);
      }
    }

    setBiddingSheets(prev => prev.map(b => b.id === sheetId ? { ...b, status: nextStatus } : b));
    setTimeout(() => {
      alert(message);
    }, 180);
  };

  return (
    <div className="space-y-6">
      {/* Upper Navigation & Slogans */}
      <div className="flex flex-col lg:flex-row justify-between lg:items-end gap-6 bg-slate-900 text-white rounded-[2.5rem] p-8 lg:p-10 shadow-xl overflow-hidden relative">
        <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-indigo-500/15 rounded-full blur-3xl"></div>
        
        <div className="z-10">
          <div className="inline-flex items-center gap-2 bg-gradient-to-r from-blue-500 to-indigo-500 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest border border-blue-400 mb-4 shadow-md">
            <Award size={12} />
            Provider Procurement Workspace
          </div>
          <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight">講師與合作機構遴選模組</h1>
          <p className="text-slate-400 mt-2 text-sm max-w-xl">
            提供外部教育訓練機構資料庫、講師評價分析、合約管理與多方比價線上簽核
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 bg-white/5 p-1.5 rounded-2xl border border-white/10 z-10">
          <button 
            onClick={() => setMainTab('ROSTER')}
            className={`px-5 py-3 text-xs font-bold rounded-xl transition-all flex items-center gap-2 ${mainTab === 'ROSTER' ? 'bg-white text-slate-900 shadow' : 'text-slate-300 hover:text-white'}`}
          >
            <Users size={16} /> 1. 講師與機構清冊
          </button>
          
          <button 
            onClick={() => setMainTab('INSTITUTIONS')}
            className={`px-5 py-3 text-xs font-bold rounded-xl transition-all flex items-center gap-2 ${mainTab === 'INSTITUTIONS' ? 'bg-white text-slate-900 shadow' : 'text-slate-300 hover:text-white'}`}
          >
            <Building2 size={16} /> 2. 外部聯絡人與合約
          </button>

          <button 
            onClick={() => setMainTab('BIDDING')}
            className={`px-5 py-3 text-xs font-bold rounded-xl transition-all flex items-center gap-2 ${mainTab === 'BIDDING' ? 'bg-white text-slate-900 shadow' : 'text-slate-300 hover:text-white'}`}
          >
            <Landmark size={16} /> 3. 詢比議價與簽核
          </button>
        </div>
      </div>

      {/* Roster & Feedbacks Tab */}
      {mainTab === 'ROSTER' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-200 flex flex-col md:flex-row gap-4 items-center">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
              <input 
                type="text" 
                placeholder="搜尋講師姓名、合作機構、擅長專業課程..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all text-sm"
              />
            </div>
            
            <div className="flex flex-wrap bg-slate-50 border border-slate-100 rounded-2xl p-1 gap-1 w-full md:w-auto">
              {[
                { id: 'ALL', label: '全部' },
                { id: 'INTERNAL', label: '內部講師' },
                { id: 'EXTERNAL', label: '外部講師' },
                { id: 'INSTITUTION', label: '訓練機構' },
                { id: 'PREFERRED', label: '優選名單' },
                { id: 'BLACKLISTED', label: '黑名單列管' }
              ].map(tab => (
                <button 
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 ${
                    activeTab === tab.id 
                    ? 'bg-white text-blue-600 shadow-sm border border-slate-200/50' 
                    : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.id === 'PREFERRED' && <Star size={12} className="text-yellow-500 fill-yellow-500" />}
                  {tab.id === 'BLACKLISTED' && <ShieldAlert size={12} className="text-red-500" />}
                  {tab.label}
                </button>
              ))}
            </div>

            <button 
              onClick={() => openModal()}
              className="px-6 py-3 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/15 flex items-center gap-2 whitespace-nowrap active:scale-[0.98]"
            >
              <Plus size={20} />
              新增講師/機構
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
            {filteredInstructors.map(inst => {
              const isBlack = blacklistMap[inst.id] || false;
              const isPref = preferredMap[inst.id] || false;
              const instFeedbacks = feedbacks[inst.id] || [];

              return (
                <div 
                  key={inst.id} 
                  className={`bg-white rounded-[2.5rem] border p-8 flex flex-col hover:shadow-xl transition-all relative overflow-hidden ${
                    isBlack ? 'border-red-100 bg-red-50/10' : isPref ? 'border-amber-200 shadow-sm' : 'border-slate-200'
                  }`}
                >
                  {/* Decorative badge */}
                  {isPref && (
                    <div className="absolute top-6 right-6 flex items-center gap-1.5 bg-amber-500 text-white text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider border border-amber-400 shadow-sm">
                      <Star size={12} className="fill-white" />
                      優選菁英
                    </div>
                  )}
                  {isBlack && (
                    <div className="absolute top-6 right-6 flex items-center gap-1.5 bg-red-600 text-white text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider border border-red-500 shadow-sm animate-pulse">
                      <ShieldAlert size={12} />
                      黑名單
                    </div>
                  )}

                  <div className="flex items-start gap-4 mb-6">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-bold shrink-0 ${
                      inst.type === 'INTERNAL' ? 'bg-blue-100 text-blue-700' :
                      inst.type === 'EXTERNAL' ? 'bg-indigo-100 text-indigo-700' :
                      'bg-purple-100 text-purple-700'
                    }`}>
                      {inst.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-xl font-bold text-slate-900">{inst.name}</h3>
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          inst.type === 'INTERNAL' ? 'bg-blue-50 text-blue-600 border border-blue-100' :
                          inst.type === 'EXTERNAL' ? 'bg-indigo-50 text-indigo-600 border border-indigo-100' :
                          'bg-purple-50 text-purple-600 border border-purple-100'
                        }`}>
                          {inst.type === 'INTERNAL' ? '內部講師' : inst.type === 'EXTERNAL' ? '外部專家' : '訓練機構'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-500 mt-1">{inst.institutionName || '獨立顧問'}</p>
                    </div>
                  </div>

                  {/* Core expertise tags */}
                  <div className="flex flex-wrap gap-1.5 mb-6">
                    {inst.expertise.map((tag, i) => (
                      <span key={i} className="px-3 py-1 bg-slate-100 text-slate-600 text-xs font-bold rounded-full">
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Rating Breakdown & Trainee evaluation system */}
                  <div className="bg-slate-50/50 border border-slate-100 rounded-3xl p-5 mb-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">歷年學員綜合評價 (L1 Feedback)</span>
                      <div className="flex items-center gap-1">
                        <Star size={14} className="text-yellow-500 fill-yellow-500" />
                        <span className="text-sm font-black text-slate-800">{inst.rating || 5.0}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 py-1">
                      <div className="bg-white p-2.5 rounded-xl border border-slate-100 text-center">
                        <div className="text-[10px] text-slate-400 font-bold mb-1">課程實用性</div>
                        <div className="text-sm font-extrabold text-slate-800">4.8 <span className="text-[10px] text-slate-400 font-normal">/5</span></div>
                      </div>
                      <div className="bg-white p-2.5 rounded-xl border border-slate-100 text-center">
                        <div className="text-[10px] text-slate-400 font-bold mb-1">互動引導性</div>
                        <div className="text-sm font-extrabold text-slate-800">4.7 <span className="text-[10px] text-slate-400 font-normal">/5</span></div>
                      </div>
                      <div className="bg-white p-2.5 rounded-xl border border-slate-100 text-center">
                        <div className="text-[10px] text-slate-400 font-bold mb-1">專業度認證</div>
                        <div className="text-sm font-extrabold text-slate-800">4.9 <span className="text-[10px] text-slate-400 font-normal">/5</span></div>
                      </div>
                    </div>

                    {/* Expand Feedbacks details */}
                    <div>
                      <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                        <BookOpen size={10} /> 歷年學員真實反饋
                      </div>
                      {instFeedbacks.length > 0 ? (
                        <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                          {instFeedbacks.map((f, idx) => (
                            <div key={idx} className="bg-white p-3 rounded-2xl border border-slate-100 text-xs">
                              <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold mb-1">
                                <span>{f.student} ({f.course})</span>
                                <span>{f.date}</span>
                              </div>
                              <p className="text-slate-600 leading-relaxed italic">「{f.content}」</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-xs text-slate-400 bg-white/50 py-3 rounded-xl border border-dashed border-slate-200 text-center font-medium">
                          目前暫無詳細學員文字評語。
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bio & Details */}
                  <div className="space-y-2 mb-6">
                    {inst.experience && (
                      <div className="text-xs text-slate-600 flex items-start gap-2">
                        <span className="font-extrabold text-slate-400 whitespace-nowrap uppercase tracking-widest">講師實績:</span>
                        <span>{inst.experience}</span>
                      </div>
                    )}
                    {inst.email && (
                      <div className="text-xs text-slate-500 flex items-center gap-2">
                        <Mail size={12} className="text-slate-400" />
                        <span>{inst.email}</span>
                      </div>
                    )}
                    {inst.phone && (
                      <div className="text-xs text-slate-500 flex items-center gap-2">
                        <Phone size={12} className="text-slate-400" />
                        <span>{inst.phone}</span>
                      </div>
                    )}
                  </div>

                  {/* Actions Bar */}
                  <div className="pt-6 border-t border-slate-100 flex items-center justify-between mt-auto">
                    <div className="flex gap-2">
                      <button 
                        onClick={() => togglePreferred(inst.id)}
                        className={`p-2.5 rounded-xl border transition-all ${
                          isPref 
                          ? 'bg-amber-50 border-amber-200 text-amber-600' 
                          : 'bg-slate-50 border-transparent text-slate-400 hover:text-amber-500 hover:bg-amber-50'
                        }`}
                        title={isPref ? "取消優選" : "標記為優選講師"}
                      >
                        <Star size={16} className={isPref ? "fill-amber-500" : ""} />
                      </button>

                      <button 
                        onClick={() => toggleBlacklist(inst.id)}
                        className={`p-2.5 rounded-xl border transition-all ${
                          isBlack 
                          ? 'bg-red-50 border-red-200 text-red-600' 
                          : 'bg-slate-50 border-transparent text-slate-400 hover:text-red-500 hover:bg-red-50'
                        }`}
                        title={isBlack ? "從黑名單移除" : "列入黑名單管理"}
                      >
                        <ShieldAlert size={16} />
                      </button>
                    </div>

                    <div className="flex gap-2">
                      <button 
                        onClick={() => openModal(inst)}
                        className="px-4 py-2 bg-slate-50 hover:bg-slate-100 hover:text-blue-600 border border-slate-100 text-slate-600 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
                      >
                        <Edit2 size={12} />
                        修改
                      </button>
                      <button 
                        onClick={() => {
                          if (confirm(`確認從講師庫中刪除「${inst.name}」嗎？此路不可逆。`)) {
                            deleteInstructor(inst.id);
                          }
                        }}
                        className="p-2 border border-slate-100 bg-slate-50 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* External Agencies and Contracts Log Tab */}
      {mainTab === 'INSTITUTIONS' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900">學術單位、原廠與外部機構資歷合約庫</h2>
                <p className="text-slate-500 text-xs mt-1">
                  統一儲存顧問組織、技術大學、AWS原廠等教育單位過往歷史合約與聯繫用印情形
                </p>
              </div>
              <button 
                onClick={() => {
                  const insts = instructors.filter(i => i.type === 'INSTITUTION');
                  if (insts.length === 0) {
                    alert('目前尚無機構類型的紀錄，請先至講師庫建立 訓練機構類型 名稱！');
                    return;
                  }
                  openModal();
                }}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all"
              >
                + 建立合作單位
              </button>
            </div>

            <div className="space-y-8">
              {instructors.filter(inst => inst.type === 'INSTITUTION').map((inst) => {
                const details = institutionDetails[inst.id] || {
                  qualifications: inst.qualifications || [],
                  contracts: [
                    { title: '2026 年度培訓框架備忘錄', date: '2026/01/01 - 2026/12/31', status: 'ACTIVE' as const, value: 50000 }
                  ],
                  contacts: [
                    { date: '2026/05/22', channel: '系統登載', person: '訓練主管', summary: '機構基本主機資料同步完成。' }
                  ]
                };

                return (
                  <div key={inst.id} className="border border-slate-100 rounded-3xl p-6 bg-slate-50/30">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-5 mb-5">
                      <div className="flex items-center gap-3">
                        <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
                          <Building2 size={24} />
                        </div>
                        <div>
                          <h3 className="font-extrabold text-slate-900 text-lg">{inst.name}</h3>
                          <p className="text-slate-500 text-xs">{inst.contact || '連絡窗口未設定'} · {inst.email || '無電子郵件'}</p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button 
                          onClick={() => addContract(inst.id)}
                          className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200 rounded-xl transition-all"
                        >
                          + 新增歷程合約
                        </button>
                        <button 
                          onClick={() => addContactLog(inst.id)}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all"
                        >
                          + 新增連繫對帳
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      {/* Qualifications */}
                      <div className="space-y-3">
                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                          <Award size={12} /> 機構資質與授權學術資格
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {details.qualifications.length > 0 ? (
                            details.qualifications.map((q, idx) => (
                              <span key={idx} className="bg-slate-100 text-slate-700 text-xs px-3 py-1 rounded-full border border-slate-200/50 flex items-center gap-1">
                                <Check size={12} className="text-emerald-500" strokeWidth={3} /> {q}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400 italic">尚無登錄與特定專項資質。</span>
                          )}
                        </div>
                      </div>

                      {/* Past Contracts */}
                      <div className="space-y-3">
                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                          <FileText size={12} /> 過往合作合約與用印檔案 ({details.contracts.length})
                        </div>
                        <div className="space-y-2">
                          {details.contracts.map((c, idx) => (
                            <div key={idx} className="bg-white p-3 rounded-2xl border border-slate-100 flex items-center justify-between">
                              <div>
                                <h4 className="text-xs font-extrabold text-slate-800">{c.title}</h4>
                                <p className="text-[10px] text-slate-400 mt-0.5">{c.date} · TWD {c.value ? c.value.toLocaleString() : '實際對報'}</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`text-[9px] font-black px-2 py-0.5 rounded ${c.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100 animate-pulse' : 'bg-slate-100 text-slate-400'}`}>
                                  {c.status === 'ACTIVE' ? '合約有效' : '已過期'}
                                </span>
                                <button 
                                  onClick={() => alert(`📄 模擬合約檔案下載成功！\n名稱: ${c.title}`)}
                                  className="p-1 text-slate-400 hover:text-slate-900 transition-colors"
                                  title="下載框架合約 PDF"
                                >
                                  <ExternalLink size={12} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Contact Window Diaries */}
                      <div className="space-y-3">
                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                          <Clock size={12} /> 歷史聯繫與訪談實錄對帳
                        </div>
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {details.contacts.map((log, idx) => (
                            <div key={idx} className="bg-white p-3 rounded-2xl border border-slate-100 space-y-1">
                              <div className="flex items-center justify-between text-[9px] font-extrabold text-slate-400">
                                <span>{log.date} · {log.channel}</span>
                                <span className="text-purple-600">{log.person}</span>
                              </div>
                              <p className="text-xs text-slate-600 leading-relaxed italic pr-1">
                                {log.summary}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {instructors.filter(inst => inst.type === 'INSTITUTION').length === 0 && (
                <div className="p-12 text-center text-slate-400 italic bg-slate-50 border border-dashed rounded-3xl">
                  尚未建立任何學校/訓練機構。請先使用「師資清冊」將類型指定為「訓練機構」以在此集中管理合約與連繫記錄！
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Online Bidding Comparisons & Audit workflow Tab */}
      {mainTab === 'BIDDING' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Create comparison form */}
            <div className="col-span-1 lg:col-span-1 bg-white border border-slate-200 rounded-[2.5rem] p-6 lg:p-8 space-y-6 self-start shadow-sm">
              <div>
                <h2 className="text-lg font-black text-slate-900">新建多方詢比議價單</h2>
                <p className="text-slate-500 text-xs mt-1">選定需求中規劃課程，填入比價廠商，上傳評估報告至財務採購會簽。</p>
              </div>

              <form onSubmit={handleCreateBiddingSheet} className="space-y-5">
                {/* Course select */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold text-slate-600 uppercase tracking-wider block">對應待開課課程 (PLANNING/PLANNED)</label>
                  <select 
                    value={bidCourseId}
                    onChange={(e) => setBidCourseId(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 outline-none"
                    required
                  >
                    <option value="">-- 請選擇一門訓練課程 --</option>
                    {courses.filter(c => c.status === 'PLANNING' || c.status === 'PLANNED').map(c => (
                      <option key={c.id} value={c.id}>{c.title} ({c.department || '未置分類'})</option>
                    ))}
                  </select>
                </div>

                {/* Compare items */}
                <div className="space-y-4">
                  <span className="text-xs font-black text-slate-400 uppercase tracking-widest block">比價廠商 1~3 (Quotes Entry)</span>
                  
                  {[0, 1, 2].map(index => (
                    <div key={index} className="p-4 bg-slate-50 border border-slate-200/50 rounded-2xl space-y-3">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black bg-slate-800 text-white w-5 h-5 rounded-full flex items-center justify-center">
                          {index + 1}
                        </span>
                        <input 
                          type="text" 
                          placeholder="廠商 / 專家姓名"
                          value={bidProviders[index]?.name}
                          onChange={(e) => handleProviderQuoteChange(index, 'name', e.target.value)}
                          className="flex-1 bg-transparent border-b border-slate-200 focus:border-slate-800 outline-none text-xs font-bold text-slate-800 py-1"
                          required={index < 2}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[9px] text-slate-400 font-bold block mb-1">總報價 TWD</label>
                          <input 
                            type="number"
                            placeholder="價格"
                            value={bidProviders[index]?.price || ''}
                            onChange={(e) => handleProviderQuoteChange(index, 'price', parseInt(e.target.value) || 0)}
                            className="w-full bg-white px-2 py-1 rounded border border-slate-100 font-bold text-xs"
                            required={index < 2}
                          />
                        </div>
                        <div>
                          <label className="text-[9px] text-slate-400 font-bold block mb-1">規劃時數</label>
                          <input 
                            type="number"
                            placeholder="小時數"
                            value={bidProviders[index]?.hours || ''}
                            onChange={(e) => handleProviderQuoteChange(index, 'hours', parseInt(e.target.value) || 0)}
                            className="w-full bg-white px-2 py-1 rounded border border-slate-100 font-bold text-xs"
                            required={index < 2}
                          />
                        </div>
                      </div>

                      <div>
                        <input 
                          type="text" 
                          placeholder="課程優點 (如: AWS認證講師)"
                          value={bidProviders[index]?.pros}
                          onChange={(e) => handleProviderQuoteChange(index, 'pros', e.target.value)}
                          className="w-full bg-white px-2 py-1 rounded border border-slate-100 text-xs text-slate-600 mb-1"
                        />
                        <input 
                          type="text" 
                          placeholder="課程缺點/限制條件"
                          value={bidProviders[index]?.cons}
                          onChange={(e) => handleProviderQuoteChange(index, 'cons', e.target.value)}
                          className="w-full bg-white px-2 py-1 rounded border border-slate-100 text-xs text-slate-500"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Final chosen index Selection */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold text-slate-600 uppercase tracking-wider block">建議優先採購標的 (Chosen Provider)</label>
                  <select
                    value={bidChosenIndex}
                    onChange={(e) => setBidChosenIndex(parseInt(e.target.value))}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-150 rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500/20 outline-none"
                  >
                    <option value={0}>廠商 1 ({bidProviders[0]?.name || '未指定'})</option>
                    <option value={1}>廠商 2 ({bidProviders[1]?.name || '未指定'})</option>
                    <option value={2}>廠商 3 ({bidProviders[2]?.name || '未指定'})</option>
                  </select>
                </div>

                {/* Proposal File Drag & Upload zone */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold text-slate-600 uppercase tracking-wider block">上傳多方規格與議價對合表 (RPB Form)</label>
                  
                  <div 
                    onDragEnter={handleDrag}
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-2xl p-5 text-center flex flex-col items-center justify-center cursor-pointer transition-all ${
                      dragActive ? 'border-blue-500 bg-blue-50/20' : proposalFile ? 'border-emerald-300 bg-emerald-50/10' : 'border-slate-200 hover:border-slate-300'
                    }`}
                    onClick={handleFileUploadSim}
                  >
                    {proposalFile ? (
                      <div className="space-y-1">
                        <FileCheck className="text-emerald-500 mx-auto" size={28} />
                        <p className="text-xs font-black text-slate-800 line-clamp-1">{proposalFile.name}</p>
                        <p className="text-[10px] text-slate-400">{proposalFile.size} · 模擬成功 (點擊更換)</p>
                      </div>
                    ) : (
                      <div className="space-y-1 text-slate-400">
                        <Upload className="mx-auto text-slate-300" size={28} />
                        <p className="text-xs font-bold text-slate-700">拖曳檔案至此 或 <span className="text-blue-500">點擊模擬上傳</span></p>
                        <p className="text-[9px]">支援 WORD, Excel, PDF 報價單</p>
                      </div>
                    )}
                  </div>
                </div>

                <button 
                  type="submit"
                  className="w-full py-4 bg-slate-900 hover:bg-indigo-600 text-white font-extrabold text-sm rounded-2xl flex items-center justify-center gap-2 transition-all shadow-md active:scale-95"
                >
                  <FileCheck size={18} />
                  發起審核核签 (Submit for Approval)
                </button>
              </form>
            </div>

            {/* Bidding Sheets listing & Workflow monitoring */}
            <div className="col-span-1 lg:col-span-2 bg-white border border-slate-200 rounded-[2.5rem] p-6 lg:p-8 space-y-6">
              <div>
                <h2 className="text-lg font-black text-slate-900">組織線上簽核審核紀錄 ({biddingSheets.length})</h2>
                <p className="text-slate-500 text-xs mt-1">
                  串聯組織「財務與採購審核會簽」機制，監控多方詢比議價、估價限額放行情形
                </p>
              </div>

              <div className="space-y-6">
                {biddingSheets.map((sheet) => {
                  const currChosen = sheet.providers[sheet.chosenIndex] || { name: '無', price: 0 };
                  
                  return (
                    <div key={sheet.id} className="border border-slate-100 rounded-[2rem] p-6 bg-slate-50/50 space-y-5">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-100 pb-4">
                        <div>
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{sheet.id} · {new Date(sheet.createdAt).toLocaleDateString()}</span>
                          <h3 className="font-extrabold text-sm text-slate-900 mt-0.5">{sheet.courseTitle}</h3>
                        </div>

                        {/* Status flow timeline bar */}
                        <div className="flex items-center gap-1">
                          <span className={`text-[10px] font-black px-2.5 py-1 rounded-full border ${
                            sheet.status === 'SUBMITTED' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                            sheet.status === 'FINANCE_APPROVED' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                            'bg-emerald-50 text-emerald-600 border-emerald-100'
                          }`}>
                            {sheet.status === 'SUBMITTED' ? '待財務核署' :
                             sheet.status === 'FINANCE_APPROVED' ? '待採購議比價' :
                             '完簽核放'}
                          </span>
                        </div>
                      </div>

                      {/* Quoters details */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {sheet.providers.filter(p => p && p.name).map((p, idx) => {
                          const isChosenOne = idx === sheet.chosenIndex;
                          return (
                            <div key={idx} className={`p-4 rounded-2xl border bg-white ${
                              isChosenOne ? 'border-indigo-400 shadow-sm ring-1 ring-indigo-300' : 'border-slate-100'
                            }`}>
                              <div className="flex items-center justify-between mb-2">
                                <span className="font-extrabold text-slate-900 text-xs line-clamp-1">{p.name}</span>
                                {isChosenOne && (
                                  <span className="bg-indigo-100 text-indigo-700 text-[9px] font-black px-1.5 py-0.5 rounded">
                                    核定方案
                                  </span>
                                )}
                              </div>
                              <div className="text-sm font-black font-mono text-slate-800">TWD {p.price?.toLocaleString()}</div>
                              <p className="text-[10px] text-slate-400 mt-1">{p.hours} 小時</p>

                              <div className="mt-3 pt-2 border-t border-slate-50 text-[10px] space-y-1">
                                <div className="text-slate-600 line-clamp-1">✅ {p.pros || '無優勢登載'}</div>
                                <div className="text-slate-400 line-clamp-1">❌ {p.cons || '無限制條件'}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Upload details */}
                      <div className="bg-white p-4 rounded-2xl border border-slate-100 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 bg-slate-50 text-slate-400 rounded-xl">
                            <FileText size={18} />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 font-bold block">詢比對合附件 (Proposal Annex)</span>
                            <span className="text-xs font-bold text-slate-700">{sheet.uploadedProposalName} ({sheet.uploadedProposalSize})</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <button 
                            onClick={() => alert(`📦 正在下載、查閱「${sheet.uploadedProposalName}」...`)}
                            className="px-4 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-xl text-xs font-bold text-slate-600 transition-all flex items-center gap-1.5"
                          >
                            <Eye size={12} /> 預覽文件
                          </button>
                        </div>
                      </div>

                      {/* Manual Simulation control in UI to prove features to client */}
                      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 font-bold">
                          <Clock size={14} /> 審核歷程:
                          {sheet.status === 'SUBMITTED' ? (
                            <span className="text-amber-500 animate-pulse">● 待財務課查核首期預算</span>
                          ) : sheet.status === 'FINANCE_APPROVED' ? (
                            <span className="text-blue-500 animate-pulse">● 待採購處進行底價協議與用印</span>
                          ) : (
                            <span className="text-emerald-500 font-bold">● 已成功完簽，課程已自動回寫更新講師、預計訓練費用。</span>
                          )}
                        </div>

                        {sheet.status !== 'PROCUREMENT_APPROVED' ? (
                          <button
                            onClick={() => advanceBiddingStatus(sheet.id)}
                            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow transition-all active:scale-95 flex items-center gap-1.5"
                          >
                            <CheckCircle2 size={12} />
                            {sheet.status === 'SUBMITTED' ? '模擬財務簽署通過' : '模擬採購最終核定'}
                          </button>
                        ) : (
                          <div className="flex items-center gap-1 text-[11px] font-black text-emerald-600">
                            <Check size={14} strokeWidth={3} /> ONLINE SIGN-OFF COMPLETE
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {biddingSheets.length === 0 && (
                  <div className="p-12 text-center text-slate-400 italic border border-dashed rounded-3xl">
                    目前暫無詢比議價單。請從左側選擇待規備課的需求，填入報價并发起線上聯動審核！
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Instructor Modal Form (For adding / editing) */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 overflow-y-auto">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="bg-white rounded-[2rem] p-8 max-w-2xl w-full shadow-2xl relative my-8"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-xl font-bold text-slate-900 mb-2">
                {editingInstructor ? '修改講師資訊' : '新增講師或合作培訓機構'}
              </h3>
              <p className="text-slate-400 text-xs mb-6">請完善下列師資資歷與遴選細節</p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500">姓名或機構名稱 *</label>
                    <input 
                      type="text" 
                      required
                      value={formData.name}
                      onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="例如: 台灣人工智慧學院"
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500">類型 *</label>
                    <select 
                      value={formData.type}
                      onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value as InstructorType }))}
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium"
                    >
                      <option value="INTERNAL">內部講師</option>
                      <option value="EXTERNAL">外部講師</option>
                      <option value="INSTITUTION">外聘大專院校 / 培訓機構</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500">專長領域 (以半形逗號分隔) *</label>
                  <input 
                    type="text" 
                    required
                    value={formData.expertise}
                    onChange={(e) => setFormData(prev => ({ ...prev, expertise: e.target.value }))}
                    placeholder="管理職能, 關鍵字行銷, PMP實作, JavaScript"
                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  />
                </div>

                {formData.type === 'INSTITUTION' && (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500">機構特定資質證明 (以半形逗號分隔)</label>
                    <input 
                      type="text"
                      value={formData.qualifications}
                      onChange={(e) => setFormData(prev => ({ ...prev, qualifications: e.target.value }))}
                      placeholder="AWS核心認證, GRI官方合照, 教育部大專立案"
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500">電子郵件</label>
                    <input 
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="service@school.com"
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500">聯絡電話</label>
                    <input 
                      type="text"
                      value={formData.phone}
                      onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="02-12345678"
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                    />
                  </div>
                </div>

                {formData.type !== 'INTERNAL' && (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500">所屬機構/顧問社名稱 (可填獨立顧問)</label>
                    <input 
                      type="text"
                      value={formData.institutionName}
                      onChange={(e) => setFormData(prev => ({ ...prev, institutionName: e.target.value }))}
                      placeholder="智富企管顧問社"
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500">過往授課與實績簡介</label>
                  <textarea 
                    value={formData.experience}
                    onChange={(e) => setFormData(prev => ({ ...prev, experience: e.target.value }))}
                    placeholder="例如: 超過 10 年在大廠(台積電、聯發科等)講授專案管理，並擁有多張敏捷 PMP 證照..."
                    className="w-full h-20 px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm resize-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500">備註細節說明</label>
                  <input 
                    type="text"
                    value={formData.notes}
                    onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="例如: 週五全天時段不排授課、教材需至少於課前 2 週提供等..."
                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-slate-100">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400">實用性初始評估</label>
                    <input 
                      type="number"
                      step="0.1" 
                      min="1" 
                      max="5"
                      value={formData.ratingPractical}
                      onChange={(e) => setFormData(prev => ({ ...prev, ratingPractical: parseFloat(e.target.value) || 4.5 }))}
                      className="w-full px-2 py-1 bg-slate-50 border rounded text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400">互動引導初始</label>
                    <input 
                      type="number"
                      step="0.1" 
                      min="1" 
                      max="5"
                      value={formData.ratingInteractive}
                      onChange={(e) => setFormData(prev => ({ ...prev, ratingInteractive: parseFloat(e.target.value) || 4.5 }))}
                      className="w-full px-2 py-1 bg-slate-50 border rounded text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400">專業評級初始</label>
                    <input 
                      type="number"
                      step="0.1" 
                      min="1" 
                      max="5"
                      value={formData.ratingExpert}
                      onChange={(e) => setFormData(prev => ({ ...prev, ratingExpert: parseFloat(e.target.value) || 4.5 }))}
                      className="w-full px-2 py-1 bg-slate-50 border rounded text-xs font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-4">
                  <button 
                    type="button" 
                    onClick={closeModal}
                    className="py-3 bg-slate-100 text-slate-600 font-bold rounded-xl text-sm hover:bg-slate-200 transition-all"
                  >
                    取消
                  </button>
                  <button 
                    type="submit"
                    className="py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm transition-all"
                  >
                    確認儲存
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
