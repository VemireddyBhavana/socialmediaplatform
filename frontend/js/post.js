// Post detail page logic

const currentUser = getCurrentUser();
const params = new URLSearchParams(window.location.search);
const postId = parseInt(params.get('id'));

document.addEventListener('DOMContentLoaded', async () => {
  if (!postId) { window.location.href = '/feed.html'; return; }

  renderNavbar('post');
  await loadPost();
  await loadComments();
});

async function loadPost() {
  const container = document.getElementById('post-detail-container');
  container.innerHTML = '<div class="loading-spinner"></div>';

  try {
    const post = await apiFetch(`/posts/${postId}?currentUserId=${currentUser?.id || ''}`);
    container.innerHTML = renderPost(post, currentUser);
  } catch (err) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">😕</div>
        <h3>Post not found</h3>
        <p>This post may have been deleted.</p>
        <a href="/feed.html" class="btn btn-primary btn-sm" style="margin-top:16px">← Back to Feed</a>
      </div>
    `;
  }
}

async function loadComments() {
  const container = document.getElementById('comments-container');
  container.innerHTML = '<div class="loading-spinner"></div>';

  try {
    const comments = await apiFetch(`/posts/${postId}/comments`);

    const header = `<div class="section-title">💬 Comments (${comments.length})</div>`;

    const commentsList = comments.length === 0
      ? `<div class="empty-state" style="padding:32px 0">
           <div class="empty-state-icon">💬</div>
           <h3>No comments yet</h3>
           <p>Be the first to comment!</p>
         </div>`
      : comments.map(renderComment).join('');

    const addCommentForm = currentUser ? `
      <div class="add-comment" style="margin-top:var(--space-md)">
        ${createAvatar(currentUser.username, currentUser.avatar_color, 'avatar-sm')}
        <div style="flex:1">
          <textarea id="comment-input" placeholder="Write a comment…" maxlength="300" rows="2"></textarea>
          <div style="display:flex;justify-content:flex-end;margin-top:6px">
            <button class="btn btn-primary btn-sm" id="comment-submit-btn" onclick="submitComment()">Post Comment</button>
          </div>
        </div>
      </div>
    ` : `<p style="color:var(--text-muted);font-size:0.875rem;margin-top:var(--space-md)">
           <a href="/index.html" style="color:var(--text-accent)">Sign in</a> to comment
         </p>`;

    container.innerHTML = header + `<div id="comments-list">${commentsList}</div>` + addCommentForm;
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><p>Failed to load comments</p></div>`;
  }
}

function renderComment(comment) {
  const isOwner = currentUser && currentUser.id === comment.user_id;
  return `
    <div class="card comment-card" data-comment-id="${comment.id}">
      <a href="/profile.html?id=${comment.user_id}" style="display:flex">
        ${createAvatar(comment.username, comment.avatar_color, 'avatar-sm')}
      </a>
      <div class="comment-body">
        <a href="/profile.html?id=${comment.user_id}" class="comment-author">@${escapeHtml(comment.username)}</a>
        <div class="comment-content">${escapeHtml(comment.content)}</div>
        <div class="comment-time">${relativeTime(comment.created_at)}</div>
      </div>
      ${isOwner
        ? `<button class="comment-delete-btn" onclick="deleteComment(${comment.id})" title="Delete">✕</button>`
        : ''}
    </div>
  `;
}

async function submitComment() {
  const input = document.getElementById('comment-input');
  const btn = document.getElementById('comment-submit-btn');
  const content = input.value.trim();

  if (!content) { showToast('Write something first!', 'error'); return; }

  btn.disabled = true;
  btn.textContent = 'Posting…';

  try {
    const comment = await apiFetch(`/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content })
    });

    input.value = '';

    const list = document.getElementById('comments-list');
    // Remove empty state if present
    const emptyState = list.querySelector('.empty-state');
    if (emptyState) emptyState.remove();

    list.insertAdjacentHTML('beforeend', renderComment(comment));
    list.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    // Update comment count header
    const header = document.querySelector('.section-title');
    if (header) {
      const currentCount = list.querySelectorAll('[data-comment-id]').length;
      header.textContent = `💬 Comments (${currentCount})`;
    }

    // Update count on post card
    const postCommentBtn = document.querySelector('.comment-btn span:last-child');
    if (postCommentBtn) {
      const count = parseInt(postCommentBtn.textContent) + 1;
      postCommentBtn.textContent = count;
    }

    showToast('Comment posted!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Post Comment';
  }
}

async function deleteComment(commentId) {
  try {
    await apiFetch(`/comments/${commentId}`, { method: 'DELETE' });
    const card = document.querySelector(`[data-comment-id="${commentId}"]`);
    if (card) {
      card.style.opacity = '0';
      card.style.transition = 'opacity 0.2s ease';
      setTimeout(() => card.remove(), 200);
    }
    showToast('Comment deleted', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}
