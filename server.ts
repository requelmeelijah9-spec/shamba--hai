import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral 32-byte key fallback when JWT_SECRET is not provided in environment
const JWT_SECRET = process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
  ? process.env.JWT_SECRET.trim()
  : crypto.randomBytes(32).toString('hex');

const DB_PATH = path.resolve(__dirname, 'shamba_hai.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    identifier TEXT NOT NULL UNIQUE,
    region TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS plots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    crop_type TEXT NOT NULL,
    soil_type TEXT NOT NULL,
    acreage REAL NOT NULL,
    region TEXT NOT NULL,
    planting_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS observations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plot_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    recorded_at TEXT NOT NULL,
    growth_stage TEXT NOT NULL,
    soil_moisture_pct REAL NOT NULL,
    rainfall_mm REAL NOT NULL,
    input_applied TEXT NOT NULL,
    notes TEXT NOT NULL,
    latitude REAL,
    longitude REAL,
    image_sha256 TEXT NOT NULL,
    prev_hash TEXT NOT NULL,
    record_hash TEXT NOT NULL,
    attestation_sig TEXT NOT NULL,
    FOREIGN KEY (plot_id) REFERENCES plots(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS advisories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plot_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    anchored_hash TEXT NOT NULL,
    health_status TEXT NOT NULL,
    summary TEXT NOT NULL,
    irrigation_guidance TEXT NOT NULL,
    soil_nutrition TEXT NOT NULL,
    pest_watch TEXT NOT NULL,
    action_plan_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (plot_id) REFERENCES plots(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

interface AuthUser {
  id: number;
  full_name: string;
  identifier: string;
  region: string;
}

interface AuthedRequest extends Request {
  user?: AuthUser;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/') + pad;
  return Buffer.from(b64, 'base64').toString('utf8');
}

function signJwt(payload: Record<string, unknown>, ttlSeconds = 60 * 60 * 24): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(JSON.stringify({ ...payload, iat: now, exp: now + ttlSeconds }));
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest()
  );
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest()
  );
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const decoded = JSON.parse(base64UrlDecode(body)) as Record<string, unknown>;
    if (typeof decoded.exp !== 'number' || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function canonicalObservationPayload(obs: {
  plot_id: number;
  user_id: number;
  recorded_at: string;
  growth_stage: string;
  soil_moisture_pct: number;
  rainfall_mm: number;
  input_applied: string;
  notes: string;
  latitude: number | null;
  longitude: number | null;
  image_sha256: string;
}): string {
  return JSON.stringify({
    plot_id: obs.plot_id,
    user_id: obs.user_id,
    recorded_at: obs.recorded_at,
    growth_stage: obs.growth_stage,
    soil_moisture_pct: Number(obs.soil_moisture_pct),
    rainfall_mm: Number(obs.rainfall_mm),
    input_applied: obs.input_applied,
    notes: obs.notes,
    latitude: obs.latitude === null ? null : Number(obs.latitude),
    longitude: obs.longitude === null ? null : Number(obs.longitude),
    image_sha256: obs.image_sha256,
  });
}

function computeRecordHash(prevHash: string, canonicalJson: string): string {
  return crypto.createHash('sha256').update(`${prevHash}|${canonicalJson}`).digest('hex');
}

function computeAttestationSig(recordHash: string, userId: number, plotId: number): string {
  return crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${recordHash}|${userId}|${plotId}`)
    .digest('hex');
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyJwt(token);
  if (!payload || typeof payload.sub !== 'number') {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }
  const user = db
    .prepare('SELECT id, full_name, identifier, region FROM users WHERE id = ?')
    .get(payload.sub) as AuthUser | undefined;
  if (!user) {
    res.status(401).json({ error: 'User account not found.' });
    return;
  }
  req.user = user;
  next();
}

const app = express();
app.use(express.json({ limit: '6mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'shamba-hai', timestamp: new Date().toISOString() });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const { full_name, identifier, region, password } = req.body ?? {};
  if (
    typeof full_name !== 'string' ||
    typeof identifier !== 'string' ||
    typeof region !== 'string' ||
    typeof password !== 'string'
  ) {
    res.status(400).json({ error: 'All registration fields are required.' });
    return;
  }
  const cleanName = full_name.trim();
  const cleanId = identifier.trim().toLowerCase();
  const cleanRegion = region.trim();
  if (cleanName.length < 2 || cleanId.length < 3 || cleanRegion.length < 2 || password.length < 8) {
    res.status(400).json({
      error: 'Provide a valid name, email or phone identifier, region, and password (min 8 characters).',
    });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE identifier = ?').get(cleanId);
  if (existing) {
    res.status(409).json({ error: 'An account with this identifier already exists.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const createdAt = new Date().toISOString();
  const result = db
    .prepare(
      'INSERT INTO users (full_name, identifier, region, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .run(cleanName, cleanId, cleanRegion, passwordHash, createdAt);

  const userId = Number(result.lastInsertRowid);
  const user: AuthUser = {
    id: userId,
    full_name: cleanName,
    identifier: cleanId,
    region: cleanRegion,
  };
  const token = signJwt({ sub: userId, identifier: cleanId });
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { identifier, password } = req.body ?? {};
  if (typeof identifier !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Identifier and password are required.' });
    return;
  }
  const cleanId = identifier.trim().toLowerCase();
  const row = db
    .prepare('SELECT id, full_name, identifier, region, password_hash FROM users WHERE identifier = ?')
    .get(cleanId) as (AuthUser & { password_hash: string }) | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }

  const user: AuthUser = {
    id: row.id,
    full_name: row.full_name,
    identifier: row.identifier,
    region: row.region,
  };
  const token = signJwt({ sub: row.id, identifier: row.identifier });
  res.json({ token, user });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ user: req.user });
});

app.get('/api/plots', requireAuth, (req: AuthedRequest, res: Response) => {
  const plots = db
    .prepare(
      `SELECT p.*,
        (SELECT COUNT(*) FROM observations o WHERE o.plot_id = p.id) AS observation_count,
        (SELECT o.record_hash FROM observations o WHERE o.plot_id = p.id ORDER BY o.id DESC LIMIT 1) AS head_hash,
        (SELECT o.recorded_at FROM observations o WHERE o.plot_id = p.id ORDER BY o.id DESC LIMIT 1) AS last_observed_at
       FROM plots p
       WHERE p.user_id = ?
       ORDER BY p.id DESC`
    )
    .all(req.user!.id);
  res.json({ plots });
});

app.post('/api/plots', requireAuth, (req: AuthedRequest, res: Response) => {
  const { name, crop_type, soil_type, acreage, region, planting_date } = req.body ?? {};
  if (
    typeof name !== 'string' ||
    typeof crop_type !== 'string' ||
    typeof soil_type !== 'string' ||
    typeof region !== 'string' ||
    typeof planting_date !== 'string'
  ) {
    res.status(400).json({ error: 'Missing required plot fields.' });
    return;
  }
  const parsedAcreage = Number(acreage);
  if (!Number.isFinite(parsedAcreage) || parsedAcreage <= 0 || parsedAcreage > 10000) {
    res.status(400).json({ error: 'Acreage must be a positive number.' });
    return;
  }

  const cleanName = name.trim();
  const cleanCrop = crop_type.trim();
  const cleanSoil = soil_type.trim();
  const cleanRegion = region.trim();
  const cleanDate = planting_date.trim();
  if (!cleanName || !cleanCrop || !cleanSoil || !cleanRegion || !cleanDate) {
    res.status(400).json({ error: 'All plot fields must be non-empty.' });
    return;
  }

  const createdAt = new Date().toISOString();
  const result = db
    .prepare(
      'INSERT INTO plots (user_id, name, crop_type, soil_type, acreage, region, planting_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(req.user!.id, cleanName, cleanCrop, cleanSoil, parsedAcreage, cleanRegion, cleanDate, createdAt);

  const plot = db.prepare('SELECT * FROM plots WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ plot: { ...(plot as object), observation_count: 0, head_hash: null, last_observed_at: null } });
});

app.get('/api/plots/:id/observations', requireAuth, (req: AuthedRequest, res: Response) => {
  const plotId = Number(req.params.id);
  if (!Number.isInteger(plotId) || plotId <= 0) {
    res.status(400).json({ error: 'Invalid plot ID.' });
    return;
  }
  const plot = db
    .prepare('SELECT id FROM plots WHERE id = ? AND user_id = ?')
    .get(plotId, req.user!.id);
  if (!plot) {
    res.status(404).json({ error: 'Plot not found.' });
    return;
  }
  const observations = db
    .prepare('SELECT * FROM observations WHERE plot_id = ? AND user_id = ? ORDER BY id DESC')
    .all(plotId, req.user!.id);
  res.json({ observations });
});

app.post('/api/plots/:id/observations', requireAuth, (req: AuthedRequest, res: Response) => {
  const plotId = Number(req.params.id);
  if (!Number.isInteger(plotId) || plotId <= 0) {
    res.status(400).json({ error: 'Invalid plot ID.' });
    return;
  }
  const plot = db
    .prepare('SELECT id FROM plots WHERE id = ? AND user_id = ?')
    .get(plotId, req.user!.id);
  if (!plot) {
    res.status(404).json({ error: 'Plot not found.' });
    return;
  }

  const {
    growth_stage,
    soil_moisture_pct,
    rainfall_mm,
    input_applied,
    notes,
    latitude,
    longitude,
    image_base64,
  } = req.body ?? {};

  if (
    typeof growth_stage !== 'string' ||
    typeof input_applied !== 'string' ||
    typeof notes !== 'string'
  ) {
    res.status(400).json({ error: 'Growth stage, input applied, and field notes are required.' });
    return;
  }

  const moisture = Number(soil_moisture_pct);
  const rainfall = Number(rainfall_mm);
  if (!Number.isFinite(moisture) || moisture < 0 || moisture > 100) {
    res.status(400).json({ error: 'Soil moisture must be between 0 and 100%.' });
    return;
  }
  if (!Number.isFinite(rainfall) || rainfall < 0 || rainfall > 2000) {
    res.status(400).json({ error: 'Rainfall must be between 0 and 2000 mm.' });
    return;
  }

  let lat: number | null = null;
  let lng: number | null = null;
  if (latitude !== null && latitude !== undefined && latitude !== '') {
    const parsedLat = Number(latitude);
    if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) {
      res.status(400).json({ error: 'Invalid latitude.' });
      return;
    }
    lat = parsedLat;
  }
  if (longitude !== null && longitude !== undefined && longitude !== '') {
    const parsedLng = Number(longitude);
    if (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180) {
      res.status(400).json({ error: 'Invalid longitude.' });
      return;
    }
    lng = parsedLng;
  }

  let imageSha256 = 'none';
  if (typeof image_base64 === 'string' && image_base64.trim().length > 0) {
    if (image_base64.length > 5_500_000) {
      res.status(400).json({ error: 'Attached image exceeds 4MB limit.' });
      return;
    }
    imageSha256 = crypto.createHash('sha256').update(image_base64).digest('hex');
  }

  const latest = db
    .prepare('SELECT record_hash FROM observations WHERE plot_id = ? ORDER BY id DESC LIMIT 1')
    .get(plotId) as { record_hash: string } | undefined;

  const prevHash = latest ? latest.record_hash : '0'.repeat(64);
  const recordedAt = new Date().toISOString();

  const payload = canonicalObservationPayload({
    plot_id: plotId,
    user_id: req.user!.id,
    recorded_at: recordedAt,
    growth_stage: growth_stage.trim(),
    soil_moisture_pct: moisture,
    rainfall_mm: rainfall,
    input_applied: input_applied.trim(),
    notes: notes.trim(),
    latitude: lat,
    longitude: lng,
    image_sha256: imageSha256,
  });

  const recordHash = computeRecordHash(prevHash, payload);
  const attestationSig = computeAttestationSig(recordHash, req.user!.id, plotId);

  const insert = db
    .prepare(
      `INSERT INTO observations
        (plot_id, user_id, recorded_at, growth_stage, soil_moisture_pct, rainfall_mm, input_applied, notes, latitude, longitude, image_sha256, prev_hash, record_hash, attestation_sig)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      plotId,
      req.user!.id,
      recordedAt,
      growth_stage.trim(),
      moisture,
      rainfall,
      input_applied.trim(),
      notes.trim(),
      lat,
      lng,
      imageSha256,
      prevHash,
      recordHash,
      attestationSig
    );

  const observation = db
    .prepare('SELECT * FROM observations WHERE id = ?')
    .get(Number(insert.lastInsertRowid));
  res.status(201).json({ observation });
});

