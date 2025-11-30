
export type MasteryLevel = string;

// Default constants removed/deprecated in favor of custom tags as requested
// Re-added properties to satisfy build requirements in constants.ts and Analytics.tsx
export const DefaultMastery = {
  New: "New",
  NeedsReview: "NeedsReview",
  Mastered: "Mastered",
  Struggling: "Struggling"
};

export enum Platform {
  Codeforces = "Codeforces",
  LeetCode = "LeetCode",
  Luogu = "洛谷",
  AtCoder = "AtCoder",
  HackerRank = "HackerRank",
  Other = "其他"
}

export interface Problem {
  id: string;
  link: string;
  title: string;
  platform: Platform | string;
  tags: string[];
  mastery: string[];
  difficulty: number | string;
  notes: string; // Markdown content
  code?: string; // Solution code
  reviewCount: number;
  createdAt: string; // ISO Date string
  updatedAt: string;
}

export interface Note {
  id: string;
  title: string;
  content: string; // Markdown
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface FilterState {
  search: string;
  tags: string[];
  mastery: string[];
  platform: string | null;
}
