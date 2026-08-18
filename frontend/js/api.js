/* ─── API Helper ─── */
const API_BASE = 'http://localhost:3000/api';

function getToken() {
  return localStorage.getItem('sm_token');
}

function getCurrentUser() {
  const raw = localStorage.getItem('sm_user');
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

function setAuth(token, user) {
  localStorage.setItem('sm_token', token);
  localStorage.setItem('sm_user', JSON.stringify(user));
}

function clearAuth() {
  localStorage.removeItem('sm_token');
  localStorage.removeItem('sm_user');
}

function requireAuth() {
  if (!getToken()) {
    window.location.href = '/index.html';
    return false;
  }
  return true;
}

async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });

  if (res.status === 401 || res.status === 403) {
    clearAuth();
    window.location.href = '/index.html';
    throw new Error('Unauthorized');
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

/* ─── Toast Notifications ─── */
function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${icons[type]}</span><span>${message}</span>`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

/* ─── Avatar Helper ─── */
function createAvatar(username, color, sizeClass = '') {
  const initial = username ? username[0].toUpperCase() : '?';
  return `<div class="avatar ${sizeClass}" style="background:${color || '#6366f1'}">${initial}</div>`;
}

/* ─── Relative Time ─── */
function relativeTime(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/* ─── Render Post Card ─── */
function renderPost(post, currentUser, options = {}) {
  const isOwner = currentUser && currentUser.id === post.user_id;
  const liked = post.liked_by_me;

  return `
    <div class="card post-card card-hover" data-post-id="${post.id}">
      <div class="post-header">
        <a href="/profile.html?id=${post.user_id}" style="display:flex;align-items:center;gap:10px;text-decoration:none;">
          ${createAvatar(post.username, post.avatar_color)}
          <div class="post-header-info">
            <div class="post-author">${escapeHtml(post.username)}</div>
            <div class="post-time">${relativeTime(post.created_at)}</div>
          </div>
        </a>
        ${isOwner ? `<button class="post-delete-btn" onclick="deletePost(${post.id})" title="Delete post">✕</button>` : ''}
      </div>
      <div class="post-content">${escapeHtml(post.content)}</div>
      <div class="post-actions">
        <button class="action-btn like-btn ${liked ? 'liked' : ''}"
          onclick="toggleLike(${post.id}, this)"
          ${!currentUser ? 'disabled title="Login to like"' : ''}>
          <span class="like-icon">${liked ? '❤️' : '🤍'}</span>
          <span class="like-count">${post.like_count || 0}</span>
        </button>
        <a href="/post.html?id=${post.id}" class="action-btn comment-btn">
          <span>💬</span>
          <span>${post.comment_count || 0}</span>
        </a>
        ${options.showViewPost ? `<a href="/post.html?id=${post.id}" class="action-btn" style="margin-left:auto;font-size:0.8rem;color:var(--text-muted)">View →</a>` : ''}
      </div>
    </div>
  `;
}

/* ─── Toggle Like ─── */
async function toggleLike(postId, btn) {
  if (!getToken()) { showToast('Login to like posts', 'error'); return; }

  const isLiked = btn.classList.contains('liked');
  const countEl = btn.querySelector('.like-count');
  const iconEl = btn.querySelector('.like-icon');

  try {
    let data;
    if (isLiked) {
      data = await apiFetch(`/posts/${postId}/like`, { method: 'DELETE' });
      btn.classList.remove('liked');
      iconEl.textContent = '🤍';
    } else {
      data = await apiFetch(`/posts/${postId}/like`, { method: 'POST' });
      btn.classList.add('liked');
      iconEl.textContent = '❤️';
      iconEl.style.animation = 'none';
      setTimeout(() => { iconEl.style.animation = 'heartPulse 0.4s ease'; }, 10);
    }
    countEl.textContent = data.like_count;
  } catch (e) {
    showToast(e.message, 'error');
  }
}

/* ─── Delete Post ─── */
async function deletePost(postId) {
  if (!confirm('Delete this post?')) return;
  try {
    await apiFetch(`/posts/${postId}`, { method: 'DELETE' });
    const card = document.querySelector(`[data-post-id="${postId}"]`);
    if (card) {
      card.style.animation = 'fadeSlideIn 0.3s ease reverse forwards';
      setTimeout(() => card.remove(), 300);
    }
    showToast('Post deleted', 'success');
  } catch (e) {
    showToast(e.message, 'error');
  }
}

/* ─── Escape HTML ─── */
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ─── Search Autocomplete ─── */
function initSearch() {
  const searchInput = document.getElementById('search-input');
  const dropdown = document.getElementById('search-dropdown');
  if (!searchInput || !dropdown) return;

  let debounceTimer;
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    const q = searchInput.value.trim();
    if (!q) { dropdown.classList.remove('visible'); return; }

    debounceTimer = setTimeout(async () => {
      try {
        const users = await apiFetch(`/users/search?q=${encodeURIComponent(q)}`);
        if (!users.length) { dropdown.classList.remove('visible'); return; }

        dropdown.innerHTML = users.map(u => `
          <a href="/profile.html?id=${u.id}" class="search-result-item">
            ${createAvatar(u.username, u.avatar_color, 'avatar-sm')}
            <div>
              <div style="font-weight:600;font-size:0.875rem">${escapeHtml(u.username)}</div>
              ${u.bio ? `<div style="font-size:0.75rem;color:var(--text-muted)">${escapeHtml(u.bio.substring(0,40))}</div>` : ''}
            </div>
          </a>
        `).join('');
        dropdown.classList.add('visible');
      } catch {}
    }, 300);
  });

  document.addEventListener('click', (e) => {
    if (!searchInput.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.classList.remove('visible');
    }
  });
}

/* ─── Render Navbar ─── */
function renderNavbar(activePage = '') {
  const user = getCurrentUser();
  const nav = document.getElementById('navbar');
  if (!nav) return;

  nav.innerHTML = `
    <a href="/feed.html" class="navbar-logo">✦ Vibe</a>
    <div class="navbar-search">
      <span class="search-icon">🔍</span>
      <input type="text" id="search-input" placeholder="Search users…" autocomplete="off">
      <div class="search-results-dropdown" id="search-dropdown"></div>
    </div>
    <div class="navbar-actions">
      ${user ? `
        <a href="/profile.html?id=${user.id}" class="btn btn-ghost btn-sm" id="nav-profile-btn">
          ${createAvatar(user.username, user.avatar_color, 'avatar-sm')}
          <span style="max-width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(user.username)}</span>
        </a>
        <button class="btn btn-ghost btn-sm" id="logout-btn" onclick="logout()">Logout</button>
      ` : `
        <a href="/index.html" class="btn btn-primary btn-sm">Sign In</a>
      `}
    </div>
  `;

  initSearch();
}

function logout() {
  clearAuth();
  window.location.href = '/index.html';
}