app.get('/api/plots/:id/verify-chain', requireAuth, (req: AuthedRequest, res: Response) => {
  const plotId = Number(req.params.id);
  if (!Number.isInteger(plotId) || plotId <= 0) {
    res.status(400).json({ error: 'Invalid plot ID.' });
    return;
  }
  const plot = db
    .prepare('SELECT id, name FROM plots WHERE id = ? AND user_id = ?')
    .get(plotId, req.user!.id) as { id: number; name: string } | undefined;
  if (!plot) {
    res.status(404).json({ error: 'Plot not found.' });
    return;
  }

  const rows = db
    .prepare('SELECT * FROM observations WHERE plot_id = ? AND user_id = ? ORDER BY id ASC')
    .all(plotId, req.user!.id) as Array<{
      id: number;
      plot_id: number;
      user_id: number;
      recorded_at: string;
      growth_stage: string;
      soil_moisture_pct: number;
      rainfall_mm: number;
      input_applied: string;
      notes: string;
      latitude: number | null;
      longitude: number | null;
      image_sha256: string;
      prev_hash: string;
      record_hash: string;
      attestation_sig: string;
    }>;

  let expectedPrev = '0'.repeat(64);
  let valid = true;
  let brokenAtId: number | null = null;
  const links = rows.map((row) => {
    const canonical = canonicalObservationPayload(row);
    const recomputedHash = computeRecordHash(expectedPrev, canonical);
    const expectedSig = computeAttestationSig(recomputedHash, row.user_id, row.plot_id);
    const linkMatches =
      row.prev_hash === expectedPrev &&
      row.record_hash === recomputedHash &&
      row.attestation_sig === expectedSig;
    if (!linkMatches && valid) {
      valid = false;
      brokenAtId = row.id;
    }
    expectedPrev = row.record_hash;
    return {
      observation_id: row.id,
      recorded_at: row.recorded_at,
      prev_hash: row.prev_hash,
      record_hash: row.record_hash,
      verified: linkMatches,
    };
  });

  res.json({
    plot_id: plot.id,
    plot_name: plot.name,
    valid,
    verified_count: rows.length,
    broken_at_id: brokenAtId,
    genesis_hash: rows.length > 0 ? rows[0].prev_hash : '0'.repeat(64),
    head_hash: rows.length > 0 ? rows[rows.length - 1].record_hash : null,
    verified_at: new Date().toISOString(),
    links,
  });
});

