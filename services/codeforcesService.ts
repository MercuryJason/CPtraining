import { TAG_TRANSLATIONS } from '../constants';

interface CFProblem {
  contestId: number;
  index: string;
  name: string;
  rating?: number;
  tags: string[];
}

export const parseCFUrl = (url: string): { contestId: string, index: string } | null => {
  try {
    // Matches /contest/1234/problem/A or /problemset/problem/1234/A
    const contestRegex = /(?:contest|problemset\/problem)\/(\d+)\/(?:problem\/)?([A-Z0-9]+)/;
    const match = url.match(contestRegex);
    if (match && match.length >= 3) {
      return { contestId: match[1], index: match[2] };
    }
    return null;
  } catch (e) {
    return null;
  }
};

export const parseLuoguUrl = (url: string): string | null => {
  try {
    // Matches luogu.com.cn/problem/P1001 or similar
    // Extracts the problem ID (e.g., P1001, CF123A)
    const luoguRegex = /problem\/([A-Za-z0-9]+)/;
    const match = url.match(luoguRegex);
    if (match && match.length >= 2) {
      return match[1];
    }
    return null;
  } catch (e) {
    return null;
  }
};

export const fetchProblemInfo = async (url: string): Promise<{ title: string; rating: number | string; tags: string[] } | null> => {
  
  // 1. Codeforces Logic
  if (url.includes('codeforces.com')) {
    const parsed = parseCFUrl(url);
    if (!parsed) return null;

    try {
      const response = await fetch(`https://codeforces.com/api/problemset.problems?tags=`);
      if (!response.ok) throw new Error("CF API Error");
      
      const data = await response.json();
      if (data.status !== "OK") throw new Error("CF API Error");

      const problems: CFProblem[] = data.result.problems;
      const found = problems.find(p => 
        p.contestId.toString() === parsed.contestId && p.index === parsed.index
      );

      if (found) {
        // Translate tags
        const translatedTags = found.tags.map(tag => TAG_TRANSLATIONS[tag.toLowerCase()] || tag);

        return {
          title: found.name,
          rating: found.rating || 0,
          tags: translatedTags
        };
      }
    } catch (e) {
      console.warn("Failed to fetch CF data", e);
      return null;
    }
  } 
  
  // 2. Luogu Logic (Client-side Fallback)
  // Luogu APIs are protected by CORS and Cloudflare. We cannot easily fetch them from the browser.
  // We use regex to extract ID and pre-fill details.
  else if (url.includes('luogu.com.cn')) {
    const problemId = parseLuoguUrl(url);
    if (problemId) {
      return {
        title: `[洛谷] ${problemId}`,
        rating: "未知", // Cannot fetch difficulty due to CORS
        tags: []
      };
    }
  }

  return null;
};