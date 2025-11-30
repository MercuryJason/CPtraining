// server/index.js —— 通用题面 & 题目信息服务（支持 CF + Luogu + AtCoder + LeetCode）

import express from 'express';
import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

// Puppeteer 支持（可选）
let puppeteerAvailable = false;
async function loadPuppeteer() {
  if (puppeteerAvailable) return true;
  try {
    const puppeteerModule = await import('puppeteer').catch(() => null);
    if (puppeteerModule && puppeteerModule.default) {
      global.puppeteer = puppeteerModule.default;
      puppeteerAvailable = true;
      console.log('[Puppeteer] Loaded successfully - browser mode available');
      return true;
    }
  } catch (e) {
    // Puppeteer not installed
  }
  return false;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
app.use(express.json()); // 支持 JSON body

// 配置文件路径
const CONFIG_FILE = join(__dirname, 'config.json');

// 配置管理
function loadConfig() {
  try {
    if (existsSync(CONFIG_FILE)) {
      const content = readFileSync(CONFIG_FILE, 'utf-8');
      return JSON.parse(content);
    }
  } catch (e) {
    console.warn('Failed to load config:', e);
  }
  return {};
}

function saveConfig(config) {
  try {
    writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error('Failed to save config:', e);
    return false;
  }
}

function getCookie(platform) {
  const config = loadConfig();
  return config[`${platform}_cookie`] || process.env[`${platform.toUpperCase()}_COOKIE`] || null;
}

// 请求频率限制（避免被限流）
const requestTimestamps = new Map();
const RATE_LIMIT_DELAY = 2000; // 2秒间隔

async function rateLimitedFetch(url, options) {
  const now = Date.now();
  const lastRequest = requestTimestamps.get(url) || 0;
  const timeSinceLastRequest = now - lastRequest;
  
  if (timeSinceLastRequest < RATE_LIMIT_DELAY) {
    const waitTime = RATE_LIMIT_DELAY - timeSinceLastRequest;
    await new Promise((resolve) => setTimeout(resolve, waitTime));
  }
  
  requestTimestamps.set(url, Date.now());
  return fetch(url, options);
}

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

// --------- 站点识别 ---------

function detectSite(urlString) {
  try {
    const url = new URL(urlString);
    const host = url.host; // e.g. "codeforces.com", "www.luogu.com.cn"

    if (host.includes('codeforces.com')) return 'codeforces';
    if (host.includes('luogu.com.cn')) return 'luogu';
    if (host.includes('atcoder.jp')) return 'atcoder';
    if (host.includes('leetcode.com') || host.includes('leetcode.cn')) return 'leetcode';

    return 'unknown';
  } catch {
    return 'invalid';
  }
}

// --- URL 解析工具 ---

// CF: /contest/1234/problem/A 或 /problemset/problem/1234/A
function parseCFUrl(urlString) {
  try {
    const contestRegex =
      /(?:contest|problemset\/problem)\/(\d+)\/(?:problem\/)?([A-Z0-9]+)/;
    const match = urlString.match(contestRegex);
    if (match && match.length >= 3) {
      return { contestId: match[1], index: match[2] };
    }
    return null;
  } catch {
    return null;
  }
}

// Luogu: luogu.com.cn/problem/P1001
function parseLuoguUrl(urlString) {
  try {
    const luoguRegex = /problem\/([A-Za-z0-9]+)/;
    const match = urlString.match(luoguRegex);
    if (match && match.length >= 2) {
      return match[1]; // e.g. "P1001"
    }
    return null;
  } catch {
    return null;
  }
}

// --------- 各站题面抓取 ---------

// Codeforces 题面 - 使用 Puppeteer 的真实浏览器模式
async function fetchCodeforcesWithPuppeteer(url) {
  if (!global.puppeteer) {
    throw new Error('Puppeteer not loaded');
  }

  const browser = await global.puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled'],
  });

  try {
    const page = await browser.newPage();
    
    // 设置 Cookie（如果有）
    const cookie = getCookie('codeforces');
    if (cookie) {
      // 解析 Cookie 字符串为对象数组
      const cookies = cookie.split(';').map(c => {
        const [name, ...valueParts] = c.trim().split('=');
        const value = valueParts.join('='); // 处理值中可能包含 = 的情况
        return {
          name: name.trim(),
          value: value ? value.trim() : '',
          domain: 'codeforces.com',
          path: '/',
        };
      }).filter(c => c.name && c.value);
      
      if (cookies.length > 0) {
        await page.setCookie(...cookies);
      }
    }

    // 设置 User-Agent
    await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
    
    // 访问页面
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
    
    // 等待题面加载
    await page.waitForSelector('.problem-statement, .problemindexholder', { timeout: 10000 }).catch(() => {});
    
    // 获取 HTML
    const html = await page.content();
    const $ = cheerio.load(html);

    let $statement = $('.problem-statement');
    if ($statement.length === 0) {
      $statement = $('.problemindexholder');
    }
    if ($statement.length === 0) {
      $statement = $('.ttypography');
    }

    if ($statement.length === 0) {
      throw new Error('Cannot find problem statement on page');
    }

    const title = $statement.find('.title').first().text().trim() || 
                 $statement.find('h2').first().text().trim() ||
                 $('title').first().text().trim().replace(/ - Codeforces$/, '') ||
                 'Unknown Title';
    
    let statementText = $statement.text().replace(/\s+/g, ' ').trim();
    
    if (statementText.length < 50) {
      throw new Error('Problem statement too short');
    }

    return {
      platform: 'codeforces',
      title,
      statement: statementText,
    };
  } finally {
    await browser.close();
  }
}