app.get('/api/plots/:id/advisories', requireAuth, (req: AuthedRequest, res: Response) => {
  const plotId = Number(req.params.id);
  if (!Number.isInteger(plotId) || plotId <= 0) {
    res.status(400).json({ error: 'Invalid plot ID.' });
    return;
  }
  const plot = db
    .prepare('SELECT id FROM plots WHERE id = ? AND user_id = ?')
    .get(plotId, req.user!.id);
  if (!plot) {
    res.status(404).json({ error: 'Plot not found.' });
    return;
  }
  const rows = db
    .prepare('SELECT * FROM advisories WHERE plot_id = ? AND user_id = ? ORDER BY id DESC')
    .all(plotId, req.user!.id) as Array<Record<string, unknown>>;

  const advisories = rows.map((r) => ({
    ...r,
    action_plan: JSON.parse(String(r.action_plan_json || '[]')),
  }));
  res.json({ advisories });
});

app.post('/api/plots/:id/advisory', requireAuth, async (req: AuthedRequest, res: Response) => {
  const plotId = Number(req.params.id);
  if (!Number.isInteger(plotId) || plotId <= 0) {
    res.status(400).json({ error: 'Invalid plot ID.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Configure your Gemini API key in Settings > Secrets to run live agronomy analysis.',
    });
    return;
  }

  const plot = db
    .prepare('SELECT * FROM plots WHERE id = ? AND user_id = ?')
    .get(plotId, req.user!.id) as Record<string, unknown> | undefined;
  if (!plot) {
    res.status(404).json({ error: 'Plot not found.' });
    return;
  }

  const recentObs = db
    .prepare('SELECT * FROM observations WHERE plot_id = ? AND user_id = ? ORDER BY id DESC LIMIT 5')
    .all(plotId, req.user!.id) as Array<Record<string, unknown>>;

  const { question, image_base64, image_mime } = req.body ?? {};
  const userQuestion = typeof question === 'string' && question.trim()
    ? question.trim()
    : 'Evaluate current crop vigor, moisture balance, and provide a 7-day agronomic action plan.';

  const headHash =
    recentObs.length > 0 ? String(recentObs[0].record_hash) : '0'.repeat(64);

  const ai = new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const promptText = [
    `Plot Name: ${plot.name}`,
    `Crop Type: ${plot.crop_type}`,
    `Soil Type: ${plot.soil_type}`,
    `Acreage: ${plot.acreage} acres`,
    `Region: ${plot.region}`,
    `Planting Date: ${plot.planting_date}`,
    `Recent Verified Field Observations (newest first): ${JSON.stringify(
      recentObs.map((o) => ({
        recorded_at: o.recorded_at,
        growth_stage: o.growth_stage,
        soil_moisture_pct: o.soil_moisture_pct,
        rainfall_mm: o.rainfall_mm,
        input_applied: o.input_applied,
        notes: o.notes,
      }))
    )}`,
    `Farmer Question: ${userQuestion}`,
  ].join('\n');

  try {
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      { text: promptText },
    ];
    if (
      typeof image_base64 === 'string' &&
      image_base64.trim().length > 0 &&
      typeof image_mime === 'string' &&
      ['image/jpeg', 'image/png', 'image/webp'].includes(image_mime)
    ) {
      const cleanB64 = image_base64.includes(',') ? image_base64.split(',')[1] : image_base64;
      parts.push({
        inlineData: {
          mimeType: image_mime,
          data: cleanB64,
        },
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction:
          'You are an expert East African field agronomist for Shamba-Hai. Give concise, practical, evidence-based guidance grounded strictly in the plot details, soil type, and verified observations. Classify health_status as Optimal, Watch, or Action Needed.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            health_status: {
              type: Type.STRING,
              description: 'Must be one of: Optimal, Watch, Action Needed',
            },
            summary: {
              type: Type.STRING,
              description: '2-3 sentence executive agronomic assessment.',
            },
            irrigation_guidance: {
              type: Type.STRING,
              description: 'Specific moisture & irrigation recommendation.',
            },
            soil_nutrition: {
              type: Type.STRING,
              description: 'Soil fertility, mulching, or nutrient recommendation.',
            },
            pest_watch: {
              type: Type.STRING,
              description: 'Pest or disease monitoring priority for this growth stage.',
            },
            action_plan: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 5 concrete 7-day field actions.',
            },
          },
          required: [
            'health_status',
            'summary',
            'irrigation_guidance',
            'soil_nutrition',
            'pest_watch',
            'action_plan',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      health_status?: string;
      summary?: string;
      irrigation_guidance?: string;
      soil_nutrition?: string;
      pest_watch?: string;
      action_plan?: string[];
    };

    const allowedStatuses = ['Optimal', 'Watch', 'Action Needed'];
    const healthStatus = allowedStatuses.includes(parsed.health_status ?? '')
      ? String(parsed.health_status)
      : 'Watch';
    const actionPlan = Array.isArray(parsed.action_plan) ? parsed.action_plan.slice(0, 6) : [];
    const createdAt = new Date().toISOString();

    const insert = db
      .prepare(
        `INSERT INTO advisories
          (plot_id, user_id, anchored_hash, health_status, summary, irrigation_guidance, soil_nutrition, pest_watch, action_plan_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        plotId,
        req.user!.id,
        headHash,
        healthStatus,
        String(parsed.summary || ''),
        String(parsed.irrigation_guidance || ''),
        String(parsed.soil_nutrition || ''),
        String(parsed.pest_watch || ''),
        JSON.stringify(actionPlan),
        createdAt
      );

    const saved = db
      .prepare('SELECT * FROM advisories WHERE id = ?')
      .get(Number(insert.lastInsertRowid)) as Record<string, unknown>;

    res.status(201).json({
      advisory: {
        ...saved,
        action_plan: actionPlan,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Agronomy analysis failed.';
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Shamba-Hai server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
