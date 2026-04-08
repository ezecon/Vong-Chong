# 👻 JinnChat — Full-Stack Anonymous Chat App

A complete anonymous stranger chat app built with Node.js, Socket.io, and vanilla HTML/CSS/JS.

---

## 📁 Project Structure

```
jinnchat-fullstack/
├── server/
│   └── index.js          ← Express + Socket.io server (matchmaking, rooms)
├── public/
│   ├── css/
│   │   └── style.css     ← Shared styles
│   ├── index.html        ← Homepage
│   ├── chat.html         ← Live chat page
│   ├── about.html        ← About page
│   ├── terms.html        ← Terms of Service
│   └── privacy.html      ← Privacy Policy
├── package.json
└── README.md
```

---

## 🚀 How to Run Locally

### 1. Install dependencies
```bash
npm install
```

### 2. Start the server
```bash
npm start
```

### 3. Open in browser
```
http://localhost:3000
```

---

## ⚙️ How It Works

| Feature | Tech |
|---|---|
| Real-time messaging | Socket.io WebSockets |
| Random matchmaking | In-memory queue (Node.js) |
| Anonymous sessions | UUID room IDs |
| Report submission | POST /api/report |
| Live stats | Socket.io broadcast |
| Static pages | Express static + routes |

### Matchmaking Flow
1. User opens `/chat` → browser connects via Socket.io
2. Server receives `find_chat` event
3. If queue is empty → user waits (`waiting` event)
4. When another user arrives → both get paired into a UUID room (`matched` event)
5. Messages sent via `message` event, routed only to the partner
6. Typing indicators sent via `typing` event
7. On disconnect/leave → partner is notified (`partner_left` event)

---

## 🌐 Deploy to Production

### Option A: Railway (easiest, free tier)
1. Push code to GitHub
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Set `npm start` as start command
4. Done — Railway gives you a public URL

### Option B: Render
1. Push to GitHub
2. New Web Service on [render.com](https://render.com)
3. Build command: `npm install`
4. Start command: `npm start`

### Option C: VPS (DigitalOcean / Linode)
```bash
# On your server:
git clone <your-repo>
cd jinnchat-fullstack
npm install
# Use PM2 to keep it running:
npm install -g pm2
pm2 start server/index.js --name jinnchat
pm2 save
```

### Environment Variables
| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Port the server listens on |

---

## 🔧 Customization

- **Change app name/theme**: Edit `public/css/style.css` CSS variables
- **Add message history**: Connect MongoDB/Redis in `server/index.js`
- **Add profanity filter**: Add a filter function in the `message` socket handler
- **Add interests matching**: Extend the queue with tags before pairing users

---

## 📦 Dependencies

- `express` — Web server
- `socket.io` — Real-time WebSocket communication
- `uuid` — Unique room IDs
- `helmet` — Security headers
- `cors` — Cross-origin support
- `express-rate-limit` — Abuse prevention

---

*Built as a JinnChat-style anonymous chat clone.*
