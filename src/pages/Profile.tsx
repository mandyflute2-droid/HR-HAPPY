import React, { useEffect, useState } from 'react';
import { useAuth } from '../components/AuthContext';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Enrollment, Course } from '../types';
import { 
  Award, 
  MapPin, 
  Briefcase, 
  Mail, 
  QrCode,
  Download,
  ShieldCheck,
  X,
  Printer,
  CheckCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';

export const Profile: React.FC = () => {
  const { profile } = useAuth();
  const [enrollments, setEnrollments] = useState<(Enrollment & { course?: Course })[]>([]);
  const [showQR, setShowQR] = useState(false);
  const [selectedCert, setSelectedCert] = useState<(Enrollment & { course?: Course }) | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!profile) return;
      const eSnap = await getDocs(query(collection(db, 'enrollments'), where('userId', '==', profile.uid)));
      const eData = eSnap.docs.map(d => ({ id: d.id, ...d.data() } as Enrollment));

      // Fetch course details for each enrollment
      const enriched = await Promise.all(eData.map(async (e) => {
        const cSnap = await getDocs(query(collection(db, 'courses'), where('__name__', '==', e.courseId)));
        return { ...e, course: cSnap.docs[0]?.data() as Course };
      }));

      setEnrollments(enriched);
    };
    fetchData();
  }, [profile]);

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Header Card */}
      <section className="bg-white rounded-[2rem] border border-slate-200 p-8 shadow-sm">
        <div className="flex flex-col md:flex-row items-center gap-8">
          <div className="w-32 h-32 rounded-3xl bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center text-white text-4xl font-bold shadow-xl shadow-blue-500/20">
            {profile?.name.charAt(0)}
          </div>
          <div className="flex-1 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mb-4">
              <h1 className="text-3xl font-bold text-slate-900">{profile?.name}</h1>
              <span className="px-3 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded-full border border-blue-200 flex items-center gap-1">
                <ShieldCheck size={14} /> {profile?.role}
              </span>
            </div>
            <div className="flex flex-wrap justify-center md:justify-start gap-6 text-slate-500 text-sm">
              <span className="flex items-center gap-2"><Briefcase size={16} /> {profile?.department} / {profile?.jobTitle}</span>
              <span className="flex items-center gap-2"><Mail size={16} /> {profile?.email}</span>
              <span className="flex items-center gap-2"><MapPin size={16} /> 台北總部</span>
            </div>
          </div>
          <button 
            onClick={() => setShowQR(!showQR)}
            className="flex flex-col items-center gap-2 p-4 border border-slate-100 rounded-2xl bg-slate-50 hover:bg-white hover:border-blue-500 transition-all group"
          >
            <QrCode size={32} className="text-slate-400 group-hover:text-blue-600" />
            <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">數位識別碼</span>
          </button>
        </div>

        {showQR && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            className="mt-8 pt-8 border-t border-slate-100 flex flex-col items-center"
          >
            <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xl">
              <QRCodeSVG value={`ais_etp_user_${profile?.uid}`} size={200} />
            </div>
            <p className="mt-4 text-xs text-slate-400">行動端簽到專用 QR Code</p>
          </motion.div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Learning History */}
        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-xl font-bold text-slate-900 px-2">數位學習歷程 (IDP)</h2>
          <div className="space-y-4">
            {enrollments.length > 0 ? enrollments.map((e) => (
              <div key={e.id} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-all group">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex gap-4">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      e.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-600' : 'bg-blue-100 text-blue-600'
                    }`}>
                      <Award size={24} />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 mb-1 group-hover:text-blue-600 transition-colors">
                        {e.course?.title || '載入中...'}
                      </h3>
                      <p className="text-xs text-slate-500 mb-3">報名日期: {new Date(e.createdAt || '').toLocaleDateString()}</p>
                      <div className="flex flex-wrap gap-2">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
                          e.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {e.status}
                        </span>
                        {e.l2_learning_score && (
                          <span className="px-3 py-1 bg-blue-50 text-blue-700 text-[10px] font-bold rounded-full animate-pulse">
                            L2 分數: {e.l2_learning_score}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {e.status === 'COMPLETED' && (
                    <button 
                      onClick={() => setSelectedCert(e)}
                      className="flex items-center gap-2 px-4 py-2.5 text-blue-600 hover:bg-blue-50 rounded-xl transition-all border border-blue-100 font-bold text-xs"
                    >
                      <Download size={14} />
                      <span>預覽電子證書</span>
                    </button>
                  )}
                </div>
              </div>
            )) : (
              <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-300 text-slate-400 italic">
                尚無培訓課程參與記錄
              </div>
            )}
          </div>
        </div>

        {/* Certificates & Badges */}
        <div className="space-y-6">
          <h2 className="text-xl font-bold text-slate-900 px-2">獲得獎勵</h2>
          <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm text-center">
            <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center text-yellow-600 mx-auto mb-4 border-4 border-yellow-50">
              <Award size={32} />
            </div>
            <h3 className="font-bold text-slate-900 mb-2">數位先鋒勳章</h3>
            <p className="text-sm text-slate-500 mb-6">成功完成 3 門數位轉型相關課程</p>
            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className={`aspect-square rounded-xl ${i < 3 ? 'bg-blue-100' : 'bg-slate-50 grayscale opacity-30'} transition-all`} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Certificate Preview Modal */}
      <AnimatePresence>
        {selectedCert && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="bg-white rounded-[2rem] p-6 max-w-2xl w-full shadow-2xl relative"
            >
              <button 
                onClick={() => setSelectedCert(null)}
                className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all"
              >
                <X size={20} />
              </button>

              {/* Certificate frame block */}
              <div className="border-8 border-double border-amber-600/30 p-8 rounded-2xl bg-amber-50/5 text-center relative overflow-hidden my-4">
                <div className="absolute -top-10 -left-10 w-40 h-40 bg-amber-500/5 rounded-full blur-2xl"></div>
                
                {/* Gold emblem icon */}
                <div className="w-16 h-16 bg-gradient-to-tr from-amber-500 to-yellow-600 text-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-amber-500/20 border-4 border-amber-50 relative z-10">
                  <Award size={32} strokeWidth={2} />
                </div>

                <span className="text-[10px] bg-amber-100 text-amber-800 px-3 py-1 rounded-full uppercase tracking-widest font-black">
                  EDUTRAIN CEU CERTIFICATE
                </span>

                <h2 className="font-serif text-3xl font-bold text-slate-900 mt-6 tracking-wide select-none">
                  結業證明證書
                </h2>
                <div className="w-24 h-0.5 bg-amber-500/40 mx-auto mt-2 mb-8"></div>

                <p className="text-xs text-slate-400 uppercase tracking-wider font-extrabold">茲證明同仁</p>
                <p className="text-2xl font-extrabold text-slate-800 mt-2 mb-1">{profile?.name}</p>
                <p className="text-xs text-slate-500 mb-6 font-medium">({profile?.department} / {profile?.jobTitle})</p>

                <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
                  於本平台智慧發展體系中，以優異表現修習並確實完成由企業核定之訓練項目，
                  取得優良評級結考成效。
                </p>

                <h3 className="text-lg font-black text-indigo-700 mt-6 select-all font-sans">
                  「 {selectedCert.course?.title} 」
                </h3>

                <div className="grid grid-cols-2 gap-4 mt-8 pt-6 border-t border-slate-100 text-left">
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">結業考评等評</span>
                    <span className="text-sm font-black text-amber-600">PASS (L2 Score: {selectedCert.l2_learning_score || '90+'})</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">認證發行日期</span>
                    <span className="text-xs font-bold text-slate-600">{new Date(selectedCert.createdAt || '').toLocaleDateString()}</span>
                  </div>
                </div>

                {/* Footer seal mockup */}
                <div className="mt-8 flex items-center justify-between">
                  <div className="text-left">
                    <p className="text-[9px] text-slate-400 font-bold block">EDU_PRO AUTHORISED CODE</p>
                    <p className="text-[9px] font-mono text-slate-500">AIS-ETP-{(selectedCert.id || 'N/A').toUpperCase()}</p>
                  </div>
                  
                  <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 text-[10px] font-black px-2.5 py-1 rounded border border-emerald-100">
                    <CheckCircle size={12} strokeWidth={3} />
                    HR VERIFIED
                  </div>
                </div>
              </div>

              {/* Modal footer controls */}
              <div className="flex gap-2 justify-end mt-4">
                <button 
                  onClick={() => alert('🖨️ 證書下載準備完成，正在模擬生成 PDF / 啟動列印裝置。')}
                  className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all flex items-center gap-2"
                >
                  <Printer size={14} />
                  模擬列印
                </button>
                <button 
                  onClick={() => alert('📥 成功將 SVG 電子結業證書下載至您的裝置 (TNA_L2_Cert.pdf)！')}
                  className="px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-2 shadow-lg shadow-blue-500/10"
                >
                  <Download size={14} />
                  下載高清證書檔案
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
