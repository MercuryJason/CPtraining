import React, { useState, useMemo, useEffect } from 'react';
import { Problem, DefaultMastery } from '../types';
import { MASTERY_COLORS, DEFAULT_MASTERY_COLOR } from '../constants';
import { ExternalLink, Edit2, Trash2, Shuffle, FileText, Grid, List, CheckCircle, RotateCcw, Eye, Code, Calendar, Edit3, Save } from 'lucide-react';
import { saveProblem } from '../services/storageService';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkBreaks from 'remark-breaks';
import rehypeKatex from 'rehype-katex';

interface ProblemListProps {
  problems: Problem[];
  onEdit: (p: Problem) => void;
  onDelete: (id: string) => void;
  onRefresh: () => void;
  openProblemId?: string | null;
  onOpenComplete?: () => void;
}

type ViewMode = 'grid' | 'compact';
type SortOption = 'date-desc' | 'date-asc' | 'difficulty-desc' | 'difficulty-asc' | 'review-asc';

const ProblemList: React.FC<ProblemListProps> = ({ problems, onEdit, onDelete, onRefresh, openProblemId, onOpenComplete }) => {
  const [search, setSearch] = useState('');
  const [filterMastery, setFilterMastery] = useState<string>('全部');
  const [selectedTag, setSelectedTag] = useState<string>('全部');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortOption, setSortOption] = useState<SortOption>('date-desc');
  
  const [selectedProblem, setSelectedProblem] = useState<Problem | null>(null);
  const [selectedProblemTab, setSelectedProblemTab] = useState<'description' | 'notes' | 'code'>('description');
  const [editCodeContent, setEditCodeContent] = useState('');
  const [editDescriptionContent, setEditDescriptionContent] = useState('');
  const [editNotesContent, setEditNotesContent] = useState('');
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [isEditingNotes, setIsEditingNotes] = useState(false);

  // Helper function to separate description and notes
  const separateDescriptionAndNotes = (notes: string) => {
    if (!notes) return { description: '', notes: '' };
    const separatorIndex = notes.indexOf('\n---\n');
    if (separatorIndex !== -1) {
      return {
        description: notes.substring(0, separatorIndex).trim(),
        notes: notes.substring(separatorIndex + 5).trim()
      };
    }
    // If no separator, treat all as notes (for backward compatibility)
    return { description: '', notes: notes };
  };

  // Handle auto-open prop
  useEffect(() => {
    if (openProblemId) {
      const p = problems.find(p => p.id === openProblemId);
      if (p) {
        handleOpenDetail(p);
      }
      if (onOpenComplete) onOpenComplete();
    }
  }, [openProblemId, problems]);

  const allTags = useMemo(() => {
    const tags = new Set<string>();
    problems.forEach(p => p.tags.forEach(t => tags.add(t)));
    return ['全部', ...Array.from(tags).sort()];
  }, [problems]);

  const allMasteryLevels = useMemo(() => {
     const levels = new Set<string>();
     problems.forEach(p => p.mastery.forEach(m => levels.add(m)));
     return ['全部', ...Array.from(levels)];
  }, [problems]);

  const filteredAndSortedProblems = useMemo(() => {
    let result = problems.filter(p => {
      const matchesSearch = p.title.toLowerCase().includes(search.toLowerCase());
      const matchesMastery = filterMastery === '全部' || p.mastery.includes(filterMastery);
      const matchesTag = selectedTag === '全部' || p.tags.includes(selectedTag);
      return matchesSearch && matchesMastery && matchesTag;
    });

    result = result.sort((a, b) => {
      switch (sortOption) {
        case 'date-desc':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'date-asc':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'review-asc':
          return (a.reviewCount || 0) - (b.reviewCount || 0);
        case 'difficulty-desc':
        case 'difficulty-asc':
          const getDiffVal = (d: string | number) => {
             if (typeof d === 'number') return d;
             const parsed = parseFloat(d as string);
             return isNaN(parsed) ? 0 : parsed;
          };
          const valA = getDiffVal(a.difficulty);
          const valB = getDiffVal(b.difficulty);
          return sortOption === 'difficulty-desc' ? valB - valA : valA - valB;
        default:
          return 0;
      }
    });

    return result;
  }, [problems, search, filterMastery, selectedTag, sortOption]);

  const handleRandomPick = () => {
    const sourceList = filteredAndSortedProblems.length > 0 ? filteredAndSortedProblems : problems;
    if (sourceList.length === 0) return;
    
    const rand = sourceList[Math.floor(Math.random() * sourceList.length)];
    handleOpenDetail(rand);
  };

  const handleOpenDetail = (p: Problem) => {
      setSelectedProblem(p);
      setEditCodeContent(p.code || '');
      const { description, notes } = separateDescriptionAndNotes(p.notes || '');
      setEditDescriptionContent(description);
      setEditNotesContent(notes);
      setSelectedProblemTab('description');
      setIsEditingDescription(false);
      setIsEditingNotes(false);
  };

  const handleReviewIncrement = (problem: Problem) => {
    const updated = { ...problem, reviewCount: (problem.reviewCount || 0) + 1, updatedAt: new Date().toISOString() };
    saveProblem(updated);
    onRefresh(); 
    if (selectedProblem && selectedProblem.id === problem.id) {
       setSelectedProblem(updated);
    }
  };

  const handleSaveCode = () => {
    if (!selectedProblem) return;
    const updated = { ...selectedProblem, code: editCodeContent, updatedAt: new Date().toISOString() };
    saveProblem(updated);
    onRefresh();
    setSelectedProblem(updated);
    alert("代码已保存");
  };

  const handleSaveDescription = () => {
    if (!selectedProblem) return;
    // Combine description and notes when saving
    let combinedNotes = '';
    if (editDescriptionContent && editNotesContent) {
      combinedNotes = `${editDescriptionContent}\n\n---\n\n${editNotesContent}`;
    } else if (editDescriptionContent) {
      combinedNotes = editDescriptionContent;
    } else if (editNotesContent) {
      combinedNotes = editNotesContent;
    }
    const updated = { ...selectedProblem, notes: combinedNotes, updatedAt: new Date().toISOString() };
    saveProblem(updated);
    onRefresh();
    setSelectedProblem(updated);
    setIsEditingDescription(false);
  };

  const handleSaveNotes = () => {
    if (!selectedProblem) return;
    // Combine description and notes when saving
    let combinedNotes = '';
    if (editDescriptionContent && editNotesContent) {
      combinedNotes = `${editDescriptionContent}\n\n---\n\n${editNotesContent}`;
    } else if (editDescriptionContent) {
      combinedNotes = editDescriptionContent;
    } else if (editNotesContent) {
      combinedNotes = editNotesContent;
    }
    const updated = { ...selectedProblem, notes: combinedNotes, updatedAt: new Date().toISOString() };
    saveProblem(updated);
    onRefresh();
    setSelectedProblem(updated);
    setIsEditingNotes(false);
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('zh-CN', {month: 'numeric', day: 'numeric'});
    } catch (e) { return '-'; }
  };

  return (
    <div className="space-y-6">
      {/* Filters & Toolbar */}
      <div className="bg-slate-850 p-4 rounded-xl border border-slate-700 flex flex-col md:flex-row gap-4 justify-between sticky top-20 z-10 shadow-lg">
        <div className="flex flex-wrap gap-3 flex-1 items-center">
          <input
            type="text"
            placeholder="搜索题目..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white outline-none min-w-[150px] text-sm"
          />
          <select
            value={filterMastery}
            onChange={(e) => setFilterMastery(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white outline-none text-sm max-w-[120px]"
          >
            {allMasteryLevels.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          <select
            value={selectedTag}
            onChange={(e) => setSelectedTag(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white outline-none text-sm max-w-[120px]"
          >
            {allTags.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          
          <div className="h-6 w-px bg-slate-700 mx-1 hidden md:block"></div>

          <div className="flex items-center gap-2 bg-slate-900 rounded-lg p-1 border border-slate-700">
             <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'}`}><Grid className="w-4 h-4" /></button>
             <button onClick={() => setViewMode('compact')} className={`p-1.5 rounded ${viewMode === 'compact' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'}`}><List className="w-4 h-4" /></button>
          </div>

          <select
             value={sortOption}
             onChange={(e) => setSortOption(e.target.value as SortOption)}
             className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white outline-none text-sm"
          >
            <option value="date-desc">最近录入</option>
            <option value="date-asc">最早录入</option>
            <option value="difficulty-desc">难度降序</option>
            <option value="difficulty-asc">难度升序</option>
            <option value="review-asc">复习次数</option>
          </select>
        </div>
        
        <button
          onClick={handleRandomPick}
          className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 font-semibold whitespace-nowrap shadow-lg shadow-purple-900/20"
        >
          <Shuffle className="w-4 h-4" /> 随机抽题
        </button>
      </div>

      {/* Problem List */}
      <div className={`${viewMode === 'grid' ? 'grid grid-cols-1 gap-4' : 'flex flex-col gap-2'}`}>
        {filteredAndSortedProblems.map(problem => (
          <div 
            key={problem.id} 
            className={`bg-slate-850 border border-slate-700 hover:border-slate-600 transition-all group ${
              viewMode === 'grid' ? 'rounded-xl p-5 relative' : 'rounded-lg p-3 flex items-center gap-4'
            }`}
          >
            {/* --- GRID VIEW CONTENT --- */}
            {viewMode === 'grid' && (
              <>
                <div className="flex flex-col h-full">
                  {/* 1. Title TOP */}
                  <div className="flex items-start justify-between mb-3">
                      <a href={problem.link} target="_blank" rel="noopener noreferrer" className="text-xl font-bold text-white hover:text-indigo-400 flex items-center gap-2 leading-snug">
                        {problem.title} <ExternalLink className="w-4 h-4 text-slate-500" />
                      </a>
                      <div className="text-xs text-slate-600 flex items-center gap-1 shrink-0 ml-4">
                        <Calendar className="w-3 h-3"/> {formatDate(problem.createdAt)}
                      </div>
                  </div>

                  {/* 2. Tags BELOW Title */}
                  <div className="flex flex-wrap gap-2 mb-4">
                    {problem.tags.map(tag => (
                      <span key={tag} className="text-xs text-indigo-300 bg-indigo-900/30 px-2 py-0.5 rounded border border-indigo-500/30">
                        {tag}
                      </span>
                    ))}
                    {problem.tags.length === 0 && <span className="text-xs text-slate-600 italic">无标签</span>}
                  </div>
                  
                  {/* 3. Meta Data & Mastery (Bottom) */}
                  <div className="flex items-center gap-3 text-xs mt-auto pt-2 border-t border-slate-800/50">
                      <span className="bg-slate-900 px-2 py-0.5 rounded border border-slate-700 text-slate-400">
                          {problem.platform}
                      </span>
                      {problem.difficulty && (
                          <span className="text-yellow-500 font-mono font-semibold">
                          Diff: {problem.difficulty}
                          </span>
                      )}
                      {/* Mastery Badges */}
                      <div className="flex gap-1">
                          {problem.mastery.map(m => (
                            <span key={m} className={`px-2 py-0.5 rounded-md text-[10px] font-bold text-white shadow-sm ${MASTERY_COLORS[m] || DEFAULT_MASTERY_COLOR}`}>
                              {m}
                            </span>
                          ))}
                      </div>

                      <div className="flex-1"></div> {/* Spacer */}
                      <span className="flex items-center gap-1 text-slate-500" title="复习次数">
                          <RotateCcw className="w-3 h-3"/> {problem.reviewCount || 0}
                      </span>
                  </div>

                  <div className="flex gap-2 mt-4">
                      <button onClick={() => handleOpenDetail(problem)} className="flex-1 px-4 py-1.5 bg-slate-800 text-indigo-400 rounded-lg hover:bg-slate-700 text-sm flex items-center justify-center gap-1 font-bold transition-colors">
                        <Eye className="w-4 h-4" /> 查看 & 复习
                      </button>
                      <button onClick={() => onEdit(problem)} className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg hover:bg-slate-700 text-sm flex items-center gap-1">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => onDelete(problem.id)} className="px-3 py-1.5 bg-slate-800 text-red-400 rounded-lg hover:bg-slate-700">
                        <Trash2 className="w-4 h-4" />
                      </button>
                  </div>
                </div>
              </>
            )}

            {/* --- COMPACT VIEW CONTENT --- */}
            {viewMode === 'compact' && (
              <>
                 <div className="flex flex-col gap-0.5 shrink-0 min-w-[6px]">
                    {problem.mastery.slice(0, 3).map(m => <div key={m} className={`w-1.5 h-1.5 rounded-full ${MASTERY_COLORS[m] || DEFAULT_MASTERY_COLOR}`} title={m}></div>)}
                 </div>
                 <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                       <span className="font-semibold text-white hover:text-indigo-400 truncate text-sm cursor-pointer" onClick={() => handleOpenDetail(problem)}>
                         {problem.title}
                       </span>
                       <span className="text-[10px] text-slate-500 px-1 border border-slate-700 rounded">{problem.platform}</span>
                    </div>
                 </div>
                 <div className="text-[10px] text-slate-500 shrink-0 w-20 text-right">
                     {formatDate(problem.createdAt)}
                 </div>
                 <div className="hidden md:flex gap-1 shrink-0">
                    {problem.tags.slice(0, 2).map(tag => (
                        <span key={tag} className="text-[10px] text-indigo-300 bg-indigo-900/20 px-1.5 rounded border border-indigo-500/20">
                          {tag}
                        </span>
                      ))}
                 </div>
                 <div className="flex gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => handleOpenDetail(problem)} className="p-1.5 hover:bg-slate-700 rounded text-indigo-400"><Eye className="w-3.5 h-3.5" /></button>
                    <button onClick={() => onEdit(problem)} className="p-1.5 hover:bg-slate-700 rounded text-slate-400"><Edit2 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => onDelete(problem.id)} className="p-1.5 hover:bg-slate-700 rounded text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                 </div>
              </>
            )}
          </div>
        ))}
        {filteredAndSortedProblems.length === 0 && (
          <div className="text-center text-slate-500 py-10">没有找到匹配的题目。</div>
        )}
      </div>

      {/* Problem Detail Modal */}
      {selectedProblem && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-slate-850 rounded-2xl max-w-4xl w-full border border-slate-600 shadow-2xl flex flex-col h-[85vh]">
            <div className="p-6 border-b border-slate-700 flex justify-between items-start">
               <div>
                  <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                    {selectedProblem.title}
                  </h3>
                  <div className="mt-2 text-indigo-300 text-sm font-semibold flex items-center gap-2">
                    <span className="text-xs text-slate-400 font-normal px-2 py-0.5 rounded border border-slate-600">{selectedProblem.platform}</span>
                    {selectedProblem.mastery.map(m => (
                       <span key={m} className={`px-2 py-0.5 rounded text-[10px] ${MASTERY_COLORS[m] || 'bg-slate-700'}`}>{m}</span>
                    ))}
                  </div>
               </div>
               <div className="text-right">
                  <div className="text-yellow-500 font-mono font-bold text-lg">{selectedProblem.difficulty}</div>
                  <div className="text-slate-500 text-sm mt-1">复习: {selectedProblem.reviewCount || 0} 次</div>
               </div>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-700 bg-slate-900/50">
               <button 
                  onClick={() => setSelectedProblemTab('description')}
                  className={`px-6 py-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-colors ${selectedProblemTab === 'description' ? 'border-indigo-500 text-white' : 'border-transparent text-slate-400 hover:text-white'}`}
               >
                  <FileText className="w-4 h-4"/> 题目描述
               </button>
               <button 
                  onClick={() => setSelectedProblemTab('notes')}
                  className={`px-6 py-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-colors ${selectedProblemTab === 'notes' ? 'border-indigo-500 text-white' : 'border-transparent text-slate-400 hover:text-white'}`}
               >
                  <FileText className="w-4 h-4"/> 笔记 & 思路
               </button>
               <button 
                  onClick={() => setSelectedProblemTab('code')}
                  className={`px-6 py-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-colors ${selectedProblemTab === 'code' ? 'border-indigo-500 text-white' : 'border-transparent text-slate-400 hover:text-white'}`}
               >
                  <Code className="w-4 h-4"/> AC 代码
               </button>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col">
                {selectedProblemTab === 'description' && (
                    <div className="flex-1 flex flex-col bg-slate-900/50 relative group">
                        {isEditingDescription ? (
                           <>
                              <textarea 
                                 className="flex-1 bg-slate-900 p-6 font-mono text-sm text-slate-300 outline-none resize-none leading-relaxed"
                                 value={editDescriptionContent}
                                 onChange={(e) => setEditDescriptionContent(e.target.value)}
                                 placeholder="# 在此输入题目描述..."
                              />
                              <div className="absolute top-4 right-4 flex gap-2">
                                 <button onClick={handleSaveDescription} className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-sm flex items-center gap-1 shadow-lg hover:bg-emerald-700 transition-colors">
                                    <Save className="w-4 h-4" /> 保存
                                 </button>
                                 <button onClick={() => setIsEditingDescription(false)} className="bg-slate-700 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-slate-600 transition-colors">
                                    取消
                                 </button>
                              </div>
                           </>
                        ) : (
                           <>
                              <div className="p-6 overflow-y-auto custom-scrollbar flex-1 markdown-content">
                                  {editDescriptionContent ? (
                                      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath, remarkBreaks]} rehypePlugins={[rehypeKatex]}>{editDescriptionContent}</ReactMarkdown>
                                  ) : (
                                      <p className="text-slate-600 italic">暂无题目描述。</p>
                                  )}
                              </div>
                              <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button onClick={() => setIsEditingDescription(true)} className="bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-sm flex items-center gap-1 shadow-lg hover:bg-indigo-700 transition-colors">
                                     <Edit3 className="w-4 h-4" /> 修改描述
                                  </button>
                              </div>
                           </>
                        )}
                    </div>
                )}

                {selectedProblemTab === 'notes' && (
                    <div className="flex-1 flex flex-col bg-slate-900/50 relative group">
                        {isEditingNotes ? (
                           <>
                              <textarea 
                                 className="flex-1 bg-slate-900 p-6 font-mono text-sm text-slate-300 outline-none resize-none leading-relaxed"
                                 value={editNotesContent}
                                 onChange={(e) => setEditNotesContent(e.target.value)}
                                 placeholder="# 在此输入笔记..."
                              />
                              <div className="absolute top-4 right-4 flex gap-2">
                                 <button onClick={handleSaveNotes} className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-sm flex items-center gap-1 shadow-lg hover:bg-emerald-700 transition-colors">
                                    <Save className="w-4 h-4" /> 保存
                                 </button>
                                 <button onClick={() => setIsEditingNotes(false)} className="bg-slate-700 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-slate-600 transition-colors">
                                    取消
                                 </button>
                              </div>
                           </>
                        ) : (
                           <>
                              <div className="p-6 overflow-y-auto custom-scrollbar flex-1 markdown-content">
                                  {editNotesContent ? (
                                      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath, remarkBreaks]} rehypePlugins={[rehypeKatex]}>{editNotesContent}</ReactMarkdown>
                                  ) : (
                                      <p className="text-slate-600 italic">暂无笔记记录。</p>
                                  )}
                              </div>
                              <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button onClick={() => setIsEditingNotes(true)} className="bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-sm flex items-center gap-1 shadow-lg hover:bg-indigo-700 transition-colors">
                                     <Edit3 className="w-4 h-4" /> 修改笔记
                                  </button>
                              </div>
                           </>
                        )}
                        
                        {!isEditingNotes && (
                            <div className="p-4 border-t border-slate-800 flex gap-2 overflow-x-auto">
                                {selectedProblem.tags.map(tag => (
                                    <span key={tag} className="text-xs bg-slate-800 text-slate-300 px-2 py-1 rounded flex items-center gap-1 whitespace-nowrap"><ExternalLink className="w-3 h-3"/> {tag}</span>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {selectedProblemTab === 'code' && (
                    <div className="flex-1 flex flex-col bg-slate-950">
                        <textarea 
                           className="flex-1 bg-transparent p-6 font-mono text-sm text-emerald-400 outline-none resize-none leading-relaxed"
                           value={editCodeContent}
                           onChange={(e) => setEditCodeContent(e.target.value)}
                           placeholder="// 在此粘贴或修改代码..."
                           spellCheck={false}
                        />
                        <div className="bg-slate-900 p-2 border-t border-slate-800 flex justify-end">
                            <button onClick={handleSaveCode} className="px-3 py-1 bg-indigo-600 text-white text-xs rounded hover:bg-indigo-700">保存代码修改</button>
                        </div>
                    </div>
                )}
            </div>

            <div className="p-6 border-t border-slate-700 bg-slate-800 rounded-b-2xl flex gap-4">
              <a 
                href={selectedProblem.link} 
                target="_blank"
                rel="noreferrer"
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center gap-2 py-3 rounded-xl text-white font-bold transition-all"
              >
                <ExternalLink className="w-5 h-5"/> 前往解题
              </a>
              
              <button 
                onClick={() => handleReviewIncrement(selectedProblem)}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center gap-2 py-3 rounded-xl text-white font-bold transition-all"
              >
                <CheckCircle className="w-5 h-5"/> 标记已复习 (+1)
              </button>

              <button 
                onClick={() => setSelectedProblem(null)}
                className="px-6 bg-slate-700 hover:bg-slate-600 py-3 rounded-xl text-white font-semibold transition-all"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProblemList;