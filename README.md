# RumorSense AI

An AI-powered web application for detecting rumors and misinformation using Google Gemini. Built as a final-year B.Sc IT project by **Aaditi Sawant**.

---

## Features

- AI-powered rumor and misinformation detection (Google Gemini 2.5 Flash)
- Secure user authentication with hashed passwords and JWT tokens
- Rate limiting to prevent API abuse
- Input validation on all endpoints
- Security headers (Helmet.js)
- Clean, responsive pink-themed UI (Tailwind CSS)

---

## Prerequisites

Make sure you have the following installed:

- [Node.js](https://nodejs.org/) **v18 or higher**
- npm (comes with Node.js)

---

## Local Setup

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd final-year-project
```

### 2. Install dependencies

```bash
npm install
```

### 3. Create your environment file

Copy the example env file and fill in your values:

```bash
cp .env.example .env
```

Open `.env` and set:

```env
GEMINI_API_KEY=your_google_gemini_api_key_here
JWT_SECRET=any_long_random_string_here
PORT=3000
```

- **GEMINI_API_KEY** — Get a free key at [Google AI Studio](https://aistudio.google.com/app/apikey)
- **JWT_SECRET** — Any long random string (e.g. `mySuperSecretKey123!@#`). Keep this private.
- **PORT** — Leave as `3000` unless that port is taken.

### 4. Start the server

```bash
npm start
```

You should see:

```
RumorSense AI running → http://localhost:3000
Press Ctrl+C to stop.
```

### 5. Open the app

Visit **[http://localhost:3000](http://localhost:3000)** in your browser.

You'll be redirected to the **Login** page. Create a new account, then log in.

---

## Development Mode (auto-restart on file changes)

```bash
npm run dev
```

> Requires `nodemon` — it is included as a dev dependency and installed automatically.

---

## Project Structure

```
final-year-project/
├── server/
│   ├── server.js        # Express backend (API + auth + static file serving)
│   └── users.json       # File-based user store (auto-created, git-ignored)
├── js/
│   ├── index.js         # Main app logic (rumor detection, auth guard, logout)
│   └── login.js         # Login/signup logic (calls backend API)
├── css/
│   ├── index.css        # Main app styles (pink/cream theme)
│   └── login.css        # Login page styles
├── index.html           # Main application page
├── login.html           # Authentication page
├── .env                 # Environment variables (git-ignored, create manually)
├── .env.example         # Template for .env
├── package.json         # Project metadata and dependencies
└── README.md            # This file
```

---

## API Endpoints

| Method | Endpoint        | Auth Required | Description                        |
|--------|-----------------|---------------|------------------------------------|
| GET    | `/health`       | No            | Server health check                |
| POST   | `/auth/signup`  | No            | Create a new account               |
| POST   | `/auth/login`   | No            | Login and receive a JWT token      |
| POST   | `/detect`       | Yes (JWT)     | Analyze text for rumors using AI   |

### POST `/auth/signup`
```json
// Request body
{ "username": "john", "password": "secret123" }

// Success 201
{ "message": "Account created successfully." }

// Error 400 / 409
{ "error": "Username is already taken." }
```

### POST `/auth/login`
```json
// Request body
{ "username": "john", "password": "secret123" }

// Success 200
{ "token": "<jwt>", "username": "john" }

// Error 401
{ "error": "Invalid username or password." }
```

### POST `/detect`
```json
// Headers
Authorization: Bearer <jwt>

// Request body
{ "text": "The moon is made of cheese." }

// Success 200
{
  "isRumor": true,
  "confidence": "High",
  "reason": "This is a well-known false statement..."
}
```

---

## Technologies Used

| Layer      | Technology                          |
|------------|-------------------------------------|
| Backend    | Node.js, Express.js v5              |
| AI         | Google Gemini 2.5 Flash             |
| Auth       | JWT (jsonwebtoken), bcryptjs        |
| Security   | Helmet, express-rate-limit, express-validator |
| Frontend   | HTML5, Vanilla JavaScript, Tailwind CSS |
| Storage    | JSON file (users.json)              |

---

## Security Notes

- Passwords are hashed using **bcrypt** (12 salt rounds) — never stored in plain text
- Sessions use **JWT tokens** that expire after 24 hours
- All API endpoints are **rate-limited** (10 auth requests / 50 detect requests per 15 min)
- **Helmet.js** sets secure HTTP headers
- The `.env` file and `users.json` are excluded from git via `.gitignore`

---

## Common Issues

**Server won't start:**
- Make sure Node.js v18+ is installed: `node --version`
- Make sure `.env` exists with a valid `GEMINI_API_KEY`

**"Cannot reach server" on login page:**
- The server must be running before you open the browser
- Start it with `npm start` first, then visit `http://localhost:3000`

**Rate limit hit:**
- You've made too many requests. Wait 15 minutes and try again.

---

## Author

**Aaditi Sawant** — B.Sc IT Student
