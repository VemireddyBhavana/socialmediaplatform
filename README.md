# ✦ Vibe — Mini Social Media Platform

A modern, full-stack social media application built with Node.js, Express, SQLite (via pure-WASM `sql.js`), and Vanilla HTML/CSS/JavaScript.

![Vibe Social Media App](https://img.shields.io/badge/Status-Complete-brightgreen)
![Tech Stack](https://img.shields.io/badge/Stack-Express%20%7C%20SQLite%20%7C%20Vanilla%20JS-indigo)

---

## ✨ Features

- **🔐 Authentication & Security**
  - User registration and login
  - Passwords hashed using `bcryptjs`
  - Stateless authentication via JWT (JSON Web Tokens) stored in `localStorage`

- **👤 User Profiles**
  - Customizable profile with colored avatars and join date
  - In-place bio editing
  - Real-time stat counters: post count, followers count, and following count
  - Followers and Following interactive list modals

- **📝 Posts & Feed**
  - Post creation with maximum 500-character limit and character counter
  - Dual Feed views:
    - **Global Feed**: Displays all posts from all users (newest first)
    - **Following Feed**: Filtered feed showing only posts from users you follow
  - Infinite scroll loading for seamless browsing

- **💬 Comments & Engagement**
  - Dedicated post detail page for deep threads
  - Real-time comment count updates
  - Add and delete own comments

- **❤️ Like System**
  - Instant like/unlike toggling on posts
  - Micro-animations (pulsing heart) on engagement

- **➕ Follow System**
  - Follow and unfollow other users directly from profiles
  - Instant update of follower stats across sessions

- **🔍 Search**
  - Real-time user autocomplete search bar in the navbar

---

## 🛠️ Technology Stack

- **Backend**: Express.js (Node.js REST API)
- **Database**: SQLite via `sql.js` (WebAssembly-based SQLite, zero-config, native build-tool independent)
- **Frontend**: Vanilla HTML5, CSS3 (Glassmorphic dark design system with CSS custom properties), JavaScript (ES6 Modules & Fetch API)

---

## 📁 Project Architecture

```
socialmediaplatform/
├── backend/
│   ├── server.js              # Express application entry point & route mounting
│   ├── db.js                  # sql.js WebAssembly SQLite wrapper & schema setup
│   ├── middleware/
│   │   └── auth.js            # JWT verification middleware
│   ├── routes/
│   │   ├── auth.js            # User registration & login endpoints
│   │   ├── users.js           # User profiles, search, bio update & user posts
│   │   ├── posts.js           # Feed generation, post CRUD & like endpoints
│   │   ├── comments.js        # Post comment CRUD endpoints
│   │   └── follows.js         # Follow/unfollow management
│   └── package.json
│
└── frontend/
    ├── index.html             # Landing & authentication page (Login / Register)
    ├── feed.html              # Main feed dashboard (Global & Following tabs)
    ├── profile.html           # User profile & stats dashboard
    ├── post.html              # Single post thread & comment section
    ├── css/
    │   └── styles.css         # Global design system & theme rules
    └── js/
        ├── api.js             # Shared fetch helper, auth storage & UI components
        ├── auth.js            # Auth page forms logic
        ├── feed.js            # Feed rendering & post submission logic
        ├── profile.js         # Profile management & follower modal logic
        └── post.js            # Post detail & comments thread logic
```

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- `npm` (bundled with Node.js)

### Installation & Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/VemireddyBhavana/socialmediaplatform.git
   cd socialmediaplatform
   ```

2. **Install backend dependencies:**
   ```bash
   cd backend
   npm install
   ```

3. **Start the server:**
   ```bash
   npm start
   ```
   Or for production node run:
   ```bash
   node server.js
   ```

4. **Access the Application:**
   Open your browser and navigate to `http://localhost:3000`.

---

## 📡 API Reference

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `POST` | `/api/auth/register` | Register a new user | No |
| `POST` | `/api/auth/login` | Authenticate user & receive JWT | No |
| `GET` | `/api/users/search?q=` | Search users by username | No |
| `GET` | `/api/users/:id` | Get user profile & engagement stats | No |
| `PUT` | `/api/users/:id` | Update current user's bio | Yes |
| `GET` | `/api/users/:id/followers` | List user's followers | No |
| `GET` | `/api/users/:id/following` | List users followed by user | No |
| `GET` | `/api/users/:id/posts` | Get all posts created by user | No |
| `GET` | `/api/posts/global` | Get all posts (global feed) | No |
| `GET` | `/api/posts/feed` | Get posts from followed users | Yes |
| `POST` | `/api/posts` | Create a new post | Yes |
| `DELETE` | `/api/posts/:id` | Delete own post | Yes |
| `POST` | `/api/posts/:id/like` | Like a post | Yes |
| `DELETE` | `/api/posts/:id/like` | Unlike a post | Yes |
| `GET` | `/api/posts/:id/comments` | Get comments for a post | No |
| `POST` | `/api/posts/:id/comments` | Add a comment to a post | Yes |
| `DELETE` | `/api/comments/:id` | Delete own comment | Yes |
| `POST` | `/api/follows/:id` | Follow a user | Yes |
| `DELETE` | `/api/follows/:id` | Unfollow a user | Yes |
| `GET` | `/api/follows/check/:id` | Check follow status | Yes |

---

## 📄 License

This project is open source under the MIT License.
