// src/services/problemFetchService.ts

export interface FetchedProblem {
  platform: string;
  title: string;
  statement: string;
}

export const fetchProblemStatement = async (url: string): Promise<FetchedProblem> => {
  const resp = await fetch(`/api/problem?url=${encodeURIComponent(url)}`);
  if (!resp.ok) {
    const data = await resp.json().catch(() => ({}));
    throw new Error(data.error || '获取题面失败');
  }
  return resp.json();
};