// Codeforces 题面
async function fetchCodeforcesProblemStatement(url, retries = 3) {
  const parsed = parseCFUrl(url);
  if (!parsed) {
    throw new Error('Cannot parse Codeforces URL');
  }

  // 如果 Puppeteer 可用，优先使用（更可靠）
  if (puppeteerAvailable || await loadPuppeteer()) {
    try {
      console.log('[Codeforces] Trying Puppeteer browser mode...');
      return await fetchCodeforcesWithPuppeteer(url);
    } catch (e) {
      console.warn('[Codeforces] Puppeteer failed, falling back to fetch mode:', e.message);
      // 继续使用 fetch 方式
    }
  }

  // 尝试多个 URL 格式
  const urlVariants = [
    url, // 原始 URL
    `https://codeforces.com/contest/${parsed.contestId}/problem/${parsed.index}`,
    `https://codeforces.com/problemset/problem/${parsed.contestId}/${parsed.index}`,
  ];

  // 更完整的请求头，模拟真实浏览器
  // 注意：不设置 Accept-Encoding，让 node-fetch 自动处理
  const headers = {
    'User-Agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept':
      'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
    'Accept-Language': 'en-US,en;q=0.9',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'same-origin',
    'Sec-Fetch-User': '?1',
    'Sec-Ch-Ua': '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
    'Sec-Ch-Ua-Mobile': '?0',
    'Sec-Ch-Ua-Platform': '"macOS"',
    'Cache-Control': 'max-age=0',
    'Referer': 'https://codeforces.com/',
  };

  // 获取 Cookie（优先使用配置文件，其次使用环境变量）
  const cookie = getCookie('codeforces');
  if (cookie) {
    // 清理 Cookie 字符串，确保格式正确
    const cleanCookie = cookie.trim().replace(/\s+/g, ' ');
    headers['Cookie'] = cleanCookie;
    console.log('[Codeforces] Using cookie from config (length:', cleanCookie.length, ')');
    // 调试：显示 Cookie 的前几个字符（不显示完整值）
    if (cleanCookie.length > 0) {
      const cookiePreview = cleanCookie.substring(0, 50) + (cleanCookie.length > 50 ? '...' : '');
      console.log('[Codeforces] Cookie preview:', cookiePreview);
    }
  } else {
    console.log('[Codeforces] No cookie configured');
  }

  let lastError = null;

  // 尝试每个 URL 变体
  for (const tryUrl of urlVariants) {
    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        // 添加延迟以避免被限流
        if (attempt > 0) {
          await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
        }

        // 第一次尝试时，先访问主页建立会话（模拟真实浏览器行为）
        if (attempt === 0 && !cookie) {
          try {
            await rateLimitedFetch('https://codeforces.com/', {
              headers: {
                ...headers,
                'Sec-Fetch-Site': 'none',
              },
            });
            // 短暂延迟，模拟用户浏览
            await new Promise((resolve) => setTimeout(resolve, 500));
          } catch (e) {
            // 忽略主页访问错误，继续尝试题目页面
          }
        }

        const resp = await rateLimitedFetch(tryUrl, {
          headers,
          redirect: 'follow',
        });

        console.log(`[Codeforces] Fetch attempt ${attempt + 1} for ${tryUrl}: status ${resp.status}`);

        // 检查是否被拦截
        if (resp.status === 403 || resp.status === 429) {
          // 如果是 403 且设置了 Cookie，可能是 Cookie 过期或格式不对
          if (resp.status === 403 && cookie) {
            console.warn('[Codeforces] 403 with cookie - cookie may be expired or invalid');
            // 尝试解析响应，看是否有更多信息
            try {
              const text = await resp.text();
              if (text.includes('cf-browser-verification') || text.includes('Just a moment')) {
                lastError = new Error(
                  'Codeforces Cloudflare 验证拦截。即使设置了 Cookie 也可能被检测为自动化请求。' +
                  '建议：1) 检查 Cookie 是否过期，2) 尝试更新 Cookie，3) 或使用真实浏览器模式（需要安装 puppeteer）'
                );
              } else {
                lastError = new Error(
                  `Codeforces blocked request (403 with cookie). Cookie 可能已过期或无效。` +
                  `请尝试：1) 重新获取 Cookie，2) 确保 Cookie 格式正确（JSESSIONID=xxx; 39ce7_xxx=yyy）`
                );
              }
            } catch (e) {
              lastError = new Error(`Codeforces blocked request (status ${resp.status} with cookie)`);
            }
          } else if (resp.status === 403 && !cookie) {
            lastError = new Error(
              'Codeforces blocked request (403). ' +
              '请在软件设置中配置 Codeforces Cookie。' +
              '获取方法：1) 在浏览器中登录 codeforces.com, 2) 按 F12 打开开发者工具, ' +
              '3) 进入 Application > Cookies > https://codeforces.com, ' +
              '4) 复制 JSESSIONID 和 39ce7 开头的 cookie 值'
            );
          } else {
            lastError = new Error(`Codeforces blocked request (status ${resp.status})`);
          }
          continue;
        }

        if (!resp.ok) {
          lastError = new Error(`Codeforces fetch failed with status ${resp.status}`);
          continue;
        }

        const html = await resp.text();

        // 检查是否返回了 Cloudflare 挑战页面
        if (html.includes('cf-browser-verification') || 
            html.includes('Checking your browser') ||
            html.includes('Just a moment') ||
            html.includes('DDoS protection by Cloudflare')) {
          lastError = new Error('Codeforces Cloudflare protection detected');
          continue;
        }

        const $ = cheerio.load(html);

        // 尝试多个选择器
        let $statement = $('.problem-statement');
        if ($statement.length === 0) {
          $statement = $('.problemindexholder');
        }
        if ($statement.length === 0) {
          $statement = $('.ttypography');
        }

        if ($statement.length === 0) {
          // 检查是否是错误页面
          const titleText = $('title').text();
          if (titleText.includes('403') || titleText.includes('Forbidden')) {
            lastError = new Error('Codeforces access forbidden');
            continue;
          }
          lastError = new Error('Cannot find problem statement on Codeforces page');
          continue;
        }

        const title = $statement.find('.title').first().text().trim() || 
                     $statement.find('h2').first().text().trim() ||
                     $('title').first().text().trim().replace(/ - Codeforces$/, '') ||
                     'Unknown Title';
        
        let statementText = $statement.text().replace(/\s+/g, ' ').trim();
        
        // 如果题面太短，可能是解析失败
        if (statementText.length < 50) {
          lastError = new Error('Problem statement too short, likely parsing failed');
          continue;
        }

        return {
          platform: 'codeforces',
          title,
          statement: statementText,
        };
      } catch (e) {
        lastError = e;
        // 继续尝试下一个 URL 或重试
      }
    }
  }

  // 所有尝试都失败了，尝试使用 Codeforces API 获取基本信息作为备选
  try {
    console.warn('Direct fetch failed, trying Codeforces API as fallback...');
    const apiUrl = `https://codeforces.com/api/problemset.problems?tags=`;
    const apiResp = await fetch(apiUrl);
    
    if (apiResp.ok) {
      const apiData = await apiResp.json();
      if (apiData.status === 'OK') {
        const problems = apiData.result.problems || [];
        const found = problems.find(
          (p) =>
            String(p.contestId) === parsed.contestId && p.index === parsed.index
        );
        
        if (found) {
          // 返回基本信息，提示用户题面需要手动输入或使用 Cookie
          return {
            platform: 'codeforces',
            title: found.name || 'Unknown Title',
            statement: `[题面获取失败 - Codeforces 反爬虫拦截]\n\n` +
                      `题目名称: ${found.name}\n` +
                      `难度: ${found.rating || '未知'}\n` +
                      `标签: ${(found.tags || []).join(', ')}\n\n` +
                      `由于 Codeforces 的反爬虫机制，无法自动获取完整题面。\n` +
                      `解决方案：\n` +
                      `1. 设置 CODEFORCES_COOKIE 环境变量（推荐）\n` +
                      `   - 在浏览器中登录 codeforces.com\n` +
                      `   - 打开开发者工具 > Application > Cookies\n` +
                      `   - 复制 JSESSIONID 和 39ce7 开头的 cookie 值\n` +
                      `   - 设置: export CODEFORCES_COOKIE="JSESSIONID=xxx; 39ce7_xxx=yyy"\n` +
                      `2. 手动复制题面内容到笔记中`,
          };
        }
      }
    }
  } catch (apiError) {
    console.warn('Codeforces API fallback also failed:', apiError);
  }

  // 所有尝试都失败了，抛出最后一个错误
  throw new Error(`Codeforces fetch failed (blocked or statement not found after fallbacks): ${lastError?.message || 'Unknown error'}`);
}

