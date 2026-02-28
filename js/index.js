// Auth guard — redirect to login if no token exists
(function checkAuth() {
  if (!localStorage.getItem('rs_token')) {
    window.location.href = '/login.html';
  }
})();

// Show logged-in username in navbar
window.addEventListener('DOMContentLoaded', () => {
  const el = document.getElementById('nav-username');
  if (el) el.textContent = localStorage.getItem('rs_user') || '';
});

// Page switch animation
function showPage(id) {
  document.querySelectorAll('.page').forEach((p) => p.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Loader — hide after page loads, then fetch news + history
window.onload = () => {
  setTimeout(() => {
    document.getElementById('loader').style.display = 'none';
  }, 900);
  loadNews();
  loadHistory();
};

// Logout — clear token and redirect to login
function logout() {
  localStorage.removeItem('rs_token');
  localStorage.removeItem('rs_user');
  window.location.href = '/login.html';
}

// ── LATEST NEWS ────────────────────────────────────────────────────────────────

async function loadNews() {
  const grid    = document.getElementById('news-grid');
  const refresh = document.getElementById('news-refresh');
  if (!grid) return;

  // Show skeleton loaders while fetching
  grid.innerHTML = Array(6).fill(
    '<div class="animate-pulse bg-pink-50 rounded-xl h-40 border border-pink-100"></div>'
  ).join('');
  if (refresh) refresh.disabled = true;

  try {
    const res = await fetch('/news', {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('rs_token')}` },
    });

    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem('rs_token');
      localStorage.removeItem('rs_user');
      window.location.href = '/login.html';
      return;
    }

    const articles = await res.json();

    if (!Array.isArray(articles) || articles.length === 0) {
      grid.innerHTML = '<p class="text-gray-400 col-span-3 text-center py-8">No news available right now. Try refreshing.</p>';
      return;
    }

    grid.innerHTML = articles.map((a) => {
      // Build analyze text: title + description if available
      const analyzeText = a.description
        ? `${a.title}. ${a.description}`
        : a.title;

      // Friendly time display
      const timeAgo = a.publishedAt ? formatTimeAgo(a.publishedAt) : '';

      return `
        <div class="bg-white border border-pink-100 rounded-xl p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-semibold text-pink-600 bg-pink-50 px-2 py-0.5 rounded-full">${escHtml(a.source)}</span>
              ${timeAgo ? `<span class="text-xs text-gray-400">${timeAgo}</span>` : ''}
            </div>
            <h3 class="font-semibold text-gray-800 text-sm leading-snug mb-2">${escHtml(a.title)}</h3>
            ${a.description ? `<p class="text-gray-500 text-xs leading-relaxed">${escHtml(a.description)}</p>` : ''}
          </div>
          <div class="flex items-center gap-2 mt-4">
            <button
              onclick="analyzeNews(${JSON.stringify(analyzeText)})"
              class="flex-1 text-xs font-semibold bg-gradient-to-r from-pink-600 to-pink-500 text-white py-1.5 rounded-lg hover:brightness-110 transition">
              🔍 Analyze
            </button>
            ${a.link ? `<a href="${escHtml(a.link)}" target="_blank" rel="noopener"
              class="text-xs text-pink-500 border border-pink-200 px-2 py-1.5 rounded-lg hover:bg-pink-50 transition">
              Read ↗
            </a>` : ''}
          </div>
        </div>`;
    }).join('');

  } catch {
    grid.innerHTML = '<p class="text-gray-400 col-span-3 text-center py-8">Could not load news. Check your connection.</p>';
  } finally {
    if (refresh) refresh.disabled = false;
  }
}

// Populate textarea and trigger detection
function analyzeNews(text) {
  const textarea = document.getElementById('textInput');
  textarea.value = text;
  document.getElementById('home').scrollIntoView({ behavior: 'smooth' });
  // Small delay so scroll finishes before analysis starts
  setTimeout(detectRumor, 600);
}

// Escape HTML to prevent XSS from news content
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Human-friendly time like "2 hours ago"
function formatTimeAgo(dateStr) {
  try {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1)   return 'just now';
    if (mins < 60)  return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs  < 24)  return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  } catch { return ''; }
}

// ── CREDIBILITY SCORE GAUGE ────────────────────────────────────────────────────

function renderCredibilityScore(score) {
  const section = document.getElementById('score-section');
  const bar     = document.getElementById('score-bar');
  const value   = document.getElementById('score-value');
  const label   = document.getElementById('score-label');

  if (score == null || isNaN(score)) {
    section.classList.add('hidden');
    return;
  }

  section.classList.remove('hidden');
  value.textContent = `${score}/100`;

  // Animate bar
  setTimeout(() => { bar.style.width = `${score}%`; }, 50);

  // Color based on score
  if (score <= 25) {
    bar.className = 'h-4 rounded-full transition-all duration-700 ease-out bg-red-600';
    label.textContent = '⛔ Very low credibility — likely false or dangerous misinformation';
  } else if (score <= 40) {
    bar.className = 'h-4 rounded-full transition-all duration-700 ease-out bg-orange-500';
    label.textContent = '🔴 Low credibility — likely misleading or unverified';
  } else if (score <= 60) {
    bar.className = 'h-4 rounded-full transition-all duration-700 ease-out bg-yellow-500';
    label.textContent = '🟡 Moderate credibility — needs verification';
  } else if (score <= 80) {
    bar.className = 'h-4 rounded-full transition-all duration-700 ease-out bg-blue-500';
    label.textContent = '🔵 Mostly credible — minor concerns';
  } else {
    bar.className = 'h-4 rounded-full transition-all duration-700 ease-out bg-green-500';
    label.textContent = '✅ High credibility — likely accurate and verified';
  }
}

// ── RUMOR DETECTOR API ─────────────────────────────────────────────────────────

async function detectRumor() {
  const text      = document.getElementById('textInput').value.trim();
  const language  = document.getElementById('langSelect')?.value || 'English';
  const resultBox = document.getElementById('result-box');
  const badge     = document.getElementById('badge');
  const rumorType = document.getElementById('rumor-type');
  const reason    = document.getElementById('reason');
  const section   = document.getElementById('score-section');

  if (!text) {
    badge.innerHTML = '<span class="px-4 py-2 rounded text-white bg-yellow-500">⚠️ Please enter some text to analyze.</span>';
    resultBox.classList.remove('hidden');
    rumorType.innerHTML = '';
    reason.innerHTML    = '';
    if (section) section.classList.add('hidden');
    return;
  }

  badge.innerHTML     = '⏳ Analyzing with AI…';
  rumorType.innerHTML = '';
  reason.innerHTML    = '';
  if (section) section.classList.add('hidden');
  resultBox.classList.remove('hidden');

  try {
    const res = await fetch('/detect', {
      method:  'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('rs_token')}`,
      },
      body: JSON.stringify({ text, language }),
    });

    // Token expired or invalid → back to login
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem('rs_token');
      localStorage.removeItem('rs_user');
      window.location.href = '/login.html';
      return;
    }

    const data = await res.json();

    if (data.error) {
      const isQuota  = res.status === 429;
      const errColor = isQuota ? 'bg-orange-500' : 'bg-red-600';
      const errIcon  = isQuota ? '⏳' : '❌';
      badge.innerHTML = `<span class="px-4 py-2 rounded text-white ${errColor}">${errIcon} ${data.error}</span>`;
      return;
    }

    let emoji, color, label;
    if (data.isRumor === true) {
      emoji = '🛑'; color = 'bg-red-600';    label = 'Rumor Detected';
    } else if (data.isRumor === false) {
      emoji = '🟢'; color = 'bg-green-600';  label = 'Not a Rumor';
    } else {
      emoji = '⚠️'; color = 'bg-yellow-500'; label = 'Uncertain / Needs Verification';
    }

    badge.innerHTML     = `<span class="px-4 py-2 rounded text-white ${color}">${emoji} ${label}</span>`;
    rumorType.innerHTML = `<strong>Confidence:</strong> ${data.confidence || 'N/A'} &nbsp;|&nbsp; <strong>Language:</strong> ${language}`;
    reason.innerHTML    = `<strong>Reason:</strong> ${data.reason || 'N/A'}`;

    // Render credibility score gauge
    renderCredibilityScore(data.credibilityScore);

    // Refresh history panel after a short delay
    setTimeout(loadHistory, 800);

  } catch {
    badge.innerHTML = '<span class="px-4 py-2 rounded text-white bg-red-600">❌ Server error. Make sure the server is running.</span>';
  }
}

