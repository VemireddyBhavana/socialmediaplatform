const express = require('express');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/users/search?q=
router.get('/search', (req, res) => {
  const { q } = req.query;
  if (!q || q.trim().length < 1) return res.json([]);

  const users = db.prepare(
    `SELECT id, username, bio, avatar_color FROM users
     WHERE username LIKE ? LIMIT 10`
  ).all(`%${q.trim()}%`);

  res.json(users);
});

// GET /api/users/:id — profile with stats
router.get('/:id', (req, res) => {
  const userId = parseInt(req.params.id);
  const user = db.prepare(
    'SELECT id, username, email, bio, avatar_color, created_at FROM users WHERE id = ?'
  ).get(userId);

  if (!user) return res.status(404).json({ error: 'User not found' });

  const postCount = db.prepare('SELECT COUNT(*) as count FROM posts WHERE user_id = ?').get(userId).count;
  const followerCount = db.prepare('SELECT COUNT(*) as count FROM follows WHERE following_id = ?').get(userId).count;
  const followingCount = db.prepare('SELECT COUNT(*) as count FROM follows WHERE follower_id = ?').get(userId).count;

  res.json({ ...user, postCount, followerCount, followingCount });
});

// PUT /api/users/:id — update bio
router.put('/:id', authenticateToken, (req, res) => {
  const userId = parseInt(req.params.id);

  if (req.user.id !== userId) {
    return res.status(403).json({ error: 'You can only edit your own profile' });
  }

  const { bio } = req.body;
  db.prepare('UPDATE users SET bio = ? WHERE id = ?').run(bio || '', userId);

  const user = db.prepare(
    'SELECT id, username, email, bio, avatar_color, created_at FROM users WHERE id = ?'
  ).get(userId);

  res.json(user);
});

// GET /api/users/:id/followers
router.get('/:id/followers', (req, res) => {
  const userId = parseInt(req.params.id);
  const followers = db.prepare(
    `SELECT u.id, u.username, u.bio, u.avatar_color
     FROM follows f JOIN users u ON u.id = f.follower_id
     WHERE f.following_id = ?
     ORDER BY f.created_at DESC`
  ).all(userId);
  res.json(followers);
});

// GET /api/users/:id/following
router.get('/:id/following', (req, res) => {
  const userId = parseInt(req.params.id);
  const following = db.prepare(
    `SELECT u.id, u.username, u.bio, u.avatar_color
     FROM follows f JOIN users u ON u.id = f.following_id
     WHERE f.follower_id = ?
     ORDER BY f.created_at DESC`
  ).all(userId);
  res.json(following);
});

// GET /api/users/:id/posts
router.get('/:id/posts', (req, res) => {
  const userId = parseInt(req.params.id);
  const currentUserId = req.query.currentUserId ? parseInt(req.query.currentUserId) : null;

  const posts = db.prepare(
    `SELECT p.*, u.username, u.avatar_color,
       COUNT(DISTINCT l.id) as like_count,
       COUNT(DISTINCT c.id) as comment_count
     FROM posts p
     JOIN users u ON u.id = p.user_id
     LEFT JOIN likes l ON l.post_id = p.id
     LEFT JOIN comments c ON c.post_id = p.id
     WHERE p.user_id = ?
     GROUP BY p.id
     ORDER BY p.created_at DESC`
  ).all(userId);

  // Add liked_by_me
  const enriched = posts.map(post => {
    const liked = currentUserId
      ? db.prepare('SELECT id FROM likes WHERE post_id = ? AND user_id = ?').get(post.id, currentUserId)
      : null;
    return { ...post, liked_by_me: !!liked };
  });

  res.json(enriched);
});

module.exports = router;