// Luogu 题面：支持 Cookie，深度遍历 JSON/_feInjection 找含 description 的节点
async function fetchLuoguProblemStatement(url) {
  const pid = parseLuoguUrl(url);
  if (!pid) {
    throw new Error('Cannot parse Luogu problem id from url');
  }

  const realUrl = `https://www.luogu.com.cn/problem/${pid}`;

  // 模仿你 Python 脚本的 HEADERS
  const headers = {
    'User-Agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
    'Accept': 'application/json, text/html, */*;q=0.8',
    'Accept-Language': 'zh-CN,zh;q=0.9',
    'Referer': 'https://www.luogu.com.cn/problem/list',
    'Origin': 'https://www.luogu.com.cn',
    'x-lentille-request': 'content-only',
    'Connection': 'keep-alive',
  };

  // 获取 Cookie（优先使用配置文件，其次使用环境变量）
  const cookie = getCookie('luogu');
  if (cookie) {
    headers['Cookie'] = cookie;
  }

  const resp = await fetch(realUrl, { headers });

  if (!resp.ok) {
    throw new Error(`Luogu fetch failed with status ${resp.status}`);
  }

  const text = await resp.text();

  let title = `[洛谷] ${pid}`;
  let statementText = '';

  const looksLikeRateLimited = (s) => {
    if (!s) return false;
    const t = String(s);
    return (
      t.includes('访问过于频繁') ||
      t.includes('Too Many Requests') ||
      t.includes('滑块验证') ||
      t.includes('风控') ||
      t.includes('/captcha') ||
      t.includes('安全验证')
    );
  };

  // 🌟 深度遍历一个对象，找到“像题目的节点”：有 description，且有 input/output/样例 之类字段
  const findProblemNodeDeep = (obj) => {
    if (!obj || typeof obj !== 'object') return null;
    const stack = [obj];
    while (stack.length) {
      const cur = stack.pop();
      if (!cur || typeof cur !== 'object') continue;

      const hasDesc =
        typeof cur.description === 'string' && cur.description.trim().length > 0;
      const hasAnyExtra =
        cur.inputFormat ||
        cur.outputFormat ||
        cur.sampleInput ||
        cur.sampleOutput ||
        cur.examples ||
        cur.hint;

      if (hasDesc && hasAnyExtra) {
        return cur;
      }

      for (const key of Object.keys(cur)) {
        const v = cur[key];
        if (v && typeof v === 'object') {
          stack.push(v);
        }
      }
    }
    return null;
  };

  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }

  let problem = null;
  if (data) {
    problem = findProblemNodeDeep(data);
  }

  // 2️⃣ JSON 里没找到，就从 HTML 里找 window._feInjection
  if (!problem) {
    const $ = cheerio.load(text);

    const h1 = $('h1').first().text().trim();
    const pageTitle = $('title').first().text().trim();
    if (h1) {
      title = h1;
    } else if (pageTitle) {
      title = pageTitle.replace(/ - 洛谷(·.*)?$/, '').trim() || title;
    }

    const patterns = [
      /window\._feInjection\s*=\s*({.*?});\s*<\/script>/s,
      /window\._feInjection\s*=\s*JSON\.parse\(\s*decodeURIComponent\('(.+?)'\)\s*\);\s*<\/script>/s,
    ];

    let inj = null;
    for (const pat of patterns) {
      const m = text.match(pat);
      if (!m) continue;
      try {
        if (pat === patterns[0]) {
          inj = JSON.parse(m[1]);
        } else {
          const enc = m[1];
          const decoded = decodeURIComponent(enc);
          inj = JSON.parse(decoded);
        }
        break;
      } catch {
        // ignore
      }
    }

    if (inj && typeof inj === 'object') {
      problem = findProblemNodeDeep(inj);
    }
  }

  // 3️⃣ 成功找到 problem 节点就拼装题面
  if (problem) {
    title = problem.fullTitle || problem.title || title;

    const parts = [];
    if (problem.description) parts.push(problem.description);
    if (problem.inputFormat) parts.push('【输入格式】\n' + problem.inputFormat);
    if (problem.outputFormat) parts.push('【输出格式】\n' + problem.outputFormat);
    if (problem.sampleInput) parts.push('【样例输入】\n' + problem.sampleInput);
    if (problem.sampleOutput) parts.push('【样例输出】\n' + problem.sampleOutput);

    statementText = parts.join('\n\n').trim();
  }

  // 4️⃣ 还是拿不到，就看是不是风控页面
  if (!statementText) {
    if (looksLikeRateLimited(text)) {
      throw new Error(
        'Luogu seems to be rate-limiting or requiring slider/captcha. ' +
          '请在软件设置中配置洛谷 Cookie。获取方法：在浏览器中登录 luogu.com.cn，按 F12 > Application > Cookies，复制 cookie 值'
      );
    }
    throw new Error('Cannot parse Luogu problem statement');
  }

  return {
    platform: 'luogu',
    title,
    statement: statementText,
  };
}

