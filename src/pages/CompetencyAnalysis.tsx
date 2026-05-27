import React, { useEffect, useState } from 'react';
import { 
  Radar, 
  RadarChart, 
  PolarGrid, 
  PolarAngleAxis, 
  PolarRadiusAxis, 
  ResponsiveContainer,
  Legend,
  Tooltip
} from 'recharts';
import { useAuth } from '../components/AuthContext';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Competency, UserCompetencyScore } from '../types';
import { motion } from 'motion/react';
import { Info, Sparkles, AlertCircle } from 'lucide-react';

import { getLearningRecommendations } from '../services/geminiService';

export const CompetencyAnalysis: React.FC = () => {
  const { profile } = useAuth();
  const [data, setData] = useState<any[]>([]);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      if (!profile) return;
      try {
        const compSnap = await getDocs(collection(db, 'competencies'));
        const allComps = compSnap.docs.map(d => ({ id: d.id, ...d.data() } as Competency));

        const scoreSnap = await getDocs(query(collection(db, `users/${profile.uid}/competencies`)));
        const userScores = scoreSnap.docs.map(d => d.data() as UserCompetencyScore);

        const chartData = allComps.map(c => {
          const userScore = userScores.find(s => s.competencyId === c.id)?.score || 0;
          return {
            subject: c.name,
            A: userScore,
            B: c.benchmark,
            fullMark: 5,
          };
        });

        setData(chartData);

        // Fetch AI Recommendations if gaps exist
        const gaps = chartData.filter(d => d.B > d.A).map(d => ({ subject: d.subject, gap: d.B - d.A }));
        if (gaps.length > 0) {
          setAiLoading(true);
          const aiRecs = await getLearningRecommendations(gaps);
          setRecommendations(aiRecs.recommendations || []);
          setAiLoading(false);
        }
      } catch (error) {
        console.error("Analysis data fetch error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [profile]);

  if (loading) return <div className="flex justify-center py-20">載入中...</div>;

  return (
    <div className="space-y-8">
      {/* ... previous content remain similar but use recommendations ... */}
      <header>
        <h1 className="text-2xl font-bold text-slate-900">職能落差分析 (Competency Gap)</h1>
        <p className="text-slate-500">直觀對比您的當前職能與崗位要求標準</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Radar Chart Container */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm min-h-[400px]"
        >
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-bold text-slate-800">個人能力分佈</h3>
            <div className="flex gap-4 text-xs font-medium">
              <span className="flex items-center gap-1"><div className="w-3 h-3 bg-blue-500 rounded-full" /> 目前現狀</span>
              <span className="flex items-center gap-1"><div className="w-3 h-3 bg-slate-300 rounded-full" /> 職務要求</span>
            </div>
          </div>
          
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="80%" data={data}>
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 12 }} />
                <PolarRadiusAxis angle={30} domain={[0, 5]} tick={false} axisLine={false} />
                <Radar
                  name="個人表現"
                  dataKey="A"
                  stroke="#3b82f6"
                  fill="#3b82f6"
                  fillOpacity={0.4}
                />
                <Radar
                  name="基準要求"
                  dataKey="B"
                  stroke="#94a3b8"
                  fill="#94a3b8"
                  fillOpacity={0.1}
                />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* AI Recommendations */}
        <div className="space-y-6">
          <section className="bg-slate-900 p-8 rounded-3xl text-white">
            <div className="flex items-center gap-2 mb-4 text-blue-400">
              <Sparkles size={20} className={aiLoading ? "animate-pulse" : ""} />
              <h3 className="font-bold">AI 智慧學習路徑建議</h3>
            </div>
            {aiLoading ? (
              <p className="text-slate-400 text-sm animate-pulse">正在生成個人化建議...</p>
            ) : recommendations.length > 0 ? (
              <>
                <p className="text-slate-400 text-sm mb-6">
                  基於您的職能落差，Gemini 建議優先強化以下領域：
                </p>
                <div className="space-y-3">
                  {recommendations.map((item, i) => (
                    <div key={i} className="p-4 bg-white/5 border border-white/10 rounded-2xl hover:bg-white/10 transition-colors">
                      <div className="flex justify-between items-start mb-1">
                        <p className="font-bold text-sm text-blue-400">{item.title}</p>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          item.priority === 'HIGH' ? 'bg-red-500/20 text-red-400' : 'bg-blue-500/20 text-blue-400'
                        }`}>
                          {item.priority}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{item.reason}</p>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-slate-400 text-sm italic">目前表現優異，暫無明顯落差建議。</p>
            )}
          </section>

          <section className="bg-white p-8 rounded-3xl border border-slate-200">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <AlertCircle className="text-orange-500" size={20} />
              職能缺口詳情
            </h3>
            <div className="space-y-4">
              {data.filter(d => d.B > d.A).map((d, i) => (
                <div key={i} className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">{d.subject}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-orange-500" 
                        style={{ width: `${(d.A / d.B) * 100}%` }}
                      />
                    </div>
                    <span className="font-bold text-orange-600">-{d.B - d.A} pt</span>
                  </div>
                </div>
              ))}
              {data.filter(d => d.B > d.A).length === 0 && (
                <div className="text-center py-4 text-emerald-600 font-medium">所有的職能皆已達成基準要求！</div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
