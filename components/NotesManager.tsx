import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Note, Problem } from '../types';
import { getNotes, saveNote, deleteNote, getProblemTags, findNoteByTitle, getAllUniqueTags, saveProblem, getDefaultLayout, saveDefaultLayout, LayoutMode } from '../services/storageService';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkBreaks from 'remark-breaks';
import rehypeKatex from 'rehype-katex';
import { Plus, Tag, Trash2, Edit3, Save, Upload, FileText, ExternalLink, X, Layout, Columns, Rows } from 'lucide-react';

interface NotesManagerProps {
  problems: Problem[];
  onRefresh: () => void;
  onNavigateToProblem: (id: string) => void;
}

const NotesManager: React.FC<NotesManagerProps> = ({ problems, onRefresh, onNavigateToProblem }) => {
  const [activeTab, setActiveTab] = useState<'all' | 'standalone' | 'problems'>('all');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  
  // Standalone notes state - initialized from storage
  const [notes, setNotes] = useState<Note[]>(getNotes());
  
  // Editor State
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editTags, setEditTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');
  
  // Filter State
  const [search, setSearch] = useState('');
  const [filterTag, setFilterTag] = useState('全部');
  
  // Layout State - 从 localStorage 读取默认值
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(getDefaultLayout());
  
  // 当布局模式改变时，保存到 localStorage
  useEffect(() => {
    saveDefaultLayout(layoutMode);
  }, [layoutMode]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sidebarScrollRef = useRef<HTMLDivElement>(null);

  // Sync internal notes state when component mounts or updates
  useEffect(() => {
    setNotes(getNotes());
  }, []);

  const handleRefreshNotes = () => {
    // Force a fresh read from storage
    const latestNotes = getNotes();
    setNotes([...latestNotes]); 
    onRefresh(); // Trigger parent app refresh (for problems)
  };

  const allTags = useMemo(() => getAllUniqueTags(), [problems, notes]);
  const suggestedTags = useMemo(() => getProblemTags(), [problems]);
  
  // 根据当前标签页和搜索关键词筛选后的笔记，计算可用的标签（用于标签筛选下拉框）
  const availableFilterTags = useMemo(() => {
    let baseList: Array<{ id: string, title: string, type: 'note' | 'problem', tags: string[], date: string, content: string, obj: any }> = [];
    
    // 根据 activeTab 筛选
    if (activeTab === 'all' || activeTab === 'standalone') {
      baseList = baseList.concat(notes.map(n => ({
        id: n.id, title: n.title, type: 'note', tags: n.tags, date: n.updatedAt, content: n.content, obj: n
      })));
    }
    
    if (activeTab === 'all' || activeTab === 'problems') {
      baseList = baseList.concat(problems.filter(p => p.notes).map(p => ({
        id: p.id, title: p.title, type: 'problem', tags: p.tags, date: p.updatedAt, content: p.notes, obj: p
      })));
    }

    // 根据搜索关键词筛选
    const searchFiltered = baseList.filter(item => {
      const matchSearch = item.title.toLowerCase().includes(search.toLowerCase()) || item.content.toLowerCase().includes(search.toLowerCase());
      return matchSearch;
    });

    // 从筛选后的列表中提取标签
    const tags = new Set<string>();
    searchFiltered.forEach(item => {
      item.tags.forEach(t => tags.add(t));
    });
    return ['全部', ...Array.from(tags).sort()];
  }, [activeTab, search, notes, problems]);

  // 只包含独立笔记中使用的标签（不包括题目标签）- 用于编辑时的标签选择
  const standaloneNoteTags = useMemo(() => {
    const tags = new Set<string>();
    notes.forEach(n => n.tags.forEach(t => tags.add(t)));
    return Array.from(tags).sort();
  }, [notes]);

  const items = useMemo(() => {
    let list: Array<{ id: string, title: string, type: 'note' | 'problem', tags: string[], date: string, content: string, obj: any }> = [];
    
    if (activeTab === 'all' || activeTab === 'standalone') {
      list = list.concat(notes.map(n => ({
        id: n.id, title: n.title, type: 'note', tags: n.tags, date: n.updatedAt, content: n.content, obj: n
      })));
    }
    
    if (activeTab === 'all' || activeTab === 'problems') {
      list = list.concat(problems.filter(p => p.notes).map(p => ({
        id: p.id, title: p.title, type: 'problem', tags: p.tags, date: p.updatedAt, content: p.notes, obj: p
      })));
    }

    return list.filter(item => {
      const matchSearch = item.title.toLowerCase().includes(search.toLowerCase()) || item.content.toLowerCase().includes(search.toLowerCase());
      const matchTag = filterTag === '全部' || item.tags.includes(filterTag);
      return matchSearch && matchTag;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [notes, problems, activeTab, search, filterTag]);

  // 当切换标签时，清空选中状态和编辑状态，重置滚动位置，避免画面偏移
  useEffect(() => {
    setSelectedNoteId(null);
    setIsEditing(false);
    setIsCreating(false);
    setEditTitle('');
    setEditContent('');
    setEditTags([]);
    // 重置侧边栏滚动位置
    if (sidebarScrollRef.current) {
      sidebarScrollRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  // --- Create Logic ---
  const handleStartCreate = () => {
    setIsCreating(true);
    setIsEditing(true);
    setSelectedNoteId(null);
    setEditTitle('');
    setEditContent('');
    setEditTags([]);
  };

  // --- Select Logic ---
  const handleSelect = (id: string, type: 'note' | 'problem') => {
    if (isCreating) {
        if ((editTitle || editContent) && !confirm("放弃新建笔记？")) return;
        setIsCreating(false);
    }
    
    setSelectedNoteId(id);
    setIsEditing(false);
    const item = items.find(i => i.id === id);
    if (item) {
      setEditTitle(item.title);
      setEditContent(item.content);
      setEditTags(item.tags);
    }
  };

  // --- Save Logic ---
  const handleSave = () => {
    if (isCreating) {
        // Saving a NEW standalone note
        if (!editTitle) {
            alert("请输入笔记标题");
            return;
        }
        const newNote: Note = {
            id: crypto.randomUUID(),
            title: editTitle,
            content: editContent,
            tags: editTags,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        saveNote(newNote);
        
        // Reset UI states in order
        setIsCreating(false);
        setIsEditing(false);
        handleRefreshNotes();
        
        // Select the new note directly without confirmation
        setSelectedNoteId(newNote.id);
        const latestNotes = getNotes();
        const savedNote = latestNotes.find(n => n.id === newNote.id);
        if (savedNote) {
          setEditTitle(savedNote.title);
          setEditContent(savedNote.content);
          setEditTags(savedNote.tags);
        }
    } else {
        // Updating EXISTING
        if (!selectedNoteId) return;
        const item = items.find(i => i.id === selectedNoteId);
        if (!item) return;

        if (item.type === 'note') {
           const noteToSave: Note = {
              id: selectedNoteId,
              title: editTitle,
              content: editContent,
              tags: editTags,
              createdAt: notes.find(n => n.id === selectedNoteId)?.createdAt || new Date().toISOString(),
              updatedAt: new Date().toISOString()
           };
           saveNote(noteToSave);
        } else {
           // Saving a problem note
           const problem = item.obj as Problem;
           const updatedProblem: Problem = {
              ...problem,
              notes: editContent,
              updatedAt: new Date().toISOString()
           };
           saveProblem(updatedProblem);
        }
        setIsEditing(false);
        handleRefreshNotes();
    }
  };

  // --- Delete Logic ---
  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation(); // Double ensure no bubbling
    
    // Find item in the current calculated list
    const item = items.find(i => i.id === id);
    if (!item) return;

    if (item.type === 'note') {
       if (window.confirm(`确定删除笔记 "${item.title}" 吗？此操作无法撤销。`)) {
          // 1. Delete from storage
          deleteNote(id);
          
          // 2. Clear selection if needed
          if (selectedNoteId === id) {
              setSelectedNoteId(null);
              setIsEditing(false);
              setEditTitle('');
              setEditContent('');
          }

          // 3. Update local state immediately
          setNotes(prev => prev.filter(n => n.id !== id));
          
          // 4. Trigger global refresh
          onRefresh();
       }
    } else {
       if (window.confirm(`确定要清空题目 "${item.title}" 的笔记吗？（题目本身不会被删除）`)) {
          const problem = item.obj as Problem;
          saveProblem({
             ...problem,
             notes: '',
             updatedAt: new Date().toISOString()
          });
          
          if (selectedNoteId === id) {
              setSelectedNoteId(null);
              setIsEditing(false);
              setEditTitle('');
              setEditContent('');
          }
          
          // Force refresh as problem notes depend on prop updates
          handleRefreshNotes();
       }
    }
  };

  // --- Cancel Logic ---
  const handleCancelEdit = () => {
     if (isCreating) {
         setIsCreating(false);
         setIsEditing(false);
         setEditTitle('');
         setEditContent('');
         return;
     }

     if (selectedNoteId) {
        const item = items.find(i => i.id === selectedNoteId);
        if (item) {
           setEditTitle(item.title);
           setEditContent(item.content);
           setEditTags(item.tags);
        }
     }
     setIsEditing(false);
  };

  const handleNavigateToNote = (title: string) => {
    const target = findNoteByTitle(title);
    if (target) {
      handleSelect(target.id, 'note');
    } else {
      alert(`未找到标题为 "${title}" 的笔记`);
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      setEditContent(prev => prev ? prev + '\n\n' + text : text);
      if ((isCreating || !editTitle) && !editTitle) setEditTitle(file.name.replace('.md', ''));
    };
    reader.readAsText(file);
  };

  const toggleEditTag = (tag: string) => {
    setEditTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  };
  
  const addNewTag = () => {
     if (newTagInput && !editTags.includes(newTagInput)) {
        setEditTags([...editTags, newTagInput]);
        setNewTagInput('');
     }
  };

  const preProcessContent = (content: string) => {
    if (!content) return "";
    return content.replace(/\[\[(.*?)\]\]/g, (match, title) => {
       return `[${title}](?note=${encodeURIComponent(title)})`;
    });
  };

  // Determine what to display in the main area
  const selectedItem = items.find(i => i.id === selectedNoteId);

    return (
    <div className="h-[calc(100vh-4rem-2rem)] flex gap-6 max-w-7xl mx-auto" style={{ minHeight: 0 }}>
      {/* Sidebar List */}
      <div className="w-1/3 bg-slate-850 border border-slate-700 rounded-xl flex flex-col overflow-hidden">
         <div className="p-4 border-b border-slate-700 space-y-3">
            <div className="flex items-center gap-2">
               <button onClick={() => setActiveTab('all')} className={`flex-1 text-xs py-1.5 rounded-md ${activeTab === 'all' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}>全部</button>
               <button onClick={() => setActiveTab('standalone')} className={`flex-1 text-xs py-1.5 rounded-md ${activeTab === 'standalone' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}>独立笔记</button>
               <button onClick={() => setActiveTab('problems')} className={`flex-1 text-xs py-1.5 rounded-md ${activeTab === 'problems' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}>题目笔记</button>
            </div>
            <div className="flex gap-2">
               <input 
                 type="text" 
                 placeholder="搜索笔记..." 
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
                 className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white outline-none"
               />
               <button onClick={handleStartCreate} className="bg-emerald-600 hover:bg-emerald-700 text-white p-2 rounded-lg" title="新建笔记"><Plus className="w-4 h-4"/></button>
            </div>
            <select 
               value={filterTag}
               onChange={(e) => setFilterTag(e.target.value)}
               className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-300 outline-none"
            >
               {availableFilterTags.map(t => <option key={t} value={t}>{t === '全部' ? '所有标签' : t}</option>)}
            </select>
         </div>
         
         <div ref={sidebarScrollRef} className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-2">
            {isCreating && (
               <div className="p-3 rounded-lg border border-emerald-500 bg-emerald-900/10 mb-2 animate-pulse">
                  <div className="font-semibold text-sm text-emerald-400 mb-1">正在创建新笔记...</div>
                  <div className="text-xs text-slate-500 italic">请在右侧编辑并保存</div>
               </div>
            )}
            
            {items.map(item => (
               <div 
                 key={item.id}
                 onClick={() => handleSelect(item.id, item.type)}
                 className={`p-3 rounded-lg cursor-pointer transition-colors border relative group ${selectedNoteId === item.id ? 'bg-slate-800 border-indigo-500' : 'bg-slate-900/50 border-slate-800 hover:border-slate-600'}`}
               >
                  <div className="flex items-center justify-between mb-1 pr-6">
                     <span className={`font-semibold text-sm truncate ${selectedNoteId === item.id ? 'text-indigo-300' : 'text-slate-300'}`}>{item.title || '无标题'}</span>
                     <span className={`text-[10px] px-1.5 rounded ${item.type === 'note' ? 'bg-emerald-900/30 text-emerald-400' : 'bg-blue-900/30 text-blue-400'}`}>
                        {item.type === 'note' ? '笔记' : '题目'}
                     </span>
                  </div>
                  <div className="text-xs text-slate-500 line-clamp-1 mb-2">{item.content ? item.content.slice(0, 50) : '无内容'}</div>
                  <div className="flex gap-1 overflow-hidden">
                     {item.tags.slice(0, 3).map(t => <span key={t} className="text-[9px] bg-slate-950 text-slate-500 px-1 rounded">{t}</span>)}
                  </div>
                  
                  {/* Delete Button - Increased Hit Area & Z-Index */}
                  <div 
                     className="absolute top-0 bottom-0 right-0 w-10 flex items-start justify-end p-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity"
                     onClick={(e) => handleDelete(e, item.id)}
                  >
                     <button 
                        className="p-1.5 bg-slate-800 text-slate-400 hover:text-red-400 hover:bg-slate-700 rounded-md shadow-sm border border-slate-700"
                        title="删除"
                     >
                        <Trash2 className="w-3.5 h-3.5" />
                     </button>
                  </div>
               </div>
            ))}
            {items.length === 0 && !isCreating && <div className="text-center text-slate-500 mt-10 text-sm">暂无笔记</div>}
         </div>
      </div>

      {/* Content Area (Split View) */}
      <div className="flex-1 bg-slate-850 border border-slate-700 rounded-xl flex flex-col overflow-hidden">
         {(selectedItem || isCreating) ? (
            <>
               {/* Header */}
               <div className="p-4 border-b border-slate-700 flex flex-col gap-3 bg-slate-900/50">
                  <div className="flex justify-between items-start">
                     <div className="flex-1 mr-4">
                        {isEditing ? (
                           <input 
                             type="text" 
                             value={editTitle} 
                             onChange={(e) => setEditTitle(e.target.value)}
                             // Only allow editing title for standalone notes (or new notes)
                             disabled={!isCreating && selectedItem?.type === 'problem'}
                             className={`bg-transparent text-xl font-bold text-white outline-none w-full placeholder-slate-600 border-b border-dashed border-slate-700 pb-1 ${(!isCreating && selectedItem?.type === 'problem') ? 'opacity-50 cursor-not-allowed' : ''}`}
                             placeholder={isCreating ? "输入新笔记标题..." : "笔记标题"}
                             autoFocus={isCreating}
                           />
                        ) : (
                           <div className="flex items-center gap-3">
                              <h2 className="text-xl font-bold text-white">{selectedItem?.title}</h2>
                              {selectedItem?.type === 'problem' && (
                                 <button onClick={() => onNavigateToProblem(selectedItem.id)} className="text-indigo-400 hover:text-indigo-300 flex items-center gap-1 text-xs border border-indigo-500/30 bg-indigo-900/20 px-2 py-0.5 rounded" title="跳转到题库详情">
                                    <ExternalLink className="w-3 h-3"/> 跳转
                                 </button>
                              )}
                           </div>
                        )}
                     </div>
                     
                     <div className="flex items-center gap-2">
                        {isEditing ? (
                            <>
                                <button onClick={() => fileInputRef.current?.click()} className="p-2 bg-slate-800 text-slate-300 rounded hover:bg-slate-700" title="导入 MD"><Upload className="w-4 h-4"/></button>
                                <input ref={fileInputRef} type="file" accept=".md" className="hidden" onChange={handleFileUpload} />
                                
                                {/* Layout Toggle Button */}
                                <div className="flex items-center gap-1">
                                    <div className="relative group">
                                        <button 
                                            className="p-2 bg-slate-800 text-slate-300 rounded hover:bg-slate-700" 
                                            title="切换布局"
                                            onClick={() => {
                                                const modes: LayoutMode[] = ['editor-left', 'editor-right', 'editor-top', 'editor-bottom'];
                                                const currentIndex = modes.indexOf(layoutMode);
                                                setLayoutMode(modes[(currentIndex + 1) % modes.length]);
                                            }}
                                        >
                                            {layoutMode === 'editor-left' || layoutMode === 'editor-right' ? (
                                                <Columns className="w-4 h-4" />
                                            ) : (
                                                <Rows className="w-4 h-4" />
                                            )}
                                        </button>
                                        <div className="absolute right-0 top-full mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 px-2 py-1 text-xs text-slate-300">
                                            {layoutMode === 'editor-left' && '编辑器左 | 渲染右'}
                                            {layoutMode === 'editor-right' && '编辑器右 | 渲染左'}
                                            {layoutMode === 'editor-top' && '编辑器上 | 渲染下'}
                                            {layoutMode === 'editor-bottom' && '编辑器下 | 渲染上'}
                                        </div>
                                    </div>
                                    <button
                                        className="p-2 bg-slate-800 text-slate-300 rounded hover:bg-slate-700 text-xs"
                                        title="设为默认布局"
                                        onClick={() => {
                                            saveDefaultLayout(layoutMode);
                                            alert('已设置为默认布局');
                                        }}
                                    >
                                        默认
                                    </button>
                                </div>
                                
                                <button onClick={handleSave} className="px-3 py-1.5 bg-emerald-600 text-white rounded text-sm hover:bg-emerald-700 flex items-center gap-2"><Save className="w-4 h-4"/> 保存</button>
                                <button onClick={handleCancelEdit} className="px-3 py-1.5 bg-slate-700 text-slate-300 rounded text-sm hover:bg-slate-600">取消</button>
                            </>
                        ) : (
                            <>
                                <button onClick={() => setIsEditing(true)} className="px-3 py-1.5 bg-indigo-600 text-white rounded text-sm hover:bg-indigo-700 flex items-center gap-2"><Edit3 className="w-4 h-4"/> 编辑</button>
                                {selectedItem && (
                                   <button 
                                      onClick={(e) => handleDelete(e, selectedItem.id)} 
                                      className="p-1.5 bg-slate-800 text-red-400 rounded hover:bg-slate-700 transition-colors border border-slate-700"
                                      title="删除笔记"
                                   >
                                      <Trash2 className="w-4 h-4"/>
                                   </button>
                                )}
                            </>
                        )}
                     </div>
                  </div>

                  {/* Tags Section */}
                  <div className="flex items-center gap-2 flex-wrap">
                     <Tag className="w-3 h-3 text-slate-500"/>
                     {isEditing ? (
                        <>
                          {editTags.map(t => (
                             <button key={t} onClick={() => toggleEditTag(t)} className="text-xs bg-indigo-900 text-indigo-300 px-2 py-0.5 rounded border border-indigo-500 flex items-center hover:bg-indigo-800">
                                {t} <X className="w-3 h-3 ml-1"/>
                             </button>
                          ))}
                          <div className="h-4 w-px bg-slate-700 mx-1"></div>
                          {/* Add Custom Tag */}
                          <div className="flex items-center gap-1">
                              <input 
                                 type="text" 
                                 value={newTagInput}
                                 onChange={(e) => setNewTagInput(e.target.value)}
                                 onKeyDown={(e) => e.key === 'Enter' && addNewTag()}
                                 placeholder="新标签..."
                                 className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-xs text-white outline-none w-20 focus:w-32 transition-all"
                              />
                              <button onClick={addNewTag} className="text-indigo-400 hover:text-white"><Plus className="w-3 h-3"/></button>
                          </div>
                          {/* Select Existing Tags */}
                          {selectedItem?.type === 'note' ? (
                            // 对于独立笔记，只显示所有独立笔记中使用过的标签（排除已选中的）
                            <select 
                               className="bg-slate-800 text-xs text-slate-400 rounded px-1 py-0.5 border border-slate-700 outline-none max-w-[100px]" 
                               onChange={(e) => { if(e.target.value) toggleEditTag(e.target.value); e.target.value = ""; }} 
                            >
                               <option value="">+ 选择标签</option>
                               {standaloneNoteTags
                                 .filter(t => !editTags.includes(t))
                                 .map(t => (
                                   <option key={t} value={t}>{t}</option>
                                 ))}
                            </select>
                          ) : (
                            // 对于题目笔记，显示算法标签
                            <select 
                               className="bg-slate-800 text-xs text-slate-400 rounded px-1 py-0.5 border border-slate-700 outline-none max-w-[100px]" 
                               onChange={(e) => { if(e.target.value) toggleEditTag(e.target.value); e.target.value = ""; }} 
                            >
                               <option value="">+ 算法标签</option>
                               {suggestedTags.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                          )}
                        </>
                     ) : (
                        (selectedItem?.tags || []).length > 0 ? (
                           selectedItem!.tags.map(t => <span key={t} className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded border border-slate-700">{t}</span>)
                        ) : <span className="text-xs text-slate-600 italic">无标签</span>
                     )}
                  </div>
               </div>

               {/* Editor / Preview Split View */}
               <div className={`flex-1 flex overflow-hidden min-h-0 ${
                  layoutMode === 'editor-top' || layoutMode === 'editor-bottom' ? 'flex-col' : 'flex-row'
               }`}>
                  {isEditing ? (
                     <>
                        {/* Editor */}
                        <div className={`${
                           layoutMode === 'editor-top' || layoutMode === 'editor-bottom' ? 'flex-1 min-h-0 flex-shrink-0' : 'w-1/2 flex-shrink-0'
                        } ${
                           layoutMode === 'editor-right' ? 'order-2' : 
                           layoutMode === 'editor-bottom' ? 'order-2' : 'order-1'
                        } ${
                           layoutMode === 'editor-left' || layoutMode === 'editor-top' ? 'border-r border-b-0' : 
                           layoutMode === 'editor-right' ? 'border-l border-r-0' : 
                           'border-b border-t-0'
                        } ${
                           layoutMode === 'editor-top' || layoutMode === 'editor-bottom' ? 'border-slate-700' : 'border-slate-700'
                        } flex flex-col min-h-0 overflow-hidden`}>
                           <div className="bg-slate-800 px-3 py-1 text-[10px] text-slate-500 font-mono tracking-wider flex-shrink-0">MARKDOWN SOURCE</div>
                           <textarea 
                              value={editContent} 
                              onChange={(e) => setEditContent(e.target.value)}
                              className="flex-1 bg-slate-900 p-4 pb-32 text-sm font-mono text-slate-300 outline-none resize-none focus:bg-slate-900/50 min-h-0 overflow-y-auto custom-scrollbar"
                              placeholder="输入内容... 使用 [[标题]] 引用其他笔记，使用 $公式$ 渲染 LaTeX"
                              style={{ paddingBottom: '8rem' }}
                           />
                        </div>
                        {/* Preview */}
                        <div className={`${
                           layoutMode === 'editor-top' || layoutMode === 'editor-bottom' ? 'flex-1 min-h-0 flex-shrink-0' : 'w-1/2 flex-shrink-0'
                        } ${
                           layoutMode === 'editor-right' ? 'order-1' : 
                           layoutMode === 'editor-bottom' ? 'order-1' : 'order-2'
                        } flex flex-col bg-slate-950/30 min-h-0 overflow-hidden`}>
                           <div className="bg-slate-800 px-3 py-1 text-[10px] text-slate-500 font-mono tracking-wider flex-shrink-0">LIVE PREVIEW</div>
                           <div className="flex-1 p-6 overflow-y-auto markdown-content custom-scrollbar min-h-0">
                              <ReactMarkdown 
                                remarkPlugins={[remarkGfm, remarkMath, remarkBreaks]} 
                                rehypePlugins={[rehypeKatex]}
                              >
                                 {preProcessContent(editContent)}
                              </ReactMarkdown>
                           </div>
                        </div>
                     </>
                  ) : (
                     <div className="flex-1 p-8 overflow-y-auto markdown-content custom-scrollbar bg-slate-900 mx-auto w-full">
                        <ReactMarkdown 
                           remarkPlugins={[remarkGfm, remarkMath, remarkBreaks]} 
                           rehypePlugins={[rehypeKatex]}
                           components={{
                              a: ({node, href, children, ...props}) => {
                                 if (href?.startsWith('?note=')) {
                                    const title = decodeURIComponent(href.split('=')[1]);
                                    return (
                                       <span 
                                          onClick={() => handleNavigateToNote(title)} 
                                          className="cursor-pointer text-indigo-400 hover:text-indigo-300 underline font-semibold transition-colors bg-indigo-900/20 px-1 rounded"
                                          title={`跳转到: ${title}`}
                                       >
                                          {children}
                                       </span>
                                    );
                                 }
                                 return <a href={href} {...props} target="_blank" rel="noopener noreferrer">{children}</a>
                              }
                           }}
                        >
                           {preProcessContent(selectedItem?.content || '*暂无内容*')}
                        </ReactMarkdown>
                     </div>
                  )}
               </div>
            </>
         ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-600">
               <FileText className="w-16 h-16 mb-4 opacity-20"/>
               <p>选择一个笔记或创建新笔记</p>
            </div>
         )}
      </div>
    </div>
  );
};

export default NotesManager;