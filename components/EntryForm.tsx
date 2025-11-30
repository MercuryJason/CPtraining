import React, { useState, useEffect, useRef } from 'react';
import { Problem, Platform } from '../types';
import { LUOGU_DIFFICULTIES } from '../constants';
import { saveProblem, getProblemTags, getAllUniqueMasteries, getDefaultLayout, saveDefaultLayout, LayoutMode } from '../services/storageService';
import { fetchProblemInfo } from '../services/codeforcesService';
import { summarizeProblem } from '../services/geminiService';
import { fetchProblemStatement } from '../services/problemFetchService';
import { Loader2, Plus, Wand2, Save, Upload, Columns, Code, BookOpen, History, FileText, Tag, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkBreaks from 'remark-breaks';
import rehypeKatex from 'rehype-katex';

interface EntryFormProps {
  onSaved: () => void;
  editProblem?: Problem | null;
}

const EntryForm: React.FC<EntryFormProps> = ({ onSaved, editProblem }) => {
  const [link, setLink] = useState('');
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<string>(Platform.Other);
  const [tags, setTags] = useState<string[]>([]);
  const [mastery, setMastery] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState('');
  const [problemDescription, setProblemDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [code, setCode] = useState('');
  const [reviewCount, setReviewCount] = useState(0);
  
  const [activeTab, setActiveTab] = useState<'description' | 'notes' | 'code'>('description');
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');
  const [newMasteryInput, setNewMasteryInput] = useState('');
  const [showTagSelector, setShowTagSelector] = useState(false);
  
  // Layout State for notes editor - 从 localStorage 读取默认值
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(getDefaultLayout());
  
  // 当布局模式改变时，保存到 localStorage
  useEffect(() => {
    saveDefaultLayout(layoutMode);
  }, [layoutMode]);
  
  // Sync scroll between notes editor and preview
  useEffect(() => {
    const editor = editorRef.current;
    const preview = previewRef.current;
    
    if (!editor || !preview || activeTab !== 'notes') return;
    
    const handleEditorScroll = () => {
      if (isScrollingRef.current) return;
      isScrollingRef.current = true;
      
      const editorScrollTop = editor.scrollTop;
      const editorScrollHeight = editor.scrollHeight;
      const editorClientHeight = editor.clientHeight;
      const editorMaxScroll = editorScrollHeight - editorClientHeight;
      
      // 避免除以零
      if (editorMaxScroll <= 0) {
        isScrollingRef.current = false;
        return;
      }
      
      const scrollRatio = editorScrollTop / editorMaxScroll;
      const previewScrollHeight = preview.scrollHeight;
      const previewClientHeight = preview.clientHeight;
      const previewMaxScroll = previewScrollHeight - previewClientHeight;
      
      // 只有当预览区域也有滚动条时才同步
      if (previewMaxScroll > 0) {
        preview.scrollTop = scrollRatio * previewMaxScroll;
      }
      
      requestAnimationFrame(() => {
        isScrollingRef.current = false;
      });
    };
    
    editor.addEventListener('scroll', handleEditorScroll);
    
    return () => {
      editor.removeEventListener('scroll', handleEditorScroll);
    };
  }, [notes, layoutMode, activeTab]);

  // Sync scroll between description editor and preview
  useEffect(() => {
    const editor = descriptionEditorRef.current;
    const preview = descriptionPreviewRef.current;
    
    if (!editor || !preview || activeTab !== 'description') return;
    
    const handleEditorScroll = () => {
      if (isDescriptionScrollingRef.current) return;
      isDescriptionScrollingRef.current = true;
      
      const editorScrollTop = editor.scrollTop;
      const editorScrollHeight = editor.scrollHeight;
      const editorClientHeight = editor.clientHeight;
      const editorMaxScroll = editorScrollHeight - editorClientHeight;
      
      // 避免除以零
      if (editorMaxScroll <= 0) {
        isDescriptionScrollingRef.current = false;
        return;
      }
      
      const scrollRatio = editorScrollTop / editorMaxScroll;
      const previewScrollHeight = preview.scrollHeight;
      const previewClientHeight = preview.clientHeight;
      const previewMaxScroll = previewScrollHeight - previewClientHeight;
      
      // 只有当预览区域也有滚动条时才同步
      if (previewMaxScroll > 0) {
        preview.scrollTop = scrollRatio * previewMaxScroll;
      }
      
      requestAnimationFrame(() => {
        isDescriptionScrollingRef.current = false;
      });
    };
    
    editor.addEventListener('scroll', handleEditorScroll);
    
    return () => {
      editor.removeEventListener('scroll', handleEditorScroll);
    };
  }, [problemDescription, layoutMode, activeTab]);
  
  // History Data
  const [historyTags, setHistoryTags] = useState<string[]>([]);
  const [historyMasteries, setHistoryMasteries] = useState<string[]>([]);

  // Markdown file input
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Refs for sync scrolling
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const descriptionEditorRef = useRef<HTMLTextAreaElement>(null);
  const descriptionPreviewRef = useRef<HTMLDivElement>(null);
  const isScrollingRef = useRef(false);
  const isDescriptionScrollingRef = useRef(false);

  useEffect(() => {
    setHistoryTags(getProblemTags());
    setHistoryMasteries(getAllUniqueMasteries());

    if (editProblem) {
      setLink(editProblem.link);
      setTitle(editProblem.title);
      setPlatform(editProblem.platform);
      setTags(editProblem.tags);
      setMastery(editProblem.mastery);
      setDifficulty(editProblem.difficulty.toString());
      
      // 从 notes 中分离题目描述和笔记
      const notesContent = editProblem.notes || '';
      const separatorIndex = notesContent.indexOf('\n---\n');
      if (separatorIndex !== -1) {
        setProblemDescription(notesContent.substring(0, separatorIndex).trim());
        setNotes(notesContent.substring(separatorIndex + 5).trim());
      } else {
        // 如果没有分隔符，全部作为笔记（兼容旧数据）
        setProblemDescription('');
        setNotes(notesContent);
      }
      
      setCode(editProblem.code || '');
      setReviewCount(editProblem.reviewCount || 0);
    }
  }, [editProblem]);
  
  // 当布局模式改变时，保存到 localStorage
  useEffect(() => {
    saveDefaultLayout(layoutMode);
  }, [layoutMode]);

  // 🔧 标题清洗：去掉末尾的 "InputOutput"（不管中间有没有空格）
  const cleanProblemTitle = (raw: string): string => {
    if (!raw) return raw;
    let t = raw.replace(/Input\s*Output$/i, '').trim();
    return t;
  };

  // 目前支持自动抓题面的站点列表（现在只有 Codeforces，后续可以在这里扩展）
  const SUPPORTED_PROBLEM_SITES = [
  'codeforces.com',
  'luogu.com.cn',
  'atcoder.jp',
  'leetcode.com',
  'leetcode.cn',
];
  const isSupportedProblemUrl = (url: string) =>
    SUPPORTED_PROBLEM_SITES.some(domain => url.includes(domain));

  // 原来的“抓取信息”（标题 / 难度 / 标签）逻辑，保留
  const handleFetchInfo = async () => {
    if (!link) return;
    setLoading(true);
    
    // Auto-detect Platform
    if (link.includes('codeforces.com')) setPlatform(Platform.Codeforces);
    else if (link.includes('leetcode')) setPlatform(Platform.LeetCode);
    else if (link.includes('luogu')) setPlatform(Platform.Luogu);
    else if (link.includes('atcoder')) setPlatform(Platform.AtCoder);

    const info = await fetchProblemInfo(link);
    if (info) {
      if (info.title) {
        setTitle(cleanProblemTitle(info.title));
      }
      if (info.rating && info.rating !== 0) setDifficulty(info.rating.toString());
      if (info.tags.length > 0) {
        setTags(prev => Array.from(new Set([...prev, ...info.tags])));
      }
    }
    setLoading(false);
  };

  // 通用：按链接自动抓题面 + 概述（当前仅实现部分站点）
  // 注意：这里只保留 AI 生成的题目描述，不把原始题面写进 notes
  const handleFetchAndSummarize = async () => {
    if (!link) return;

    if (!isSupportedProblemUrl(link)) {
      alert('当前版本只支持少数网站自动抓题面（目前是 Codeforces），之后会逐步支持更多 OJ。');
      return;
    }

    setLoading(true);
    setAiLoading(true);

    try {
      // 1. 调用后端 /api/problem 抓题面（内部会根据站点分发）
      const fetched = await fetchProblemStatement(link);

      // 2. 设置标题（先清洗）
      if (fetched.title) {
        setTitle(cleanProblemTitle(fetched.title));
      }

      const originalStatement = fetched.statement;

      // 3. 将原始题面放到题目描述区域
      setProblemDescription(originalStatement);

      // 4. 调用 AI，总结题目要求，覆盖到题目描述区域
      const summary = await summarizeProblem(originalStatement);
      if (summary) {
        setProblemDescription(summary);
      }
    } catch (e) {
      console.error(e);
      alert('获取题面或 AI 概述失败，请检查链接或稍后重试');
    } finally {
      setLoading(false);
      setAiLoading(false);
    }
  };

  // 手动"提取摘要"：根据当前题目描述的内容来概述，覆盖题目描述
  const handleAIAnalyze = async () => {
    if (!problemDescription) return;
    setAiLoading(true);

    try {
      const summary = await summarizeProblem(problemDescription);
      if (summary) {
        setProblemDescription(summary);
      }
    } finally {
      setAiLoading(false);
    }
  };

  const toggleTag = (tag: string) => {
    setTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  };

  const toggleMastery = (m: string) => {
    setMastery(prev => prev.includes(m) ? prev.filter(item => item !== m) : [...prev, m]);
  };

  const addNewTag = () => {
    if (newTagInput && !tags.includes(newTagInput)) {
      setTags([...tags, newTagInput]);
      setNewTagInput('');
    }
  };

  const addNewMastery = () => {
    if (newMasteryInput && !mastery.includes(newMasteryInput)) {
      setMastery([...mastery, newMasteryInput]);
      setNewMasteryInput('');
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      setNotes(prev => prev ? prev + '\n\n' + text : text);
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSave = () => {
    if (!title || !link) {
      alert("标题和链接是必填项");
      return;
    }

    // 合并题目描述和笔记，用 --- 分隔
    let combinedNotes = '';
    if (problemDescription && notes) {
      combinedNotes = `${problemDescription}\n\n---\n\n${notes}`;
    } else if (problemDescription) {
      combinedNotes = problemDescription;
    } else if (notes) {
      combinedNotes = notes;
    }

    const newProblem: Problem = {
      id: editProblem ? editProblem.id : crypto.randomUUID(),
      link,
      title,
      platform,
      tags,
      mastery,
      difficulty: isNaN(Number(difficulty)) ? difficulty : Number(difficulty),
      notes: combinedNotes,
      code,
      reviewCount: reviewCount,
      createdAt: editProblem ? editProblem.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    saveProblem(newProblem);
    onSaved();
  };

  // Combine default and history options
  const availableTags = Array.from(new Set([...historyTags, ...tags])).slice(0, 30);
  const availableMasteries = Array.from(new Set([...historyMasteries, ...mastery]));

  return (
    <div className="bg-slate-850 p-6 rounded-xl border border-slate-700 shadow-xl max-w-7xl mx-auto flex flex-col gap-6">
      
      {/* Top Section: Meta Data */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-6 border-b border-slate-700">
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              {editProblem ? '编辑题目' : '录入新题'}
            </h2>
          </div>
          
          <div className="space-y-3">
            {/* URL */}
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 block">链接 / URL</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="https://..."
                />
                <button
                  onClick={handleFetchInfo}
                  disabled={loading}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-lg text-sm"
                >
                  {loading ? <Loader2 className="animate-spin w-4 h-4" /> : '抓取'}
                </button>
                {/* 一键题面 + 概述（当前仅部分网站支持） */}
                <button
                  onClick={handleFetchAndSummarize}
                  disabled={loading || aiLoading || !link}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-lg text-sm flex items-center gap-1 disabled:opacity-50"
                >
                  {(loading || aiLoading) ? (
                    <Loader2 className="animate-spin w-4 h-4" />
                  ) : (
                    <>一键题面+概述</>
                  )}
                </button>
              </div>
            </div>

            {/* Title */}
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 block">标题</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>

            {/* Platform & Difficulty */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 block">平台</label>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm outline-none"
                >
                  {Object.values(Platform).map(p => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 block">难度</label>
                {platform === Platform.Luogu ? (
                  <select 
                    value={difficulty} 
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm outline-none"
                  >
                    <option value="">选择难度</option>
                    {LUOGU_DIFFICULTIES.map(d => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm outline-none"
                    placeholder="分数/等级"
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Top: Tags & Mastery */}
        <div className="space-y-4">
          {/* Mastery */}
          <div>
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 block flex justify-between">
              <span>掌握状态 (多选)</span>
              <span className="text-[10px] text-slate-600 flex items-center gap-1">
                <History className="w-3 h-3" /> 历史记录
              </span>
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {availableMasteries.map(m => (
                <button
                  key={m}
                  onClick={() => toggleMastery(m)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                    mastery.includes(m)
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  {m}
                </button>
              ))}
              {availableMasteries.length === 0 && (
                <span className="text-xs text-slate-500 italic">暂无状态，请自定义</span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newMasteryInput}
                onChange={(e) => setNewMasteryInput(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-xs text-white outline-none w-32"
                placeholder="自定义状态..."
              />
              <button onClick={addNewMastery} className="text-indigo-400 hover:text-indigo-300">
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 block">
              <span>算法标签</span>
            </label>
            {/* 只显示已选中的标签 */}
            <div className="flex flex-wrap gap-1.5 mb-2 min-h-[32px]">
              {tags.length > 0 ? (
                tags.map(t => (
                  <button
                    key={t}
                    onClick={() => toggleTag(t)}
                    className="px-2 py-0.5 rounded text-[11px] border bg-emerald-900/50 border-emerald-500 text-emerald-300 hover:bg-emerald-800/50 transition-colors flex items-center gap-1"
                  >
                    {t}
                    <X className="w-3 h-3" />
                  </button>
                ))
              ) : (
                <span className="text-xs text-slate-600 italic">未选择标签</span>
              )}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowTagSelector(true)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-xs flex items-center gap-1"
              >
                <Tag className="w-3 h-3" /> 选择标签
              </button>
              <input
                type="text"
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addNewTag()}
                className="bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-xs text-white outline-none flex-1"
                placeholder="添加新标签..."
              />
              <button onClick={addNewTag} className="text-indigo-400 hover:text-indigo-300">
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs for Editor */}
      <div className="flex items-center gap-1 border-b border-slate-700">
        <button
          onClick={() => setActiveTab('description')}
          className={`px-4 py-2 text-sm font-medium flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'description'
              ? 'border-indigo-500 text-white'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <FileText className="w-4 h-4" /> 题目描述
        </button>
        <button
          onClick={() => setActiveTab('notes')}
          className={`px-4 py-2 text-sm font-medium flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'notes'
              ? 'border-indigo-500 text-white'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Columns className="w-4 h-4" /> 笔记 / 思路
        </button>
        <button
          onClick={() => setActiveTab('code')}
          className={`px-4 py-2 text-sm font-medium flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'code'
              ? 'border-indigo-500 text-white'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Code className="w-4 h-4" /> AC 代码
        </button>
      </div>

      {/* Editor Content */}
      <div className="flex-1 flex flex-col min-h-[500px]" style={{ maxHeight: 'calc(100vh - 350px)' }}>
        {activeTab === 'description' ? (
          <>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400 ml-1">在此粘贴题目描述，AI 将自动提取关键信息</span>
              <div className="flex gap-3">
                <button
                  onClick={handleAIAnalyze}
                  disabled={aiLoading || !problemDescription}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-lg text-sm flex items-center gap-1 disabled:opacity-50"
                >
                  {aiLoading
                    ? <Loader2 className="animate-spin w-4 h-4" />
                    : <><Wand2 className="w-4 h-4" /> AI 提取摘要</>}
                </button>
              </div>
            </div>

            <div className="flex-1 flex border border-slate-700 rounded-xl overflow-hidden bg-slate-900 min-h-0 flex-row">
              {/* Editor */}
              <div className={`w-1/2 flex-shrink-0 ${
                layoutMode === 'editor-right' ? 'order-2 border-l border-r-0' : 'order-1 border-r border-slate-700'
              } flex flex-col min-h-0 overflow-hidden`}>
                <div className="bg-slate-800 px-3 py-1 text-xs text-slate-400 font-mono border-b border-slate-700 flex-shrink-0">
                  DESCRIPTION EDITOR
                </div>
                <textarea
                  ref={descriptionEditorRef}
                  value={problemDescription}
                  onChange={(e) => setProblemDescription(e.target.value)}
                  className="flex-1 bg-slate-900 p-4 pb-32 text-sm font-mono text-slate-300 outline-none resize-none focus:bg-slate-900/50 transition-colors leading-relaxed min-h-0 overflow-y-auto custom-scrollbar"
                  placeholder="粘贴题目描述内容...\n\n点击 'AI 提取摘要' 按钮，AI 将自动分析并覆盖此内容"
                  style={{ paddingBottom: '8rem' }}
                />
              </div>

              {/* Preview */}
              <div className={`w-1/2 flex-shrink-0 ${
                layoutMode === 'editor-right' ? 'order-1' : 'order-2'
              } flex flex-col bg-slate-950/50 min-h-0 overflow-hidden`}>
                <div className="bg-slate-800 px-3 py-1 text-xs text-slate-400 font-mono border-b border-slate-700 flex-shrink-0">
                  PREVIEW
                </div>
                <div 
                  ref={descriptionPreviewRef}
                  className="flex-1 p-4 overflow-y-auto markdown-content custom-scrollbar" 
                  style={{ minHeight: 0, height: '100%' }}
                >
                  {problemDescription ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath, remarkBreaks]} rehypePlugins={[rehypeKatex]}>
                      {problemDescription}
                    </ReactMarkdown>
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-600 italic">
                      预览区域
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : activeTab === 'notes' ? (
          <>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400 ml-1">支持 Markdown & LaTeX ($E=mc^2$)</span>
              <div className="flex gap-3">
                <div
                  className="text-xs flex items-center gap-1 text-emerald-500 cursor-help"
                  title="请在主菜单点击'笔记本'查看所有笔记"
                >
                  <BookOpen className="w-3 h-3" /> 笔记本视图
                </div>
                
                {/* Layout Toggle Button */}
                <div className="flex items-center gap-1">
                  <div className="relative group">
                    <button
                      onClick={() => {
                        setLayoutMode(layoutMode === 'editor-left' ? 'editor-right' : 'editor-left');
                      }}
                      className="text-xs flex items-center gap-1 text-slate-400 hover:text-white transition-colors"
                      title="切换布局"
                    >
                      <Columns className="w-3 h-3" />
                      <span>布局</span>
                    </button>
                    <div className="absolute right-0 top-full mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 px-2 py-1 text-xs text-slate-300">
                      {layoutMode === 'editor-left' && '编辑器左 | 渲染右'}
                      {layoutMode === 'editor-right' && '编辑器右 | 渲染左'}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      saveDefaultLayout(layoutMode);
                      alert('已设置为默认布局');
                    }}
                    className="text-xs text-slate-400 hover:text-white transition-colors px-1"
                    title="设为默认布局"
                  >
                    默认
                  </button>
                </div>
                
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs flex items-center gap-1 text-slate-400 hover:text-white transition-colors"
                >
                  <Upload className="w-3 h-3" /> 导入 .md
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".md"
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </div>
            </div>

            <div className="flex-1 flex border border-slate-700 rounded-xl overflow-hidden bg-slate-900 min-h-0 flex-row">
              {/* Editor */}
              <div className={`w-1/2 flex-shrink-0 ${
                layoutMode === 'editor-right' ? 'order-2 border-l border-r-0' : 'order-1 border-r border-slate-700'
              } flex flex-col min-h-0 overflow-hidden`}>
                <div className="bg-slate-800 px-3 py-1 text-xs text-slate-400 font-mono border-b border-slate-700 flex-shrink-0">
                  EDITOR
                </div>
                <textarea
                  ref={editorRef}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="flex-1 bg-slate-900 p-4 pb-32 text-sm font-mono text-slate-300 outline-none resize-none focus:bg-slate-900/50 transition-colors leading-relaxed min-h-0 overflow-y-auto custom-scrollbar"
                  placeholder="# 输入你的笔记和思路..."
                  style={{ paddingBottom: '8rem' }}
                />
              </div>

              {/* Preview */}
              <div className={`w-1/2 flex-shrink-0 ${
                layoutMode === 'editor-right' ? 'order-1' : 'order-2'
              } flex flex-col bg-slate-950/50 min-h-0 overflow-hidden`}>
                <div className="bg-slate-800 px-3 py-1 text-xs text-slate-400 font-mono border-b border-slate-700 flex-shrink-0">
                  PREVIEW
                </div>
                <div 
                  ref={previewRef}
                  className="flex-1 p-4 overflow-y-auto markdown-content custom-scrollbar" 
                  style={{ minHeight: 0, height: '100%' }}
                >
                  {notes ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath, remarkBreaks]} rehypePlugins={[rehypeKatex]}>
                      {notes}
                    </ReactMarkdown>
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-600 italic">
                      预览区域
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col border border-slate-700 rounded-xl overflow-hidden bg-slate-900">
            <div className="bg-slate-800 px-3 py-1 text-xs text-slate-400 font-mono border-b border-slate-700 flex justify-between">
              <span>CODE EDITOR</span>
              <span className="text-[10px] opacity-70">Paste your solution here</span>
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="flex-1 bg-slate-950 p-4 text-sm font-mono text-emerald-300 outline-none resize-none"
              placeholder="// Paste your C++, Python, or Java code here..."
              spellCheck={false}
            />
          </div>
        )}
      </div>

      <div className="flex justify-end pt-4 border-t border-slate-700">
        <button
          onClick={handleSave}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-indigo-900/20 transition-all active:scale-95"
        >
          <Save className="w-5 h-5" />
          {editProblem ? '更新保存' : '保存记录'}
        </button>
      </div>

      {/* Tag Selector Modal */}
      {showTagSelector && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm" onClick={() => setShowTagSelector(false)}>
          <div className="bg-slate-850 rounded-2xl max-w-2xl w-full border border-slate-600 shadow-2xl flex flex-col max-h-[80vh]" onClick={(e) => e.stopPropagation()}>
            <div className="p-6 border-b border-slate-700 flex justify-between items-center">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Tag className="w-5 h-5" /> 选择算法标签
              </h3>
              <button
                onClick={() => setShowTagSelector(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
              {availableTags.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {availableTags.map(t => (
                    <button
                      key={t}
                      onClick={() => toggleTag(t)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                        tags.includes(t)
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500 hover:bg-slate-800'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 text-center py-8">暂无可用标签</p>
              )}
            </div>

            <div className="p-6 border-t border-slate-700 flex justify-end">
              <button
                onClick={() => setShowTagSelector(false)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg font-medium"
              >
                完成
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EntryForm;