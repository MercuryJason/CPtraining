import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Save, Trash2, ExternalLink, Copy, Check, Columns, Rows, Plus, X } from 'lucide-react';
import { getDefaultLayout, saveDefaultLayout, LayoutMode, getMasteryConfig, saveMasteryConfig, MasteryConfig, getAllUniqueMasteries } from '../services/storageService';

interface ConfigStatus {
  platforms: string[];
  hasCodeforcesCookie: boolean;
  hasLuoguCookie: boolean;
}

const Settings: React.FC = () => {
  const [config, setConfig] = useState<ConfigStatus>({ platforms: [], hasCodeforcesCookie: false, hasLuoguCookie: false });
  const [codeforcesCookie, setCodeforcesCookie] = useState('');
  const [luoguCookie, setLuoguCookie] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [defaultLayout, setDefaultLayout] = useState<LayoutMode>(getDefaultLayout());
  const [masteryConfig, setMasteryConfig] = useState<MasteryConfig>(getMasteryConfig());
  const [newMasteredTag, setNewMasteredTag] = useState('');
  const [newNeedsReviewTag, setNewNeedsReviewTag] = useState('');
  const [allMasteryTags, setAllMasteryTags] = useState<string[]>([]);

  useEffect(() => {
    loadConfig();
    setMasteryConfig(getMasteryConfig());
    setAllMasteryTags(getAllUniqueMasteries());
  }, []);

  const loadConfig = async () => {
    try {
      const resp = await fetch('/api/config');
      if (resp.ok) {
        const data = await resp.json();
        setConfig(data);
      }
    } catch (e) {
      console.error('Failed to load config:', e);
    }
  };

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const saveCookie = async (platform: 'codeforces' | 'luogu', cookie: string) => {
    if (!cookie.trim()) {
      showMessage('error', 'Cookie 不能为空');
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/config/cookie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, cookie: cookie.trim() }),
      });

      if (resp.ok) {
        showMessage('success', `${platform === 'codeforces' ? 'Codeforces' : '洛谷'} Cookie 保存成功`);
        setCodeforcesCookie('');
        setLuoguCookie('');
        await loadConfig();
      } else {
        const data = await resp.json();
        showMessage('error', data.error || '保存失败');
      }
    } catch (e) {
      showMessage('error', '保存失败，请检查服务器连接');
    } finally {
      setLoading(false);
    }
  };

  const deleteCookie = async (platform: 'codeforces' | 'luogu') => {
    if (!confirm(`确定要删除 ${platform === 'codeforces' ? 'Codeforces' : '洛谷'} 的 Cookie 吗？`)) {
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch(`/api/config/cookie/${platform}`, {
        method: 'DELETE',
      });

      if (resp.ok) {
        showMessage('success', `${platform === 'codeforces' ? 'Codeforces' : '洛谷'} Cookie 已删除`);
        await loadConfig();
      } else {
        const data = await resp.json();
        showMessage('error', data.error || '删除失败');
      }
    } catch (e) {
      showMessage('error', '删除失败，请检查服务器连接');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveMasteryConfig = () => {
    saveMasteryConfig(masteryConfig);
    showMessage('success', '掌握状态配置已保存');
  };

  const addMasteredTag = (tag: string) => {
    if (tag && !masteryConfig.mastered.includes(tag)) {
      setMasteryConfig({
        ...masteryConfig,
        mastered: [...masteryConfig.mastered, tag]
      });
      setNewMasteredTag('');
    }
  };

  const removeMasteredTag = (tag: string) => {
    setMasteryConfig({
      ...masteryConfig,
      mastered: masteryConfig.mastered.filter(t => t !== tag)
    });
  };

  const addNeedsReviewTag = (tag: string) => {
    if (tag && !masteryConfig.needsReview.includes(tag)) {
      setMasteryConfig({
        ...masteryConfig,
        needsReview: [...masteryConfig.needsReview, tag]
      });
      setNewNeedsReviewTag('');
    }
  };

  const removeNeedsReviewTag = (tag: string) => {
    setMasteryConfig({
      ...masteryConfig,
      needsReview: masteryConfig.needsReview.filter(t => t !== tag)
    });
  };

  const copyInstructions = (platform: 'codeforces' | 'luogu') => {
    const instructions = platform === 'codeforces' 
      ? `1. 在浏览器中打开 https://codeforces.com 并登录
2. 按 F12 打开开发者工具
3. 点击 Application（或存储）标签
4. 左侧选择 Cookies > https://codeforces.com
5. 找到 JSESSIONID 和 39ce7 开头的 cookie
6. 复制它们的值，格式：JSESSIONID=xxx; 39ce7_xxx=yyy
7. 粘贴到下方输入框并保存`
      : `1. 在浏览器中打开 https://www.luogu.com.cn 并登录
2. 按 F12 打开开发者工具
3. 点击 Application（或存储）标签
4. 左侧选择 Cookies > https://www.luogu.com.cn
5. 复制所有 cookie 值（通常包括 __client_id, _uid 等）
6. 格式：cookie1=value1; cookie2=value2
7. 粘贴到下方输入框并保存`;

    navigator.clipboard.writeText(instructions).then(() => {
      setCopied(platform);
      setTimeout(() => setCopied(null), 2000);
    });
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-slate-850 border border-slate-700 rounded-xl p-6 space-y-6">
        <div className="flex items-center gap-3 mb-6">
          <SettingsIcon className="w-6 h-6 text-indigo-400" />
          <h2 className="text-2xl font-bold text-white">设置</h2>
        </div>

        {message && (
          <div className={`p-3 rounded-lg ${
            message.type === 'success' 
              ? 'bg-emerald-900/30 border border-emerald-700 text-emerald-300' 
              : 'bg-red-900/30 border border-red-700 text-red-300'
          }`}>
            {message.text}
          </div>
        )}

        {/* Codeforces Cookie 设置 */}
        <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-white mb-1">Codeforces Cookie</h3>
              <p className="text-sm text-slate-400">
                用于绕过 Codeforces 的反爬虫限制，获取题目题面
              </p>
            </div>
            {config.hasCodeforcesCookie && (
              <span className="px-3 py-1 bg-emerald-900/30 text-emerald-300 text-xs rounded-full border border-emerald-700">
                已配置
              </span>
            )}
          </div>

          {config.hasCodeforcesCookie && (
            <div className="mb-4 p-3 bg-slate-800/50 rounded-lg border border-slate-700">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-300">Cookie 已配置</span>
                <button
                  onClick={() => deleteCookie('codeforces')}
                  className="text-red-400 hover:text-red-300 text-sm flex items-center gap-1"
                  disabled={loading}
                >
                  <Trash2 className="w-4 h-4" />
                  删除
                </button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-start gap-2 p-3 bg-slate-800/30 rounded-lg border border-slate-700">
              <div className="flex-1">
                <p className="text-xs text-slate-400 mb-2">获取 Cookie 步骤：</p>
                <ol className="text-xs text-slate-300 space-y-1 list-decimal list-inside">
                  <li>在浏览器中打开 <a href="https://codeforces.com" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:underline inline-flex items-center gap-1">codeforces.com <ExternalLink className="w-3 h-3" /></a> 并登录</li>
                  <li>按 F12 打开开发者工具</li>
                  <li>点击 Application（或存储）标签</li>
                  <li>左侧选择 Cookies → https://codeforces.com</li>
                  <li>找到 <code className="bg-slate-800 px-1 rounded text-xs">JSESSIONID</code> 和以 <code className="bg-slate-800 px-1 rounded text-xs">39ce7</code> 开头的 cookie（如 <code className="bg-slate-800 px-1 rounded text-xs">39ce7_CF0koM28</code>）</li>
                  <li>复制它们的完整值，格式：<code className="bg-slate-800 px-1 rounded text-xs">JSESSIONID=xxx; 39ce7_xxx=yyy</code></li>
                  <li className="text-yellow-300">⚠️ 注意：确保复制完整的 cookie 值，包括等号前后的所有内容</li>
                </ol>
              </div>
              <button
                onClick={() => copyInstructions('codeforces')}
                className="text-indigo-400 hover:text-indigo-300 text-xs flex items-center gap-1"
              >
                {copied === 'codeforces' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                复制说明
              </button>
            </div>

            <textarea
              value={codeforcesCookie}
              onChange={(e) => setCodeforcesCookie(e.target.value)}
              placeholder="粘贴 Cookie 值，格式：JSESSIONID=xxx; 39ce7_xxx=yyy"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
              rows={3}
              disabled={loading}
            />

            <button
              onClick={() => saveCookie('codeforces', codeforcesCookie)}
              disabled={loading || !codeforcesCookie.trim()}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
            >
              <Save className="w-4 h-4" />
              保存 Cookie
            </button>
          </div>
        </div>

        {/* 洛谷 Cookie 设置 */}
        <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-white mb-1">洛谷 Cookie</h3>
              <p className="text-sm text-slate-400">
                用于绕过洛谷的反爬虫限制，获取题目题面
              </p>
            </div>
            {config.hasLuoguCookie && (
              <span className="px-3 py-1 bg-emerald-900/30 text-emerald-300 text-xs rounded-full border border-emerald-700">
                已配置
              </span>
            )}
          </div>

          {config.hasLuoguCookie && (
            <div className="mb-4 p-3 bg-slate-800/50 rounded-lg border border-slate-700">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-300">Cookie 已配置</span>
                <button
                  onClick={() => deleteCookie('luogu')}
                  className="text-red-400 hover:text-red-300 text-sm flex items-center gap-1"
                  disabled={loading}
                >
                  <Trash2 className="w-4 h-4" />
                  删除
                </button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-start gap-2 p-3 bg-slate-800/30 rounded-lg border border-slate-700">
              <div className="flex-1">
                <p className="text-xs text-slate-400 mb-2">获取 Cookie 步骤：</p>
                <ol className="text-xs text-slate-300 space-y-1 list-decimal list-inside">
                  <li>在浏览器中打开 <a href="https://www.luogu.com.cn" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:underline inline-flex items-center gap-1">luogu.com.cn <ExternalLink className="w-3 h-3" /></a> 并登录</li>
                  <li>按 F12 打开开发者工具</li>
                  <li>点击 Application（或存储）标签</li>
                  <li>左侧选择 Cookies → https://www.luogu.com.cn</li>
                  <li>复制所有 cookie 值（通常包括 __client_id, _uid 等）</li>
                  <li>格式：<code className="bg-slate-800 px-1 rounded">cookie1=value1; cookie2=value2</code></li>
                </ol>
              </div>
              <button
                onClick={() => copyInstructions('luogu')}
                className="text-indigo-400 hover:text-indigo-300 text-xs flex items-center gap-1"
              >
                {copied === 'luogu' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                复制说明
              </button>
            </div>

            <textarea
              value={luoguCookie}
              onChange={(e) => setLuoguCookie(e.target.value)}
              placeholder="粘贴 Cookie 值，格式：cookie1=value1; cookie2=value2"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
              rows={3}
              disabled={loading}
            />

            <button
              onClick={() => saveCookie('luogu', luoguCookie)}
              disabled={loading || !luoguCookie.trim()}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
            >
              <Save className="w-4 h-4" />
              保存 Cookie
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-700 space-y-3">
          <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-4">
            <h4 className="text-sm font-semibold text-blue-300 mb-2">💡 高级选项：使用真实浏览器模式（推荐）</h4>
            <p className="text-xs text-blue-200 mb-3">
              如果 Cookie 方式仍然失败，可以安装 Puppeteer 使用真实浏览器模式，这样可以完全绕过反爬虫检测。
            </p>
            <div className="bg-slate-800/50 rounded p-3 font-mono text-xs text-slate-300">
              <div className="mb-1">安装命令：</div>
              <code className="block">npm install puppeteer</code>
              <div className="mt-2 text-slate-400">安装后重启服务器，系统会自动使用浏览器模式</div>
            </div>
          </div>
          
          <p className="text-xs text-slate-500">
            💡 提示：Cookie 会保存在服务器本地配置文件中，不会上传到任何地方。如果遇到 403 错误，请尝试：
            <br />1) 更新 Cookie（确保 Cookie 未过期）
            <br />2) 检查 Cookie 格式是否正确（应该是：JSESSIONID=xxx; 39ce7_xxx=yyy 的格式）
            <br />3) 安装 Puppeteer 使用浏览器模式
          </p>
        </div>

        {/* Mastery Status Configuration */}
        <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-5">
          <div className="mb-4">
            <h3 className="text-lg font-semibold text-white mb-1">掌握状态配置</h3>
            <p className="text-sm text-slate-400">
              配置哪些状态标签算作"已掌握"，哪些算作"需复习"。如果一道题目同时有这两种标签，将按"需复习"处理。
            </p>
          </div>

          <div className="space-y-4">
            {/* 已掌握标签 */}
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">已掌握标签</label>
              <div className="flex flex-wrap gap-2 mb-2 min-h-[40px]">
                {masteryConfig.mastered.length > 0 ? (
                  masteryConfig.mastered.map(tag => (
                    <span
                      key={tag}
                      className="px-3 py-1 bg-emerald-900/30 border border-emerald-700 text-emerald-300 rounded-lg text-sm flex items-center gap-1"
                    >
                      {tag}
                      <button
                        onClick={() => removeMasteredTag(tag)}
                        className="hover:text-emerald-200"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-600 italic">未配置</span>
                )}
              </div>
              <div className="flex gap-2">
                <select
                  value={newMasteredTag}
                  onChange={(e) => {
                    if (e.target.value) {
                      addMasteredTag(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none"
                >
                  <option value="">选择标签...</option>
                  {allMasteryTags
                    .filter(tag => !masteryConfig.mastered.includes(tag))
                    .map(tag => (
                      <option key={tag} value={tag}>{tag}</option>
                    ))}
                </select>
                <input
                  type="text"
                  value={newMasteredTag}
                  onChange={(e) => setNewMasteredTag(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addMasteredTag(newMasteredTag)}
                  placeholder="或输入新标签..."
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none"
                />
                <button
                  onClick={() => addMasteredTag(newMasteredTag)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-lg text-sm"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 需复习标签 */}
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">需复习标签</label>
              <div className="flex flex-wrap gap-2 mb-2 min-h-[40px]">
                {masteryConfig.needsReview.length > 0 ? (
                  masteryConfig.needsReview.map(tag => (
                    <span
                      key={tag}
                      className="px-3 py-1 bg-yellow-900/30 border border-yellow-700 text-yellow-300 rounded-lg text-sm flex items-center gap-1"
                    >
                      {tag}
                      <button
                        onClick={() => removeNeedsReviewTag(tag)}
                        className="hover:text-yellow-200"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-600 italic">未配置</span>
                )}
              </div>
              <div className="flex gap-2">
                <select
                  value={newNeedsReviewTag}
                  onChange={(e) => {
                    if (e.target.value) {
                      addNeedsReviewTag(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none"
                >
                  <option value="">选择标签...</option>
                  {allMasteryTags
                    .filter(tag => !masteryConfig.needsReview.includes(tag))
                    .map(tag => (
                      <option key={tag} value={tag}>{tag}</option>
                    ))}
                </select>
                <input
                  type="text"
                  value={newNeedsReviewTag}
                  onChange={(e) => setNewNeedsReviewTag(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addNeedsReviewTag(newNeedsReviewTag)}
                  placeholder="或输入新标签..."
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none"
                />
                <button
                  onClick={() => addNeedsReviewTag(newNeedsReviewTag)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-lg text-sm"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <button
              onClick={handleSaveMasteryConfig}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors"
            >
              <Save className="w-4 h-4" />
              保存配置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;