// AtCoder 题面：#task-statement 区域
async function fetchAtcoderProblemStatement(url) {
  const resp = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
      'Accept':
        'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Accept-Language': 'ja,en;q=0.9,zh-CN;q=0.8,zh;q=0.7',
      Connection: 'keep-alive',
    },
  });

  if (!resp.ok) {
    throw new Error(`AtCoder fetch failed with status ${resp.status}`);
  }

  const html = await resp.text();
  const $ = cheerio.load(html);

  const $container = $('#task-statement');
  if ($container.length === 0) {
    throw new Error('Cannot find #task-statement on AtCoder page');
  }

  const title =
    $container.find('.h2').first().text().trim() ||
    $('h2').first().text().trim() ||
    'AtCoder Problem';

  const statementText = $container.text().replace(/\s+/g, ' ').trim();
  if (!statementText) {
    throw new Error('AtCoder problem statement is empty');
  }

  return {
    platform: 'atcoder',
    title,
    statement: statementText,
  };
}

// 辅助：从 LeetCode 的 __NEXT_DATA__ 里找到 question 对象
function extractLeetCodeQuestionFromNextData(data) {
  const queries = data?.props?.pageProps?.dehydratedState?.queries;
  if (Array.isArray(queries)) {
    for (const q of queries) {
      const question = q?.state?.data?.question;
      if (question) return question;
    }
  }
  // 新版结构有可能是 pageProps.question
  if (data?.props?.pageProps?.question) {
    return data.props.pageProps.question;
  }
  return null;
}

