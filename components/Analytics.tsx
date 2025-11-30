import React, { useMemo, useState } from 'react';
import { Problem, DefaultMastery } from '../types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { MASTERY_COLORS, DEFAULT_MASTERY_COLOR } from '../constants';
import { getMasteryConfig } from '../services/storageService';

interface AnalyticsProps {
  problems: Problem[];
}

const Analytics: React.FC<AnalyticsProps> = ({ problems }) => {
  
  // -- Filters State --
  const [selectedTag, setSelectedTag] = useState('全部');
  const [selectedMastery, setSelectedMastery] = useState('全部');
  const [timeRange, setTimeRange] = useState('all'); // 'all', 'week', 'month'

  // -- Derived Data based on filters --
  const filteredProblems = useMemo(() => {
    const now = new Date();
    return problems.filter(p => {
      // Tag Filter
      if (selectedTag !== '全部' && !p.tags.includes(selectedTag)) return false;
      
      // Mastery Filter
      if (selectedMastery !== '全部' && !p.mastery.includes(selectedMastery)) return false;

      // Time Filter
      if (timeRange !== 'all') {
        const pDate = new Date(p.createdAt);
        const diffDays = (now.getTime() - pDate.getTime()) / (1000 * 3600 * 24);
        if (timeRange === 'week' && diffDays > 7) return false;
        if (timeRange === 'month' && diffDays > 30) return false;
      }
      return true;
    });
  }, [problems, selectedTag, selectedMastery, timeRange]);

  const allTags = useMemo(() => {
    const tags = new Set<string>();
    problems.forEach(p => p.tags.forEach(t => tags.add(t)));
    return ['全部', ...Array.from(tags).sort()];
  }, [problems]);
  
  const allMasteryLevels = useMemo(() => {
     const levels = new Set<string>(Object.values(DefaultMastery));
     problems.forEach(p => p.mastery.forEach(m => levels.add(m)));
     return ['全部', ...Array.from(levels)];
  }, [problems]);


  // -- Chart Data Preparation --

  // 1. Tag Distribution
  const tagData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredProblems.forEach(p => {
      p.tags.forEach(t => {
        counts[t] = (counts[t] || 0) + 1;
      });
    });
    
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10); // Top 10 tags
  }, [filteredProblems]);

  // 2. Mastery Distribution
  const masteryData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredProblems.forEach(p => {
      p.mastery.forEach(m => {
        counts[m] = (counts[m] || 0) + 1;
      });
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [filteredProblems]);

  // 3. Difficulty Distribution - Numeric (CF style)
  const numericDifficultyData = useMemo(() => {
    // Buckets: <1200, 1200-1400, 1400-1600, 1600-1900, 1900-2100, >2100
    const counts = { 
        '<1200': 0, 
        '1200-1400': 0, 
        '1400-1600': 0, 
        '1600-1900': 0, 
        '1900-2100': 0, 
        '>2100': 0 
    };
    
    filteredProblems.forEach(p => {
      const rating = Number(p.difficulty);
      if (!isNaN(rating) && rating > 0) {
        if (rating < 1200) counts['<1200']++;
        else if (rating < 1400) counts['1200-1400']++;
        else if (rating < 1600) counts['1400-1600']++;
        else if (rating < 1900) counts['1600-1900']++;
        else if (rating < 2100) counts['1900-2100']++;
        else counts['>2100']++;
      }
    });

    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [filteredProblems]);

  // 4. Difficulty Distribution - Text (Luogu/LC style)
  const textDifficultyData = useMemo(() => {
     const counts: Record<string, number> = {};
     filteredProblems.forEach(p => {
        // If it's NaN OR 0 (sometimes API returns 0 if unknown), treat as text bucket
        if (isNaN(Number(p.difficulty)) || Number(p.difficulty) === 0) {
            const d = p.difficulty ? p.difficulty.toString() : "未知";
            counts[d] = (counts[d] || 0) + 1;
        }
     });
     return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [filteredProblems]);

  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#06b6d4'];

  const getMasteryColor = (name: string, index: number) => {
      return MASTERY_COLORS[name] || COLORS[index % COLORS.length];
  }

  return (
    <div className="space-y-6">
      
      {/* Filters Bar */}
      <div className="bg-slate-850 p-4 rounded-xl border border-slate-700 flex flex-wrap gap-4 items-center">
          <span className="text-slate-400 font-semibold text-sm">筛选统计:</span>
          <select 
             value={selectedTag}
             onChange={(e) => setSelectedTag(e.target.value)}
             className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1 text-white text-sm outline-none"
          >
              {allTags.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          
          <select 
             value={selectedMastery}
             onChange={(e) => setSelectedMastery(e.target.value)}
             className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1 text-white text-sm outline-none"
          >
              {allMasteryLevels.map(m => <option key={m} value={m}>{m}</option>)}
          </select>

          <select
             value={timeRange}
             onChange={(e) => setTimeRange(e.target.value)}
             className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1 text-white text-sm outline-none"
          >
              <option value="all">所有时间</option>
              <option value="week">最近一周</option>
              <option value="month">最近一月</option>
          </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* KPI Cards */}
        <div className="md:col-span-2 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-850 p-4 rounded-xl border border-slate-700 text-center">
            <h3 className="text-slate-400 text-sm uppercase">总刷题数</h3>
            <p className="text-3xl font-bold text-white mt-1">{filteredProblems.length}</p>
          </div>
          <div className="bg-slate-850 p-4 rounded-xl border border-slate-700 text-center">
            <h3 className="text-slate-400 text-sm uppercase">已掌握</h3>
            <p className="text-3xl font-bold text-emerald-400 mt-1">
              {(() => {
                const config = getMasteryConfig();
                return filteredProblems.filter(p => {
                  const hasMastered = p.mastery.some(m => config.mastered.includes(m));
                  const hasNeedsReview = p.mastery.some(m => config.needsReview.includes(m));
                  // 如果同时有已掌握和需复习的标签，按需复习处理
                  return hasMastered && !hasNeedsReview;
                }).length;
              })()}
            </p>
          </div>
          <div className="bg-slate-850 p-4 rounded-xl border border-slate-700 text-center">
            <h3 className="text-slate-400 text-sm uppercase">需复习</h3>
            <p className="text-3xl font-bold text-yellow-400 mt-1">
              {(() => {
                const config = getMasteryConfig();
                return filteredProblems.filter(p => {
                  const hasNeedsReview = p.mastery.some(m => config.needsReview.includes(m));
                  // 如果有需复习标签，就算需复习（即使同时有已掌握标签）
                  return hasNeedsReview;
                }).length;
              })()}
            </p>
          </div>
          <div className="bg-slate-850 p-4 rounded-xl border border-slate-700 text-center">
            <h3 className="text-slate-400 text-sm uppercase">总复习次数</h3>
            <p className="text-3xl font-bold text-indigo-400 mt-1">
              {filteredProblems.reduce((acc, curr) => acc + (curr.reviewCount || 0), 0)}
            </p>
          </div>
        </div>

        {/* Top Tags Chart */}
        <div className="bg-slate-850 p-6 rounded-xl border border-slate-700 h-80">
          <h3 className="text-lg font-bold text-white mb-4">热门标签 (Top 10)</h3>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={tagData} layout="vertical">
              <XAxis type="number" stroke="#94a3b8" />
              <YAxis dataKey="name" type="category" width={100} stroke="#94a3b8" fontSize={12} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }}
                cursor={{fill: '#334155', opacity: 0.4}}
              />
              <Bar dataKey="value" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Mastery Pie Chart */}
        <div className="bg-slate-850 p-6 rounded-xl border border-slate-700 h-80">
          <h3 className="text-lg font-bold text-white mb-4">掌握情况分布</h3>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={masteryData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={5}
                dataKey="value"
              >
                {masteryData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={getMasteryColor(entry.name, index)} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }} />
              <Legend verticalAlign="bottom" height={36} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Numeric Difficulty Distribution (CF) */}
        <div className="bg-slate-850 p-6 rounded-xl border border-slate-700 h-80">
          <h3 className="text-lg font-bold text-white mb-4">难度分布 (分数型)</h3>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={numericDifficultyData}>
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} interval={0} angle={-15} textAnchor="end" height={50} />
              <YAxis stroke="#94a3b8" allowDecimals={false} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }} cursor={{fill: '#334155', opacity: 0.4}} />
              <Bar dataKey="value" fill="#ec4899" radius={[4, 4, 0, 0]} barSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Text Difficulty Distribution (Luogu/Other) */}
        <div className="bg-slate-850 p-6 rounded-xl border border-slate-700 h-80">
            <h3 className="text-lg font-bold text-white mb-4">难度分布 (等级/文本)</h3>
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={textDifficultyData}>
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} interval={0} />
                <YAxis stroke="#94a3b8" allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }} cursor={{fill: '#334155', opacity: 0.4}} />
                <Bar dataKey="value" fill="#06b6d4" radius={[4, 4, 0, 0]} barSize={40} />
                </BarChart>
            </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default Analytics;