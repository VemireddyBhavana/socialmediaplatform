/**
 * db.js — sql.js (WebAssembly SQLite) wrapper
 * Mimics the better-sqlite3 synchronous API so all route files work unchanged.
 * No native compilation required.
 */
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'socialmedia.db');

/* ─── Statement wrapper ─── */
class Statement {
  constructor(wrapper, sql) {
    this._wrapper = wrapper; // BetterSQLiteCompat instance
    this._sql = sql;
  }

  // Normalise variadic args to a flat array for sql.js binding
  _params(args) {
    if (args.length === 0) return [];
    if (args.length === 1 && Array.isArray(args[0])) return args[0];
    return args;
  }

  run(...args) {
    const params = this._params(args);
    try {
      this._wrapper._sqljs.run(this._sql, params.length ? params : undefined);
    } catch (e) {
      // Re-throw so callers can catch UNIQUE violations etc.
      throw e;
    }
    const res = this._wrapper._sqljs.exec('SELECT last_insert_rowid() as id');
    const lastInsertRowid = res[0]?.values[0][0] ?? 0;
    this._wrapper._flush();
    return { lastInsertRowid };
  }

  get(...args) {
    const params = this._params(args);
    const stmt = this._wrapper._sqljs.prepare(this._sql);
    if (params.length) stmt.bind(params);
    let row;
    if (stmt.step()) row = stmt.getAsObject();
    stmt.free();
    return row;
  }

  all(...args) {
    const params = this._params(args);
    const stmt = this._wrapper._sqljs.prepare(this._sql);
    if (params.length) stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
  }
}

/* ─── Database wrapper ─── */
class BetterSQLiteCompat {
  constructor(sqljsDb) {
    this._sqljs = sqljsDb;
  }

  /** Run one or more SQL statements (no params, schema init) */
  exec(sql) {
    this._sqljs.run(sql);
    this._flush();
    return this;
  }

  /** Enable a PRAGMA (best-effort; some may be no-ops in WASM) */
  pragma(str) {
    try { this._sqljs.run(`PRAGMA ${str}`); } catch (_) {}
  }

  /** Return a Statement object (better-sqlite3 API) */
  prepare(sql) {
    return new Statement(this, sql);
  }

  /** Persist in-memory WASM db to disk */
  _flush() {
    const data = this._sqljs.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  }
}

/* ─── Schema ─── */
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    bio TEXT DEFAULT '',
    avatar_color TEXT DEFAULT '#6366f1',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS likes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(post_id, user_id),
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS follows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    follower_id INTEGER NOT NULL,
    following_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(follower_id, following_id),
    FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
  );
`;

/* ─── Async initialiser ─── */
let _db = null;

const ready = initSqlJs().then(SQL => {
  // Load existing DB file if present, otherwise start fresh
  const buf = fs.existsSync(DB_PATH) ? fs.readFileSync(DB_PATH) : null;
  const sqljsDb = new SQL.Database(buf || undefined);

  _db = new BetterSQLiteCompat(sqljsDb);

  // Enable foreign keys per connection
  _db._sqljs.run('PRAGMA foreign_keys = ON');

  // Apply schema (idempotent — uses CREATE TABLE IF NOT EXISTS)
  // sql.js exec() handles multi-statement strings
  sqljsDb.exec(SCHEMA);
  _db._flush();

  console.log('✅ Database ready:', DB_PATH);
  return _db;
});

/*
 * Exported object acts as a drop-in replacement for better-sqlite3's db object.
 * Routes call db.prepare(...).get/all/run(...) — these are forwarded to _db
 * once the server has awaited `ready`.
 */
module.exports = {
  ready,
  prepare: (sql) => _db.prepare(sql),
  exec:    (sql) => _db.exec(sql),
  pragma:  (str) => _db.pragma(str),
};
