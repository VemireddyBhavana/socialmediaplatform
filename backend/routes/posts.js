const express = require('express');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Helper: enrich post with like/comment counts and liked_by_me
function enrichPost(post, currentUserId) {
  const liked = currentUserId
    ? db.prepare('SELECT id FROM likes WHERE post_id = ? AND user_id = ?').get(post.id, currentUserId)
    : null;
  return { ...post, liked_by_me: !!liked };
}

// GET /api/posts/global — all posts, newest first
router.get('/global', (req, res) => {
  const currentUserId = req.query.currentUserId ? parseInt(req.query.currentUserId) : null;
  const page = parseInt(req.query.page) || 1;
  const limit = 20;
  const offset = (page - 1) * limit;

  const posts = db.prepare(
    `SELECT p.*, u.username, u.avatar_color,
       COUNT(DISTINCT l.id) as like_count,
       COUNT(DISTINCT c.id) as comment_count
     FROM posts p
     JOIN users u ON u.id = p.user_id
     LEFT JOIN likes l ON l.post_id = p.id
     LEFT JOIN comments c ON c.post_id = p.id
     GROUP BY p.id
     ORDER BY p.created_at DESC
     LIMIT ? OFFSET ?`
  ).all(limit, offset);

  res.json(posts.map(p => enrichPost(p, currentUserId)));
});

// GET /api/posts/feed — posts from followed users
router.get('/feed', authenticateToken, (req, res) => {
  const userId = req.user.id;
  const page = parseInt(req.query.page) || 1;
  const limit = 20;
  const offset = (page - 1) * limit;

  const posts = db.prepare(
    `SELECT p.*, u.username, u.avatar_color,
       COUNT(DISTINCT l.id) as like_count,
       COUNT(DISTINCT c.id) as comment_count
     FROM posts p
     JOIN users u ON u.id = p.user_id
     LEFT JOIN likes l ON l.post_id = p.id
     LEFT JOIN comments c ON c.post_id = p.id
     WHERE p.user_id IN (
       SELECT following_id FROM follows WHERE follower_id = ?
     ) OR p.user_id = ?
     GROUP BY p.id
     ORDER BY p.created_at DESC
     LIMIT ? OFFSET ?`
  ).all(userId, userId, limit, offset);

  res.json(posts.map(p => enrichPost(p, userId)));
});

// GET /api/posts/:id — single post
router.get('/:id', (req, res) => {
  const postId = parseInt(req.params.id);
  const currentUserId = req.query.currentUserId ? parseInt(req.query.currentUserId) : null;

  const post = db.prepare(
    `SELECT p.*, u.username, u.avatar_color,
       COUNT(DISTINCT l.id) as like_count,
       COUNT(DISTINCT c.id) as comment_count
     FROM posts p
     JOIN users u ON u.id = p.user_id
     LEFT JOIN likes l ON l.post_id = p.id
     LEFT JOIN comments c ON c.post_id = p.id
     WHERE p.id = ?
     GROUP BY p.id`
  ).get(postId);

  if (!post) return res.status(404).json({ error: 'Post not found' });

  res.json(enrichPost(post, currentUserId));
});

// POST /api/posts — create post
router.post('/', authenticateToken, (req, res) => {
  const { content } = req.body;

  if (!content || content.trim().length === 0) {
    return res.status(400).json({ error: 'Content is required' });
  }

  if (content.length > 500) {
    return res.status(400).json({ error: 'Post content must be under 500 characters' });
  }

  const result = db.prepare(
    'INSERT INTO posts (user_id, content) VALUES (?, ?)'
  ).run(req.user.id, content.trim());

  const post = db.prepare(
    `SELECT p.*, u.username, u.avatar_color,
       0 as like_count, 0 as comment_count
     FROM posts p
     JOIN users u ON u.id = p.user_id
     WHERE p.id = ?`
  ).get(result.lastInsertRowid);

  res.status(201).json({ ...post, liked_by_me: false });
});

// DELETE /api/posts/:id
router.delete('/:id', authenticateToken, (req, res) => {
  const postId = parseInt(req.params.id);
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(postId);

  if (!post) return res.status(404).json({ error: 'Post not found' });
  if (post.user_id !== req.user.id) return res.status(403).json({ error: 'Not authorized' });

  db.prepare('DELETE FROM posts WHERE id = ?').run(postId);
  res.json({ message: 'Post deleted' });
});

// POST /api/posts/:id/like
router.post('/:id/like', authenticateToken, (req, res) => {
  const postId = parseInt(req.params.id);
  const userId = req.user.id;

  const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(postId);
  if (!post) return res.status(404).json({ error: 'Post not found' });

  try {
    db.prepare('INSERT INTO likes (post_id, user_id) VALUES (?, ?)').run(postId, userId);
    const count = db.prepare('SELECT COUNT(*) as count FROM likes WHERE post_id = ?').get(postId).count;
    res.json({ liked: true, like_count: count });
  } catch (e) {
    res.status(409).json({ error: 'Already liked' });
  }
});

// DELETE /api/posts/:id/like
router.delete('/:id/like', authenticateToken, (req, res) => {
  const postId = parseInt(req.params.id);
  const userId = req.user.id;

  db.prepare('DELETE FROM likes WHERE post_id = ? AND user_id = ?').run(postId, userId);
  const count = db.prepare('SELECT COUNT(*) as count FROM likes WHERE post_id = ?').get(postId).count;
  res.json({ liked: false, like_count: count });
});

module.exports = router;
