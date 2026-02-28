import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { body, validationResult } from 'express-validator';
import { GoogleGenAI } from '@google/genai';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Parser from 'rss-parser';

// ─── Paths & env ───────────────────────────────────────────────────────────────
const __filename   = fileURLToPath(import.meta.url);
const __dirname    = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const PORT         = process.env.PORT || 3000;
const USERS_FILE   = path.join(__dirname, 'users.json');
const HISTORY_DIR  = path.join(__dirname, 'history');
const STATIC_DIR   = path.join(__dirname, '..');

// Ensure history directory exists
if (!fs.existsSync(HISTORY_DIR)) fs.mkdirSync(HISTORY_DIR, { recursive: true });

// ─── Validate required env vars at startup ─────────────────────────────────────
if (!process.env.GEMINI_API_KEY) {
  console.error('ERROR: GEMINI_API_KEY is not set. Add it to your .env file.');
  process.exit(1);
}
if (!process.env.JWT_SECRET) {
  console.error('ERROR: JWT_SECRET is not set. Add it to your .env file.');
  process.exit(1);
}

// ─── App setup ─────────────────────────────────────────────────────────────────
const app = express();

app.use(helmet({ contentSecurityPolicy: false })); // CSP off — allows Tailwind CDN
app.use(cors({ origin: `http://localhost:${PORT}`, credentials: true }));
app.use(express.json());
// Root redirect must be registered BEFORE static middleware so express.static
// doesn't serve index.html for "/" before the redirect route fires.
app.get('/', (_req, res) => res.redirect('/login.html'));
app.use(express.static(STATIC_DIR)); // serve HTML/CSS/JS from project root

// ─── Rate limiters ─────────────────────────────────────────────────────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many attempts. Please wait 15 minutes and try again.' },
});

const detectLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: { error: 'Rate limit exceeded. Please slow down.' },
});

// ─── User store helpers ────────────────────────────────────────────────────────
function readUsers() {
  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify([], null, 2));
  }
  return JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8'));
}

function writeUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

// ─── History store helpers ─────────────────────────────────────────────────────
function historyFile(username) {
  return path.join(HISTORY_DIR, `${username}.json`);
}

function readHistory(username) {
  const file = historyFile(username);
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, 'utf-8'));
}

function saveHistory(username, entry) {
  const entries = readHistory(username);
  entries.unshift(entry);           // newest first
  fs.writeFileSync(historyFile(username), JSON.stringify(entries.slice(0, 50), null, 2));
}

// ─── JWT middleware ────────────────────────────────────────────────────────────
function authenticateToken(req, res, next) {
  const auth  = req.headers['authorization'];
  const token = auth && auth.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required.' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(403).json({ error: 'Invalid or expired token. Please log in again.' });
  }
}

// ─── Routes ────────────────────────────────────────────────────────────────────

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// SIGN UP
app.post(
  '/auth/signup',
  authLimiter,
  [
    body('username')
      .trim()
      .custom((value) => {
        if (!value || value.length < 3 || value.length > 20) {
          throw new Error('Username must be 3–20 characters.');
        }
        if (!/^[a-zA-Z0-9]+$/.test(value)) {
          throw new Error('Username can only contain letters and numbers.');
        }
        return true;
      }),
    body('password')
      .isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { username, password } = req.body;
    const users = readUsers();

    if (users.find((u) => u.username === username)) {
      return res.status(409).json({ error: 'Username is already taken.' });
    }

    const hashed = await bcrypt.hash(password, 12);
    users.push({ username, password: hashed, createdAt: new Date().toISOString() });
    writeUsers(users);

    res.status(201).json({ message: 'Account created successfully.' });
  }
);

// LOGIN
app.post(
  '/auth/login',
  authLimiter,
  [
    body('username').trim().notEmpty().withMessage('Username is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { username, password } = req.body;
    const users = readUsers();
    const user  = users.find((u) => u.username === username);

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const token = jwt.sign({ username }, process.env.JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, username });
  }
);

// DETECT RUMOR (protected)
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