// LeetCode 题面：解析 __NEXT_DATA__ 里的 question.content
async function fetchLeetCodeProblemStatement(url) {
  const resp = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
      'Accept':
        'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9,zh-CN;q=0.8,zh;q=0.7',
      Connection: 'keep-alive',
      Referer: 'https://leetcode.com',
    },
  });

  if (!resp.ok) {
    throw new Error(`LeetCode fetch failed with status ${resp.status}`);
  }

  const html = await resp.text();
  const $ = cheerio.load(html);

  let title =
    $('title').first().text().trim()
      .replace(/ - LeetCode(.*)?$/, '')
      .trim() || 'LeetCode Problem';

  let statementText = '';

  const nextDataScript = $('#__NEXT_DATA__').html();
  if (nextDataScript) {
    try {
      const data = JSON.parse(nextDataScript);
      const question = extractLeetCodeQuestionFromNextData(data);
      if (question) {
        if (question.title && !title) title = question.title;
        const contentHtml = question.content || '';
        const $$ = cheerio.load(contentHtml);
        statementText = $$.text().replace(/\s+/g, ' ').trim();
      }
    } catch (e) {
      console.warn('LeetCode __NEXT_DATA__ parse failed', e);
    }
  }

  // 兜底：用 meta description
  if (!statementText) {
    const desc = $('meta[name="description"]').attr('content');
    if (desc) {
      statementText = desc;
    }
  }

  if (!statementText) {
    throw new Error('Cannot parse LeetCode problem statement');
  }

  return {
    platform: 'leetcode',
    title,
    statement: statementText,
  };
}

