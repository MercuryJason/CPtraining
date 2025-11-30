import React, { useState, useEffect } from 'react';
import { Problem } from './types';
import { getProblems, deleteProblem } from './services/storageService';
import ProblemList from './components/ProblemList';
import EntryForm from './components/EntryForm';
import Analytics from './components/Analytics';
import NotesManager from './components/NotesManager';
import { LayoutDashboard, PlusCircle, List, Code2, BookOpen, Settings } from 'lucide-react';
import SettingsComponent from './components/Settings';

enum View {
  Entry = 'Entry',
  List = 'List',
  Stats = 'Stats',
  Notes = 'Notes',
  Settings = 'Settings'
}

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<View>(View.List);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [editingProblem, setEditingProblem] = useState<Problem | null>(null);
  const [initialOpenProblemId, setInitialOpenProblemId] = useState<string | null>(null);

  const refreshData = () => {
    // Sort by createdAt desc by default
    setProblems(getProblems().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
  };

  useEffect(() => {
    refreshData();
  }, []);

  const handleEdit = (p: Problem) => {
    setEditingProblem(p);
    setCurrentView(View.Entry);
  };

  const handleDelete = (id: string) => {
    if (confirm("确定要删除这条记录吗？")) {
      deleteProblem(id);
      refreshData();
    }
  };

  const handleSaved = () => {
    refreshData();
    setEditingProblem(null);
    setCurrentView(View.List);
  };

  const handleNavigateToProblem = (problemId: string) => {
    setInitialOpenProblemId(problemId);
    setCurrentView(View.List);
  };

  const handleProblemOpened = () => {
    setInitialOpenProblemId(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-100 selection:bg-indigo-500 selection:text-white pb-20 md:pb-0">
      
      {/* Top Navigation Bar */}
      <nav className="sticky top-0 z-30 bg-slate-900/80 backdrop-blur-lg border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2" onClick={() => setCurrentView(View.List)}>
              <Code2 className="w-8 h-8 text-indigo-500 cursor-pointer" />
              <div className="flex flex-col">
                <span className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent cursor-pointer leading-tight">
                  CP-training
                </span>
                <span className="text-[10px] text-slate-500 font-medium tracking-wider">by SanHuo</span>
              </div>
            </div>
            <div className="hidden md:flex items-center space-x-1">
              <button 
                onClick={() => setCurrentView(View.List)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${currentView === View.List ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
              >
                题库列表
              </button>
              <button 
                onClick={() => { setEditingProblem(null); setCurrentView(View.Entry); }}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${currentView === View.Entry ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
              >
                录入题目
              </button>
              <button 
                onClick={() => setCurrentView(View.Notes)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${currentView === View.Notes ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
              >
                笔记本
              </button>
              <button 
                onClick={() => setCurrentView(View.Stats)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${currentView === View.Stats ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
              >
                数据统计
              </button>
              <button 
                onClick={() => setCurrentView(View.Settings)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${currentView === View.Settings ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
              >
                设置
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Bottom Nav */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-800 flex justify-around p-3 z-50">
         <button onClick={() => setCurrentView(View.List)} className={`${currentView === View.List ? 'text-indigo-400' : 'text-slate-500'}`}>
            <List className="w-6 h-6 mx-auto" />
            <span className="text-[10px]">列表</span>
         </button>
         <button onClick={() => { setEditingProblem(null); setCurrentView(View.Entry); }} className={`${currentView === View.Entry ? 'text-indigo-400' : 'text-slate-500'}`}>
            <PlusCircle className="w-6 h-6 mx-auto" />
            <span className="text-[10px]">录入</span>
         </button>
         <button onClick={() => setCurrentView(View.Notes)} className={`${currentView === View.Notes ? 'text-indigo-400' : 'text-slate-500'}`}>
            <BookOpen className="w-6 h-6 mx-auto" />
            <span className="text-[10px]">笔记</span>
         </button>
         <button onClick={() => setCurrentView(View.Stats)} className={`${currentView === View.Stats ? 'text-indigo-400' : 'text-slate-500'}`}>
            <LayoutDashboard className="w-6 h-6 mx-auto" />
            <span className="text-[10px]">统计</span>
         </button>
         <button onClick={() => setCurrentView(View.Settings)} className={`${currentView === View.Settings ? 'text-indigo-400' : 'text-slate-500'}`}>
            <Settings className="w-6 h-6 mx-auto" />
            <span className="text-[10px]">设置</span>
         </button>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentView === View.Entry && (
          <EntryForm onSaved={handleSaved} editProblem={editingProblem} />
        )}

        {currentView === View.List && (
          <ProblemList 
            problems={problems} 
            onEdit={handleEdit} 
            onDelete={handleDelete}
            onRefresh={refreshData}
            openProblemId={initialOpenProblemId}
            onOpenComplete={handleProblemOpened}
          />
        )}

        {currentView === View.Stats && (
          <Analytics problems={problems} />
        )}

        {currentView === View.Notes && (
           <NotesManager 
              problems={problems} 
              onRefresh={refreshData} 
              onNavigateToProblem={handleNavigateToProblem}
           />
        )}

        {currentView === View.Settings && (
          <SettingsComponent />
        )}
      </main>
    </div>
  );
};

export default App;
