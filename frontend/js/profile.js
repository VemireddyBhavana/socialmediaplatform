// Profile page logic

const currentUser = getCurrentUser();
const params = new URLSearchParams(window.location.search);
const profileId = parseInt(params.get('id'));

let profileUser = null;
let isFollowing = false;
let editingBio = false;

document.addEventListener('DOMContentLoaded', async () => {
  if (!profileId) { window.location.href = '/feed.html'; return; }

  renderNavbar('profile');
  await loadProfile();
  await loadUserPosts();
});

async function loadProfile() {
  try {
    profileUser = await apiFetch(`/users/${profileId}`);
    const isOwnProfile = currentUser && currentUser.id === profileId;

    // Check follow status
    if (currentUser && !isOwnProfile) {
      try {
        const res = await apiFetch(`/follows/check/${profileId}`);
        isFollowing = res.following;
      } catch {}
    }

    renderProfileHeader(isOwnProfile);
  } catch (err) {
    document.getElementById('profile-container').innerHTML = `
      <div class="empty-state"><div class="empty-state-icon">😕</div><h3>User not found</h3></div>
    `;
  }
}

function renderProfileHeader(isOwnProfile) {
  const container = document.getElementById('profile-container');
  container.innerHTML = `
    <div class="profile-cover" id="profile-cover"></div>
    <div class="profile-info-wrapper">
      <div class="profile-top">
        <div class="profile-avatar-wrapper">
          ${createAvatar(profileUser.username, profileUser.avatar_color, 'avatar avatar-xl profile-avatar')}
        </div>
        <div style="padding-top:var(--space-md)">
          ${isOwnProfile
            ? `<button class="btn btn-secondary btn-sm" id="edit-bio-btn" onclick="toggleEditBio()">✏️ Edit Bio</button>`
            : currentUser
              ? `<button class="btn ${isFollowing ? 'btn-secondary' : 'btn-primary'} btn-sm" id="follow-btn" onclick="toggleFollow()">
                   ${isFollowing ? 'Unfollow' : '✦ Follow'}
                 </button>`
              : `<a href="/index.html" class="btn btn-primary btn-sm">Sign in to follow</a>`
          }
        </div>
      </div>

      <h2 class="profile-username">@${escapeHtml(profileUser.username)}</h2>

      <div id="bio-display">
        <p class="profile-bio">${profileUser.bio ? escapeHtml(profileUser.bio) : '<span style="color:var(--text-muted);font-style:italic">No bio yet</span>'}</p>
      </div>

      <div id="bio-edit" style="display:none">
        <textarea id="bio-textarea" class="form-input" style="height:80px;resize:none;margin-top:8px" maxlength="200"
          placeholder="Tell the world about yourself…">${escapeHtml(profileUser.bio || '')}</textarea>
        <div style="display:flex;gap:8px;margin-top:8px">
          <button class="btn btn-primary btn-sm" onclick="saveBio()">Save</button>
          <button class="btn btn-secondary btn-sm" onclick="toggleEditBio()">Cancel</button>
        </div>
      </div>

      <div class="profile-stats">
        <div class="profile-stat">
          <div class="profile-stat-number" id="stat-posts">${profileUser.postCount}</div>
          <div class="profile-stat-label">Posts</div>
        </div>
        <div class="profile-stat" onclick="showFollowModal('followers')" style="${currentUser ? '' : 'cursor:default'}">
          <div class="profile-stat-number" id="stat-followers">${profileUser.followerCount}</div>
          <div class="profile-stat-label">Followers</div>
        </div>
        <div class="profile-stat" onclick="showFollowModal('following')" style="${currentUser ? '' : 'cursor:default'}">
          <div class="profile-stat-number" id="stat-following">${profileUser.followingCount}</div>
          <div class="profile-stat-label">Following</div>
        </div>
      </div>

      <div style="margin-top:var(--space-sm);font-size:0.78rem;color:var(--text-muted)">
        Joined ${new Date(profileUser.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
      </div>
    </div>
  `;
}

