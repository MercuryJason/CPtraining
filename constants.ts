
import { DefaultMastery, Platform } from './types';

export const DEFAULT_TAGS = [
  "动态规划", "贪心", "图论", "数学", "字符串", "数据结构", 
  "二分查找", "双指针", "DFS/BFS", "位运算", "模拟", "树"
];

// Mapping for CF tags to Chinese
export const TAG_TRANSLATIONS: Record<string, string> = {
  "dp": "动态规划",
  "dynamic programming": "动态规划",
  "greedy": "贪心",
  "graphs": "图论",
  "math": "数学",
  "number theory": "数论",
  "strings": "字符串",
  "data structures": "数据结构",
  "binary search": "二分查找",
  "two pointers": "双指针",
  "dfs and similar": "DFS/BFS",
  "bitmasks": "位运算",
  "constructive algorithms": "构造",
  "implementation": "模拟",
  "brute force": "暴力",
  "sortings": "排序",
  "trees": "树",
  "dsu": "并查集",
  "geometry": "几何",
  "probabilities": "概率",
  "combinatorics": "组合数学",
  "shortest paths": "最短路",
  "hashing": "哈希"
};

export const MASTERY_COLORS: Record<string, string> = {
  [DefaultMastery.New]: "bg-blue-500",
  [DefaultMastery.NeedsReview]: "bg-yellow-500",
  [DefaultMastery.Mastered]: "bg-green-500",
  [DefaultMastery.Struggling]: "bg-red-500",
};

export const LUOGU_DIFFICULTIES = [
  "入门", "普及-", "普及/提高-", "普及+/提高", "提高+/省选-", "省选/NOI-", "NOI/NOI+"
];

// Fallback color for custom tags
export const DEFAULT_MASTERY_COLOR = "bg-slate-600";

export const PLATFORM_OPTIONS = Object.values(Platform);

export const APP_STORAGE_KEY = "algotracker_data_v1";
