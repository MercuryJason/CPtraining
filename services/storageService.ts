import { Problem, Note } from '../types';
import { APP_STORAGE_KEY } from '../constants';

const NOTES_STORAGE_KEY = "algotracker_notes_v1";

// --- Problems ---

export const getProblems = (): Problem[] => {
  const data = localStorage.getItem(APP_STORAGE_KEY);
  if (!data) return [];
  try {
    const parsed = JSON.parse(data);
    // Migration: Ensure mastery is an array
    return parsed.map((p: any) => ({
      ...p,
      mastery: Array.isArray(p.mastery) ? p.mastery : (p.mastery ? [p.mastery] : [])
    }));
  } catch (e) {
    console.error("Failed to parse problems", e);
    return [];
  }
};

export const saveProblem = (problem: Problem): void => {
  const problems = getProblems();
  const existingIndex = problems.findIndex(p => p.id === problem.id);
  
  if (existingIndex >= 0) {
    problems[existingIndex] = problem;
  } else {
    problems.push(problem);
  }
  
  localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(problems));
};

export const deleteProblem = (id: string): void => {
  const problems = getProblems();
  const newProblems = problems.filter(p => p.id !== id);
  localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(newProblems));
};

// --- Notes ---

export const getNotes = (): Note[] => {
  const data = localStorage.getItem(NOTES_STORAGE_KEY);
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch (e) {
    console.error("Failed to parse notes", e);
    return [];
  }
};

export const saveNote = (note: Note): void => {
  const notes = getNotes();
  const existingIndex = notes.findIndex(n => n.id === note.id);
  
  if (existingIndex >= 0) {
    notes[existingIndex] = note;
  } else {
    notes.push(note);
  }
  localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
};

export const deleteNote = (id: string): void => {
  const notes = getNotes();
  const newNotes = notes.filter(n => n.id !== id);
  localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(newNotes));
};

export const findNoteByTitle = (title: string): Note | undefined => {
  const notes = getNotes();
  return notes.find(n => n.title.toLowerCase() === title.toLowerCase());
};

// --- Helpers ---

// Returns tags ONLY used in Problems (for independent tag pools)
export const getProblemTags = (): string[] => {
  const problems = getProblems();
  const tags = new Set<string>();
  problems.forEach(p => p.tags.forEach(t => tags.add(t)));
  return Array.from(tags).sort();
};

// Returns ALL tags (Problems + Notes)
export const getAllUniqueTags = (): string[] => {
  const problems = getProblems();
  const notes = getNotes();
  const tags = new Set<string>();
  
  problems.forEach(p => p.tags.forEach(t => tags.add(t)));
  notes.forEach(n => n.tags.forEach(t => tags.add(t)));
  
  return Array.from(tags).sort();
};

export const getAllUniqueMasteries = (): string[] => {
  const problems = getProblems();
  const masteries = new Set<string>();
  problems.forEach(p => p.mastery.forEach(m => masteries.add(m)));
  return Array.from(masteries).sort();
};

export const importData = (jsonData: string): boolean => {
  try {
    const data = JSON.parse(jsonData);
    if (Array.isArray(data)) {
      localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(data));
      return true;
    }
    return false;
  } catch (e) {
    return false;
  }
};

// --- Layout Preferences ---

const LAYOUT_STORAGE_KEY = "algotracker_layout_preference_v1";

export type LayoutMode = 'editor-left' | 'editor-right';

export const getDefaultLayout = (): LayoutMode => {
  const saved = localStorage.getItem(LAYOUT_STORAGE_KEY);
  if (saved) {
    try {
      const mode = saved as LayoutMode;
      if (['editor-left', 'editor-right'].includes(mode)) {
        return mode;
      }
    } catch (e) {
      console.error("Failed to parse layout preference", e);
    }
  }
  return 'editor-left'; // 默认值
};

export const saveDefaultLayout = (layout: LayoutMode): void => {
  localStorage.setItem(LAYOUT_STORAGE_KEY, layout);
};

// --- Mastery Status Configuration ---

const MASTERY_CONFIG_STORAGE_KEY = "algotracker_mastery_config_v1";

export interface MasteryConfig {
  mastered: string[];  // 已掌握的标签列表
  needsReview: string[];  // 需复习的标签列表
}

export const getMasteryConfig = (): MasteryConfig => {
  const saved = localStorage.getItem(MASTERY_CONFIG_STORAGE_KEY);
  if (saved) {
    try {
      const config = JSON.parse(saved);
      return {
        mastered: Array.isArray(config.mastered) ? config.mastered : [],
        needsReview: Array.isArray(config.needsReview) ? config.needsReview : []
      };
    } catch (e) {
      console.error("Failed to parse mastery config", e);
    }
  }
  // 默认配置：使用 DefaultMastery 的值
  return {
    mastered: ['Mastered'],
    needsReview: ['NeedsReview']
  };
};

export const saveMasteryConfig = (config: MasteryConfig): void => {
  localStorage.setItem(MASTERY_CONFIG_STORAGE_KEY, JSON.stringify(config));
};