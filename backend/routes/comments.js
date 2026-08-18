const express = require('express');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/posts/:id/comments
router.get('/posts/:id/comments', (req, res) => {
  const postId = parseInt(req.params.id);
  const comments = db.prepare(
    `SELECT c.*, u.username, u.avatar_color
     FROM comments c
     JOIN users u ON u.id = c.user_id
     WHERE c.post_id = ?
     ORDER BY c.created_at ASC`
  ).all(postId);
  res.json(comments);
});

// POST /api/posts/:id/comments
router.post('/posts/:id/comments', authenticateToken, (req, res) => {
  const postId = parseInt(req.params.id);
  const { content } = req.body;

  if (!content || content.trim().length === 0) {
    return res.status(400).json({ error: 'Comment content is required' });
  }

  if (content.length > 300) {
    return res.status(400).json({ error: 'Comment must be under 300 characters' });
  }

  const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(postId);
  if (!post) return res.status(404).json({ error: 'Post not found' });

  const result = db.prepare(
    'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)'
  ).run(postId, req.user.id, content.trim());

  const comment = db.prepare(
    `SELECT c.*, u.username, u.avatar_color
     FROM comments c JOIN users u ON u.id = c.user_id
     WHERE c.id = ?`
  ).get(result.lastInsertRowid);

  res.status(201).json(comment);
});

// DELETE /api/comments/:id
router.delete('/comments/:id', authenticateToken, (req, res) => {
  const commentId = parseInt(req.params.id);
  const comment = db.prepare('SELECT * FROM comments WHERE id = ?').get(commentId);

  if (!comment) return res.status(404).json({ error: 'Comment not found' });
  if (comment.user_id !== req.user.id) return res.status(403).json({ error: 'Not authorized' });

  db.prepare('DELETE FROM comments WHERE id = ?').run(commentId);
  res.json({ message: 'Comment deleted' });
});

module.exports = router;