app.post(
  '/detect',
  authenticateToken,
  detectLimiter,
  [
    body('text')
      .trim()
      .isLength({ min: 1, max: 5000 })
      .withMessage('Text must be between 1 and 5000 characters.'),
    body('language')
      .optional()
      .isIn(['English', 'Hindi', 'Marathi'])
      .withMessage('Language must be English, Hindi, or Marathi.'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { text, language = 'English' } = req.body;

    // Current date so the model doesn't flag recent real events as "future/unverified"
    const today = new Date().toLocaleDateString('en-IN', {
      year: 'numeric', month: 'long', day: 'numeric',
    });

    const prompt = `You are a professional fact-checker and news analyst. Today's date is ${today}.

Language context: The user has selected "${language}" as their language. The text may be written in ${language}. Analyze accordingly.
Your "reason" field must always be written in English.

Your job is to read the text below and decide: is this a RUMOR / MISINFORMATION, or is it REAL / FACTUAL NEWS?

STRICT RULES:
1. Real, verifiable news — events covered by major newspapers, government announcements, historical facts, scientific consensus — must be marked as NOT a rumor (isRumor: false).
2. Mark isRumor: true ONLY when the text is clearly false, debunked, a conspiracy theory, dangerous medical misinformation, or an obvious fabrication (e.g. "aliens landed", "bleach cures cancer").
3. Do NOT mark something as a rumor just because it is unverified or you are unsure. Default to isRumor: false with Low confidence when uncertain.
4. Viral forwards like "Forward this to 10 people" or "Share before deleted" are strong signals of misinformation.
5. Sensational headlines with no evidence ("Scientists SHOCKED", "Government HIDING") are likely rumors.
6. Do NOT penalise text just because it mentions recent dates (2024, 2025, 2026) — today is ${today} so these are PAST events.
7. IMPORTANT — Training cutoff awareness: Your training data has a cutoff date and you may be unaware of real events that happened recently (in 2025 or 2026). If a claim is about a recent event (death of a public figure, election result, natural disaster, political development) and you cannot confirm OR deny it from your training data, you MUST default to isRumor: false with Low confidence. Do NOT treat "I don't know about this event" as proof it is false.

credibilityScore guide (include this in your response):
- 0–20: Almost certainly false / dangerous misinformation
- 21–40: Likely false or heavily misleading
- 41–60: Unverified / needs more evidence
- 61–80: Mostly credible but minor concerns
- 81–100: Highly credible / verified news

Respond with ONLY a JSON object — no markdown, no explanation outside JSON:
{"isRumor": true or false, "confidence": "High" or "Medium" or "Low", "credibilityScore": 0-100, "reason": "one or two sentences"}

TEXT TO ANALYSE:
---
${text}
---`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      // Support both SDK response shapes
      let raw =
        response.text ??
        response.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

      raw = raw.replace(/```json|```/g, '').trim();

      // Extract the first JSON object in case the model adds extra text
      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) throw new Error('No JSON found in model response');

      const result = JSON.parse(match[0]);

      // Auto-save to user history
      saveHistory(req.user.username, {
        text: text.slice(0, 200),   // store first 200 chars only
        isRumor:          result.isRumor,
        confidence:       result.confidence   || 'N/A',
        credibilityScore: result.credibilityScore ?? null,
        reason:           result.reason        || '',
        language,
        analyzedAt:       new Date().toISOString(),
      });

      res.json(result);
    } catch (err) {
      const msg = String(err.message || err);
      console.error('Detection error:', msg);

      // Try to parse Gemini API error envelope
      let apiErr = null;
      try { apiErr = JSON.parse(msg); } catch { /* not JSON */ }

      const code     = apiErr?.error?.code;
      const status   = apiErr?.error?.status;
      const reason   = apiErr?.error?.details?.[0]?.reason || '';
      const apiMsg   = apiErr?.error?.message || '';

      const isKeyError =
        code === 403 ||
        status === 'PERMISSION_DENIED' ||
        reason === 'API_KEY_INVALID' ||
        apiMsg.toLowerCase().includes('api key');

      if (isKeyError) {
        return res.status(500).json({
          error:
            'Gemini API key is invalid or revoked. Get a new key at https://aistudio.google.com/app/apikey and update GEMINI_API_KEY in your .env file.',
        });
      }
      if (code === 429 || status === 'RESOURCE_EXHAUSTED') {
        return res.status(429).json({
          error: 'Gemini API daily quota reached (free tier: 20 requests/day for gemini-2.5-flash). The quota resets at midnight Pacific Time. Try again tomorrow, or upgrade your API plan at https://ai.google.dev/pricing',
        });
      }

      res.status(500).json({ error: 'AI processing failed. Please try again.' });
    }
  }
);

// ─── Latest News (RSS feeds, 10-min cache, protected) ─────────────────────────
const rssParser  = new Parser({ timeout: 8000 });
let   newsCache  = { articles: null, fetchedAt: 0 };
const NEWS_TTL   = 10 * 60 * 1000; // 10 minutes

const RSS_FEEDS = [
  { url: 'https://feeds.bbci.co.uk/news/world/rss.xml',              source: 'BBC World'      },
  { url: 'https://feeds.bbci.co.uk/news/technology/rss.xml',         source: 'BBC Technology' },
  { url: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms', source: 'Times of India' },
  { url: 'https://feeds.feedburner.com/ndtvnews-top-stories',         source: 'NDTV'           },
];

app.get('/news', authenticateToken, async (_req, res) => {
  // Serve from cache if still fresh
  if (newsCache.articles && Date.now() - newsCache.fetchedAt < NEWS_TTL) {
    return res.json(newsCache.articles);
  }

  const results = await Promise.allSettled(
    RSS_FEEDS.map((f) => rssParser.parseURL(f.url).then((feed) => ({ feed, source: f.source })))
  );

  const articles = [];
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    const { feed, source } = r.value;
    for (const item of feed.items.slice(0, 5)) {
      const description = (item.contentSnippet || item.summary || '').replace(/<[^>]*>/g, '').trim();
      articles.push({
        title:       (item.title || '').trim(),
        description: description.length > 160 ? description.slice(0, 157) + '…' : description,
        source,
        link:        item.link || '',
        publishedAt: item.pubDate || item.isoDate || '',
      });
    }
  }

  if (articles.length === 0) {
    return res.status(503).json({ error: 'Could not fetch news right now. Try again in a moment.' });
  }

  // Shuffle so different feeds mix together, keep top 12
  articles.sort(() => Math.random() - 0.5);
  const top = articles.slice(0, 12);

  newsCache = { articles: top, fetchedAt: Date.now() };
  res.json(top);
});

// ─── Analysis History (protected) ─────────────────────────────────────────────

// GET  /history  — return user's last 50 analyses
app.get('/history', authenticateToken, (req, res) => {
  res.json(readHistory(req.user.username));
});

// DELETE /history — clear user's history
app.delete('/history', authenticateToken, (req, res) => {
  const file = historyFile(req.user.username);
  if (fs.existsSync(file)) fs.writeFileSync(file, '[]');
  res.json({ message: 'History cleared.' });
});

// ─── Global error handler (catches JSON parse errors + unhandled exceptions) ───
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON in request body.' });
  }
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'An unexpected error occurred.' });
});

// ─── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`RumorSense AI running → http://localhost:${PORT}`);
  console.log('Press Ctrl+C to stop.');
});
