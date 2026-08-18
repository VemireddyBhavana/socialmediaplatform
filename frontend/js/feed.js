// Feed page logic

const currentUser = getCurrentUser();
let activeTab = 'global';
let isLoadingMore = false;
let currentPage = 1;
let hasMore = true;

document.addEventListener('DOMContentLoaded', () => {
  requireAuth();
  renderNavbar('feed');

  // Create post section
  renderCreatePost();

  // Feed tabs
  document.getElementById('tab-global').addEventListener('click', () => switchTab('global'));
  document.getElementById('tab-feed').addEventListener('click', () => switchTab('feed'));

  // Character counter
  const textarea = document.getElementById('post-content');
  const counter = document.getElementById('char-counter');
  if (textarea) {
    textarea.addEventListener('input', () => {
      const len = textarea.value.length;
      counter.textContent = `${len}/500`;
      counter.className = 'char-counter' + (len > 450 ? ' warning' : '') + (len > 490 ? ' danger' : '');
    });
  }

  // Submit post
  document.getElementById('post-submit-btn').addEventListener('click', submitPost);

  // Load initial feed
  loadFeed(true);

  // Infinite scroll
  window.addEventListener('scroll', () => {
    if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 300) {
      if (!isLoadingMore && hasMore) loadFeed(false);
    }
  });
});

function renderCreatePost() {
  if (!currentUser) return;
  const wrapper = document.getElementById('create-post-wrapper');
  if (!wrapper) return;
  wrapper.innerHTML = `
    <div class="card create-post">
      <div class="create-post-header">
        ${createAvatar(currentUser.username, currentUser.avatar_color)}
        <span style="font-weight:600;color:var(--text-secondary)">What's on your mind, ${escapeHtml(currentUser.username)}?</span>
      </div>
      <textarea id="post-content" placeholder="Share something with the world…" maxlength="500"></textarea>
      <div class="create-post-footer">
        <span class="char-counter" id="char-counter">0/500</span>
        <button class="btn btn-primary btn-sm" id="post-submit-btn">✦ Post</button>
      </div>
    </div>
  `;
}

function switchTab(tab) {
  activeTab = tab;
  currentPage = 1;
  hasMore = true;
  document.getElementById('tab-global').classList.toggle('active', tab === 'global');
  document.getElementById('tab-feed').classList.toggle('active', tab === 'feed');
  document.getElementById('posts-container').innerHTML = '';
  loadFeed(true);
}

async function loadFeed(reset = false) {
  if (isLoadingMore) return;
  isLoadingMore = true;

  if (reset) {
    currentPage = 1;
    hasMore = true;
    document.getElementById('posts-container').innerHTML = '';
  }

  const loadingEl = document.getElementById('feed-loading');
  if (loadingEl) loadingEl.style.display = 'block';

  try {
    let endpoint;
    if (activeTab === 'feed') {
      endpoint = `/posts/feed?page=${currentPage}`;
    } else {
      endpoint = `/posts/global?page=${currentPage}&currentUserId=${currentUser?.id || ''}`;
    }

    const posts = await apiFetch(endpoint);

    if (loadingEl) loadingEl.style.display = 'none';

    const container = document.getElementById('posts-container');

    if (posts.length === 0 && currentPage === 1) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">${activeTab === 'feed' ? '👥' : '🌎'}</div>
          <h3>${activeTab === 'feed' ? 'Your feed is empty' : 'No posts yet'}</h3>
          <p>${activeTab === 'feed' ? 'Follow people to see their posts here' : 'Be the first to post something!'}</p>
        </div>
      `;
      hasMore = false;
      return;
    }

    if (posts.length < 20) hasMore = false;

    const html = posts.map(post => renderPost(post, currentUser, { showViewPost: false })).join('');
    container.insertAdjacentHTML('beforeend', html);
    currentPage++;
  } catch (err) {
    if (loadingEl) loadingEl.style.display = 'none';
    showToast('Failed to load posts', 'error');
  } finally {
    isLoadingMore = false;
  }
}

async function submitPost() {
  const textarea = document.getElementById('post-content');
  const btn = document.getElementById('post-submit-btn');
  const content = textarea.value.trim();

  if (!content) { showToast('Write something first!', 'error'); return; }

  btn.disabled = true;
  btn.textContent = 'Posting…';

  try {
    const post = await apiFetch('/posts', {
      method: 'POST',
      body: JSON.stringify({ content })
    });

    textarea.value = '';
    document.getElementById('char-counter').textContent = '0/500';

    const container = document.getElementById('posts-container');
    container.insertAdjacentHTML('afterbegin', renderPost(post, currentUser));
    showToast('Post shared! 🎉', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '✦ Post';
  }
}