// --------- /api/config：配置管理（Cookie 等） ---------

// 获取配置
app.get('/api/config', (req, res) => {
  try {
    const config = loadConfig();
    // 只返回配置键，不返回实际 cookie 值（安全考虑）
    const configKeys = Object.keys(config).filter(key => key.endsWith('_cookie'));
    res.json({ 
      platforms: configKeys.map(key => key.replace('_cookie', '')),
      hasCodeforcesCookie: !!config.codeforces_cookie,
      hasLuoguCookie: !!config.luogu_cookie,
    });
  } catch (e) {
    console.error('Failed to get config:', e);
    res.status(500).json({ error: 'Failed to load config' });
  }
});

// 设置 Cookie
app.post('/api/config/cookie', (req, res) => {
  try {
    const { platform, cookie } = req.body;
    if (!platform || !cookie) {
      return res.status(400).json({ error: 'platform and cookie are required' });
    }
    
    const config = loadConfig();
    config[`${platform}_cookie`] = cookie;
    
    if (saveConfig(config)) {
      res.json({ success: true, message: `${platform} cookie saved` });
    } else {
      res.status(500).json({ error: 'Failed to save config' });
    }
  } catch (e) {
    console.error('Failed to save cookie:', e);
    res.status(500).json({ error: 'Failed to save cookie' });
  }
});

// 删除 Cookie
app.delete('/api/config/cookie/:platform', (req, res) => {
  try {
    const { platform } = req.params;
    const config = loadConfig();
    delete config[`${platform}_cookie`];
    
    if (saveConfig(config)) {
      res.json({ success: true, message: `${platform} cookie deleted` });
    } else {
      res.status(500).json({ error: 'Failed to save config' });
    }
  } catch (e) {
    console.error('Failed to delete cookie:', e);
    res.status(500).json({ error: 'Failed to delete cookie' });
  }
});