// ── ANALYSIS HISTORY / DASHBOARD ──────────────────────────────────────────────

async function loadHistory() {
  const list    = document.getElementById('history-list');
  const stats   = document.getElementById('history-stats');
  if (!list) return;

  try {
    const res = await fetch('/history', {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('rs_token')}` },
    });

    if (res.status === 401 || res.status === 403) return; // silently skip

    const entries = await res.json();

    if (!Array.isArray(entries) || entries.length === 0) {
      list.innerHTML = '<p class="text-gray-400 text-center py-8">No analyses yet. Detect a rumor to see history here.</p>';
      if (stats) stats.classList.add('hidden');
      return;
    }

    // Stats
    const totalRumors = entries.filter((e) => e.isRumor === true).length;
    const totalReal   = entries.filter((e) => e.isRumor === false).length;
    document.getElementById('stat-total').textContent  = entries.length;
    document.getElementById('stat-rumors').textContent = totalRumors;
    document.getElementById('stat-real').textContent   = totalReal;
    if (stats) stats.classList.remove('hidden');

    // List
    list.innerHTML = entries.map((e) => {
      const isRumor  = e.isRumor === true;
      const isReal   = e.isRumor === false;
      const badgeColor = isRumor ? 'bg-red-100 text-red-700' : isReal ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700';
      const badgeText  = isRumor ? '🛑 Rumor' : isReal ? '🟢 Real' : '⚠️ Uncertain';
      const score      = e.credibilityScore != null ? e.credibilityScore : null;
      const scoreColor = score == null ? '' : score <= 40 ? 'text-red-600' : score <= 60 ? 'text-yellow-600' : 'text-green-600';
      const timeStr    = e.analyzedAt ? new Date(e.analyzedAt).toLocaleString('en-IN') : '';

      return `
        <div class="bg-white border border-pink-100 rounded-xl p-4 shadow-sm mb-3">
          <div class="flex items-start justify-between gap-3 flex-wrap">
            <p class="text-sm text-gray-800 flex-1 leading-snug">${escHtml(e.text)}${e.text && e.text.length >= 200 ? '…' : ''}</p>
            <span class="text-xs font-semibold px-2 py-1 rounded-full whitespace-nowrap ${badgeColor}">${badgeText}</span>
          </div>
          <div class="flex flex-wrap items-center gap-4 mt-2 text-xs text-gray-500">
            <span><strong>Confidence:</strong> ${escHtml(e.confidence || 'N/A')}</span>
            ${score != null ? `<span><strong>Score:</strong> <span class="font-bold ${scoreColor}">${score}/100</span></span>` : ''}
            <span><strong>Language:</strong> ${escHtml(e.language || 'English')}</span>
            <span class="ml-auto">${escHtml(timeStr)}</span>
          </div>
          ${e.reason ? `<p class="mt-1 text-xs text-gray-600"><strong>Reason:</strong> ${escHtml(e.reason)}</p>` : ''}
        </div>`;
    }).join('');

  } catch {
    list.innerHTML = '<p class="text-gray-400 text-center py-8">Could not load history.</p>';
  }
}

async function clearHistory() {
  if (!confirm('Clear all your analysis history? This cannot be undone.')) return;

  try {
    const res = await fetch('/history', {
      method:  'DELETE',
      headers: { 'Authorization': `Bearer ${localStorage.getItem('rs_token')}` },
    });
    if (res.ok) loadHistory();
  } catch {
    alert('Could not clear history. Make sure the server is running.');
  }
}
