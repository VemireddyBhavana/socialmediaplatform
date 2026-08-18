const express = require('express');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/follows/:id — follow a user
router.post('/:id', authenticateToken, (req, res) => {
  const followingId = parseInt(req.params.id);
  const followerId = req.user.id;

  if (followerId === followingId) {
    return res.status(400).json({ error: 'You cannot follow yourself' });
  }

  const targetUser = db.prepare('SELECT id FROM users WHERE id = ?').get(followingId);
  if (!targetUser) return res.status(404).json({ error: 'User not found' });

  try {
    db.prepare('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)').run(followerId, followingId);
    const followerCount = db.prepare('SELECT COUNT(*) as count FROM follows WHERE following_id = ?').get(followingId).count;
    res.json({ following: true, follower_count: followerCount });
  } catch (e) {
    res.status(409).json({ error: 'Already following' });
  }
});

// DELETE /api/follows/:id — unfollow a user
router.delete('/:id', authenticateToken, (req, res) => {
  const followingId = parseInt(req.params.id);
  const followerId = req.user.id;

  db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(followerId, followingId);
  const followerCount = db.prepare('SELECT COUNT(*) as count FROM follows WHERE following_id = ?').get(followingId).count;
  res.json({ following: false, follower_count: followerCount });
});

// GET /api/follows/check/:id — check if current user follows target
router.get('/check/:id', authenticateToken, (req, res) => {
  const followingId = parseInt(req.params.id);
  const followerId = req.user.id;

  const follow = db.prepare(
    'SELECT id FROM follows WHERE follower_id = ? AND following_id = ?'
  ).get(followerId, followingId);

  res.json({ following: !!follow });
});

module.exports = router;