// --------- /api/problem：按链接获取题面（用于"一键题面+概述"） ---------

app.get('/api/problem', async (req, res) => {
  const url = req.query.url;
  if (!url) {
    return res.status(400).json({ error: 'url is required' });
  }

  const site = detectSite(url);
  if (site === 'invalid') {
    return res.status(400).json({ error: 'invalid url' });
  }

  try {
    let result;

    switch (site) {
      case 'codeforces':
        result = await fetchCodeforcesProblemStatement(url);
        break;
      case 'luogu':
        result = await fetchLuoguProblemStatement(url);
        break;
      case 'atcoder':
        result = await fetchAtcoderProblemStatement(url);
        break;
      case 'leetcode':
        result = await fetchLeetCodeProblemStatement(url);
        break;
      default:
        return res.status(400).json({
          error:
            'unsupported platform for statement scraping (currently Codeforces, Luogu, AtCoder, LeetCode are implemented)',
        });
    }

    res.json(result);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message || 'internal error' });
  }
});

// --------- /api/problem/meta：如果你之前已经在用，就保持（CF + Luogu 的基础信息） ---------
// ⚠️ 这部分逻辑保持不变，如果你不再使用，可以以后再自己删，但现在为了不破坏现有代码，先保留。

app.get('/api/problem/meta', async (req, res) => {
  const url = req.query.url;
  if (!url) {
    return res.status(400).json({ error: 'url is required' });
  }

  const site = detectSite(url);
  if (site === 'invalid') {
    return res.status(400).json({ error: 'invalid url' });
  }

  try {
    if (site === 'codeforces') {
      const parsed = parseCFUrl(url);
      if (!parsed) {
        return res.status(400).json({ error: 'cannot parse Codeforces url' });
      }

      const apiResp = await fetch(
        'https://codeforces.com/api/problemset.problems?tags='
      );
      if (!apiResp.ok) {
        throw new Error(`CF API error: ${apiResp.status}`);
      }
      const data = await apiResp.json();
      if (data.status !== 'OK') {
        throw new Error('CF API returned non-OK status');
      }

      const problems = data.result.problems || [];
      const found = problems.find(
        (p) =>
          String(p.contestId) === parsed.contestId && p.index === parsed.index
      );

      if (!found) {
        throw new Error('Problem not found in CF API');
      }

      return res.json({
        platform: 'codeforces',
        title: found.name,
        rating: found.rating ?? null,
        tags: found.tags || [],
      });
    }

    if (site === 'luogu') {
      const pid = parseLuoguUrl(url);
      if (!pid) {
        return res.status(400).json({ error: 'cannot parse Luogu url' });
      }

      let title = `[洛谷] ${pid}`;
      let rating = null;
      let tags = [];

      try {
        const resp = await fetch(`https://www.luogu.com.cn/problem/${pid}`, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
            'Accept':
              'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
            'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
            Connection: 'keep-alive',
            Referer: 'https://www.luogu.com.cn',
          },
        });

        if (resp.ok) {
          const html = await resp.text();
          const $ = cheerio.load(html);

          const h1 = $('h1').first().text().trim();
          const pageTitle = $('title').first().text().trim();

          if (h1) {
            title = h1;
          } else if (pageTitle) {
            title = pageTitle.replace(/ - 洛谷(·.*)?$/, '').trim();
          }

          rating = null;
          tags = [];
        }
      } catch (e) {
        console.warn('Luogu meta fetch failed, fallback to basic meta', e);
      }

      return res.json({
        platform: 'luogu',
        title,
        rating,
        tags,
      });
    }

    return res.status(400).json({
      error:
        'unsupported platform for meta fetching (currently Codeforces and Luogu are supported)',
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message || 'internal error' });
  }
});

// --------- 启动 ---------

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Problem fetch server running at http://localhost:${PORT}`);
});