async function toggleFollow() {
  if (!currentUser) return;
  const btn = document.getElementById('follow-btn');
  btn.disabled = true;

  try {
    let data;
    if (isFollowing) {
      data = await apiFetch(`/follows/${profileId}`, { method: 'DELETE' });
      isFollowing = false;
      btn.className = 'btn btn-secondary btn-sm';
      btn.textContent = '✦ Follow';
    } else {
      data = await apiFetch(`/follows/${profileId}`, { method: 'POST' });
      isFollowing = true;
      btn.className = 'btn btn-primary btn-sm';
      btn.textContent = 'Unfollow';
    }
    document.getElementById('stat-followers').textContent = data.follower_count;
    showToast(isFollowing ? `Following @${profileUser.username}` : `Unfollowed @${profileUser.username}`, 'info');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

function toggleEditBio() {
  editingBio = !editingBio;
  document.getElementById('bio-display').style.display = editingBio ? 'none' : 'block';
  document.getElementById('bio-edit').style.display = editingBio ? 'block' : 'none';
  if (editingBio) document.getElementById('bio-textarea').focus();
}

async function saveBio() {
  const bio = document.getElementById('bio-textarea').value.trim();
  try {
    const updated = await apiFetch(`/users/${profileId}`, {
      method: 'PUT',
      body: JSON.stringify({ bio })
    });
    profileUser.bio = updated.bio;
    // Update localStorage user if editing own profile
    const storedUser = getCurrentUser();
    if (storedUser && storedUser.id === profileId) {
      storedUser.bio = updated.bio;
      localStorage.setItem('sm_user', JSON.stringify(storedUser));
    }
    document.querySelector('#bio-display .profile-bio').innerHTML =
      bio ? escapeHtml(bio) : '<span style="color:var(--text-muted);font-style:italic">No bio yet</span>';
    toggleEditBio();
    showToast('Bio updated!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadUserPosts() {
  const container = document.getElementById('user-posts-container');
  container.innerHTML = '<div class="loading-spinner"></div>';

  try {
    const posts = await apiFetch(`/users/${profileId}/posts?currentUserId=${currentUser?.id || ''}`);
    if (!posts.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">✍️</div>
          <h3>No posts yet</h3>
          <p>When ${profileUser?.username || 'this user'} posts, they'll show up here.</p>
        </div>
      `;
      return;
    }
    container.innerHTML = posts.map(p => renderPost(p, currentUser)).join('');
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><p>Failed to load posts</p></div>`;
  }
}

// ─── Follow Modal ───
async function showFollowModal(type) {
  const modal = document.getElementById('follow-modal');
  const title = document.getElementById('follow-modal-title');
  const list = document.getElementById('follow-modal-list');

  title.textContent = type === 'followers' ? 'Followers' : 'Following';
  list.innerHTML = '<div class="loading-spinner"></div>';
  modal.classList.add('visible');

  try {
    const users = await apiFetch(`/users/${profileId}/${type}`);
    if (!users.length) {
      list.innerHTML = `<div class="empty-state" style="padding:32px"><p>No ${type} yet</p></div>`;
      return;
    }
    list.innerHTML = users.map(u => `
      <a href="/profile.html?id=${u.id}" class="user-list-item" onclick="document.getElementById('follow-modal').classList.remove('visible')">
        ${createAvatar(u.username, u.avatar_color)}
        <div class="user-list-info">
          <div class="user-list-username">@${escapeHtml(u.username)}</div>
          ${u.bio ? `<div class="user-list-bio">${escapeHtml(u.bio)}</div>` : ''}
        </div>
      </a>
    `).join('');
  } catch {
    list.innerHTML = `<div class="empty-state" style="padding:32px"><p>Failed to load</p></div>`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('follow-modal-overlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'follow-modal-overlay') {
      document.getElementById('follow-modal')?.classList.remove('visible');
    }
  });
});
