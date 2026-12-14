import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import {
  UPLOADS_DIR,
  hashPassword,
  initDb,
  isValidFuelType,
  isValidListingStatus,
  isValidRecordType,
  isValidVehicleType,
  loadDb,
  makeInitials,
  normalizeMobile,
  saveDb,
  toPublicUser,
  verifyPassword,
} from './db.ts';
import type { StoredUser } from './db.ts';
import type { StoredRecord, UserPublic, VehicleInquiry, VehicleListing } from '../src/types.ts';

dotenv.config({ quiet: true });

const SESSION_COOKIE_NAME = 'pos_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  (process.env.VERCEL
    ? crypto
        .createHash('sha256')
        .update(
          process.env.APPS_SCRIPT_URL ||
            process.env.VERCEL_PROJECT_PRODUCTION_URL ||
            'pointonsales-vercel-session'
        )
        .digest('hex')
    : crypto.randomBytes(32).toString('hex'));

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
  authViaCookie?: boolean;
}

function signToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid: userId,
      exp: Date.now() + SESSION_TTL_MS,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed.uid;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function resolveAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const db = loadDb();
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  let viaCookie = false;

  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[SESSION_COOKIE_NAME]) {
      token = cookies[SESSION_COOKIE_NAME];
      viaCookie = true;
    }
  }

  if (token) {
    const uid = verifyToken(token);
    if (uid) {
      const user = db.users.find((u) => u.id === uid);
      if (user) {
        req.authUser = user;
        req.authViaCookie = viaCookie;
      }
    }
  }
  next();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  if (req.authViaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          res.status(403).json({ error: 'Cross-origin request blocked.' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
    }
  }
  next();
}

function isSafePhotoUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1024) return false;
  if (trimmed.includes('..')) return false;
  if (/^\/uploads\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(trimmed)) {
    return true;
  }
  if (/^\/src\/assets\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(trimmed)) {
    return true;
  }
  if (/^https:\/\/lh3\.googleusercontent\.com\/aida\/[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return true;
  }
  return false;
}

function sanitizePhotos(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const valid: string[] = [];
  for (const entry of raw) {
    if (isSafePhotoUrl(entry) && !valid.includes(entry)) {
      valid.push(entry);
    }
    if (valid.length >= 8) break;
  }
  return valid;
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function formatMobileDisplay(digits10: string): string {
  return `+91 ${digits10.slice(0, 5)} ${digits10.slice(5)}`;
}

function cityCode(city: string): string {
  const map: Record<string, string> = {
    Bengaluru: 'BLR',
    Mumbai: 'MUM',
    'Delhi NCR': 'DEL',
    Pune: 'PUN',
    Hyderabad: 'HYD',
    Chennai: 'CHN',
  };
  return map[city] || 'IND';
}

function rtoForCity(city: string): string {
  const map: Record<string, string> = {
    Bengaluru: 'KA-03 (Bengaluru)',
    Mumbai: 'MH-02 (Mumbai)',
    'Delhi NCR': 'DL-03 (Delhi NCR)',
    Pune: 'MH-12 (Pune)',
    Hyderabad: 'TS-09 (Hyderabad)',
    Chennai: 'TN-01 (Chennai)',
  };
  return map[city] || city;
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '24mb' }));
  app.use(resolveAuth);

  // Safely serve uploaded vehicle photos
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(filename)) {
      res.status(404).end();
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).end();
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    const ext = path.extname(filename).toLowerCase();
    const mime =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  // Upload vehicle photo endpoint
  app.post('/api/uploads', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { dataUrl?: unknown };
    if (typeof body?.dataUrl !== 'string') {
      res.status(400).json({ error: 'Invalid image payload.' });
      return;
    }

    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(body.dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only JPG, PNG, and WebP images are supported.' });
      return;
    }

    const mime = match[1];
    const buffer = Buffer.from(match[2], 'base64');

    if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Each photo must be under 4 MB.' });
      return;
    }

    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const filename = `${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);

    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    await fsp.mkdir(UPLOADS_DIR, { recursive: true });
    await fsp.writeFile(targetPath, buffer);

    res.status(201).json({ url: `/uploads/${filename}` });
  });

  // Auth routes
  app.get('/api/auth/me', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser) {
      res.json({ user: null });
      return;
    }
    res.json({ user: toPublicUser(req.authUser) });
  });

  app.post('/api/auth/register', async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as {
      fullName?: unknown;
      mobile?: unknown;
      email?: unknown;
      city?: unknown;
      password?: unknown;
    };

    const fullName = sanitizeText(body.fullName, 80);
    const mobileDigits = normalizeMobile(sanitizeText(body.mobile, 24));
    const email = sanitizeText(body.email, 120).toLowerCase();
    const city = sanitizeText(body.city, 60);
    const password = typeof body.password === 'string' ? body.password : '';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!/^[6-9]\d{9}$/.test(mobileDigits)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
      return;
    }
    if (!city) {
      res.status(400).json({ error: 'Please select your city.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const db = loadDb();
    const existingUser = db.users.find(
      (u) =>
        normalizeMobile(u.mobile) === mobileDigits ||
        (email && u.email && u.email.toLowerCase() === email)
    );
    if (existingUser) {
      res.status(409).json({ error: 'An account with this mobile number or email already exists.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const newUser: StoredUser = {
      id: `usr-${crypto.randomUUID()}`,
      fullName,
      mobile: formatMobileDisplay(mobileDigits),
      ...(email ? { email } : {}),
      city,
      initials: makeInitials(fullName),
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };

    await saveDb({
      ...db,
      users: [...db.users, newUser],
    });

    const token = signToken(newUser.id);
    setSessionCookie(req, res, token);

    const userPublic: UserPublic = toPublicUser(newUser);
    res.status(201).json({ user: userPublic, token });
  });

  app.post('/api/auth/login', async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as {
      identifier?: unknown;
      password?: unknown;
    };

    const identifier = sanitizeText(body.identifier, 120);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!identifier || !password) {
      res.status(400).json({ error: 'Please enter your mobile number/email and password.' });
      return;
    }

    const db = loadDb();
    const idLower = identifier.toLowerCase();
    const digits = normalizeMobile(identifier);

    const user = db.users.find(
      (u) =>
        (digits.length >= 10 && normalizeMobile(u.mobile) === digits) ||
        (u.email && u.email.toLowerCase() === idLower)
    );

    if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'Invalid mobile number/email or password.' });
      return;
    }

    const token = signToken(user.id);
    setSessionCookie(req, res, token);
    res.json({ user: toPublicUser(user), token });
  });

  app.post('/api/auth/logout', (req: AuthenticatedRequest, res: Response) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Listings routes
  app.get('/api/listings', (req: AuthenticatedRequest, res: Response) => {
    const db = loadDb();
    const mine = req.query.mine === 'true';

    if (mine) {
      if (!req.authUser) {
        res.status(401).json({ error: 'Please sign in to view your listings.' });
        return;
      }
      const statusFilter = sanitizeText(req.query.status, 20);
      const userListings = db.listings.filter((l) => l.ownerId === req.authUser!.id);
      const counts = {
        all: userListings.length,
        active: userListings.filter((l) => l.status === 'active').length,
        pending: userListings.filter((l) => l.status === 'pending').length,
        sold: userListings.filter((l) => l.status === 'sold').length,
      };
      let filtered = [...userListings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (statusFilter && statusFilter !== 'all') {
        filtered = filtered.filter((l) => l.status === statusFilter);
      }
      res.json({ listings: filtered, counts });
      return;
    }

    const type = sanitizeText(req.query.type, 10);
    const subType = sanitizeText(req.query.subType, 20);
    const brand = sanitizeText(req.query.brand, 60);
    const priceRange = sanitizeText(req.query.price, 40);
    const city = sanitizeText(req.query.city, 60);
    const yearMin = sanitizeText(req.query.year, 10);
    const q = sanitizeText(req.query.q, 100).toLowerCase();
    const sort = sanitizeText(req.query.sort, 30) || 'featured';

    let results = db.listings.filter((l) => l.status === 'active');

    if (type === '2w' || type === '4w') {
      results = results.filter((l) => l.type === type);
    }
    if (subType && subType !== 'all') {
      results = results.filter((l) => l.subType === subType);
    }
    if (brand && brand !== 'all') {
      results = results.filter((l) => l.brand.toLowerCase() === brand.toLowerCase());
    }
    if (city && city !== 'all') {
      results = results.filter((l) => l.city.toLowerCase() === city.toLowerCase());
    }
    if (yearMin && yearMin !== 'all') {
      const yr = Number(yearMin);
      if (Number.isFinite(yr)) {
        results = results.filter((l) => l.year >= yr);
      }
    }
    if (priceRange && priceRange !== 'all') {
      const [minStr, maxStr] = priceRange.split('-');
      const min = Number(minStr);
      const max = Number(maxStr);
      if (Number.isFinite(min) && Number.isFinite(max)) {
        results = results.filter((l) => l.price >= min && l.price <= max);
      }
    }
    if (q) {
      const terms = q.split(/\s+/).filter(Boolean);
      results = results.filter((l) => {
        const hay = `${l.year} ${l.brand} ${l.model} ${l.city} ${l.locality} ${l.fuelType} ${l.transmission} ${l.description}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    }

    if (sort === 'price-asc') {
      results = [...results].sort((a, b) => a.price - b.price);
    } else if (sort === 'price-desc') {
      results = [...results].sort((a, b) => b.price - a.price);
    } else if (sort === 'year-desc') {
      results = [...results].sort((a, b) => b.year - a.year || b.createdAt.localeCompare(a.createdAt));
    } else {
      results = [...results].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    res.json({ listings: results });
  });

  app.get('/api/listings/:id', (req: AuthenticatedRequest, res: Response) => {
    const db = loadDb();
    const listing = db.listings.find((l) => l.id === req.params.id);
    if (!listing) {
      res.status(404).json({ error: 'Vehicle listing not found.' });
      return;
    }
    res.json({ listing });
  });

  app.post('/api/listings', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as Record<string, unknown>;

    const type = body.type;
    const brand = sanitizeText(body.brand, 60);
    const model = sanitizeText(body.model, 80);
    const year = Number(body.year);
    const kmDriven = Number(body.kmDriven);
    const fuelType = body.fuelType;
    const transmission = sanitizeText(body.transmission, 40) || 'Manual';
    const city = sanitizeText(body.city, 60);
    const locality = sanitizeText(body.locality, 100) || city;
    const price = Number(body.price);
    const description = sanitizeText(body.description, 1500);
    const photos = sanitizePhotos(body.photos);

    if (!isValidVehicleType(type)) {
      res.status(400).json({ error: 'Please select Two-Wheeler or Four-Wheeler.' });
      return;
    }
    if (!brand) {
      res.status(400).json({ error: 'Please select a vehicle brand.' });
      return;
    }
    if (model.length < 2) {
      res.status(400).json({ error: 'Please enter the vehicle model & variant.' });
      return;
    }
    if (!Number.isInteger(year) || year < 1995 || year > 2027) {
      res.status(400).json({ error: 'Please select a valid manufacturing year.' });
      return;
    }
    if (!Number.isFinite(kmDriven) || kmDriven < 0 || kmDriven > 1000000) {
      res.status(400).json({ error: 'Please enter valid kilometers driven.' });
      return;
    }
    if (!isValidFuelType(fuelType)) {
      res.status(400).json({ error: 'Please select a valid fuel type.' });
      return;
    }
    if (!city) {
      res.status(400).json({ error: 'Please select a city.' });
      return;
    }
    if (!Number.isFinite(price) || price < 5000 || price > 100000000) {
      res.status(400).json({ error: 'Please enter a realistic expected price in ₹.' });
      return;
    }

    const db = loadDb();
    const now = new Date().toISOString();
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const subType =
      type === '4w'
        ? 'car'
        : /activa|jupiter|access|chetak|scooter|ather|ola/i.test(model)
          ? 'scooter'
          : 'motorcycle';

    const listing: VehicleListing = {
      id: `veh-${crypto.randomUUID().slice(0, 8)}`,
      code: `POS-${cityCode(city)}-${randomNum}`,
      type,
      subType,
      brand,
      model,
      year,
      kmDriven: Math.round(kmDriven),
      fuelType,
      transmission,
      ownership: '1st Owner',
      rtoLocation: rtoForCity(city),
      city,
      locality,
      price: Math.round(price),
      description:
        description ||
        `Well-maintained ${year} ${brand} ${model} available for inspection in ${city}.`,
      photos,
      verified: false,
      status: 'active',
      ownerId: user.id,
      sellerName: user.fullName,
      sellerInitials: user.initials,
      sellerPhone: user.mobile,
      views: 1,
      inquiriesCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    await saveDb({
      ...db,
      listings: [listing, ...db.listings],
    });

    res.status(201).json({ listing });
  });

  app.patch('/api/listings/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const db = loadDb();
    const idx = db.listings.findIndex((l) => l.id === req.params.id);

    if (idx === -1) {
      res.status(404).json({ error: 'Vehicle listing not found.' });
      return;
    }

    const existing = db.listings[idx];
    if (existing.ownerId !== user.id) {
      res.status(403).json({ error: 'You can only edit your own listings.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const updated: VehicleListing = {
      ...existing,
      updatedAt: new Date().toISOString(),
    };

    if (body.type !== undefined) {
      if (!isValidVehicleType(body.type)) {
        res.status(400).json({ error: 'Invalid vehicle category.' });
        return;
      }
      updated.type = body.type;
    }
    if (body.brand !== undefined) {
      const brand = sanitizeText(body.brand, 60);
      if (!brand) {
        res.status(400).json({ error: 'Please select a brand.' });
        return;
      }
      updated.brand = brand;
    }
    if (body.model !== undefined) {
      const model = sanitizeText(body.model, 80);
      if (model.length < 2) {
        res.status(400).json({ error: 'Please enter the model & variant.' });
        return;
      }
      updated.model = model;
    }
    if (body.year !== undefined) {
      const year = Number(body.year);
      if (!Number.isInteger(year) || year < 1995 || year > 2027) {
        res.status(400).json({ error: 'Invalid manufacturing year.' });
        return;
      }
      updated.year = year;
    }
    if (body.kmDriven !== undefined) {
      const kmDriven = Number(body.kmDriven);
      if (!Number.isFinite(kmDriven) || kmDriven < 0 || kmDriven > 1000000) {
        res.status(400).json({ error: 'Invalid kilometers driven.' });
        return;
      }
      updated.kmDriven = Math.round(kmDriven);
    }
    if (body.fuelType !== undefined) {
      if (!isValidFuelType(body.fuelType)) {
        res.status(400).json({ error: 'Invalid fuel type.' });
        return;
      }
      updated.fuelType = body.fuelType;
    }
    if (body.transmission !== undefined) {
      const transmission = sanitizeText(body.transmission, 40);
      if (transmission) updated.transmission = transmission;
    }
    if (body.city !== undefined) {
      const city = sanitizeText(body.city, 60);
      if (!city) {
        res.status(400).json({ error: 'Please select a city.' });
        return;
      }
      updated.city = city;
      updated.rtoLocation = rtoForCity(city);
      if (!body.locality) updated.locality = city;
    }
    if (body.locality !== undefined) {
      const locality = sanitizeText(body.locality, 100);
      if (locality) updated.locality = locality;
    }
    if (body.price !== undefined) {
      const price = Number(body.price);
      if (!Number.isFinite(price) || price < 5000 || price > 100000000) {
        res.status(400).json({ error: 'Please enter a valid price in ₹.' });
        return;
      }
      updated.price = Math.round(price);
    }
    if (body.description !== undefined) {
      updated.description = sanitizeText(body.description, 1500);
    }
    if (body.photos !== undefined) {
      updated.photos = sanitizePhotos(body.photos);
    }
    if (body.status !== undefined) {
      if (!isValidListingStatus(body.status)) {
        res.status(400).json({ error: 'Invalid listing status.' });
        return;
      }
      updated.status = body.status;
      if (body.status === 'sold') {
        updated.soldAt = new Date().toISOString();
      } else {
        delete updated.soldAt;
      }
    }

    const nextListings = [...db.listings];
    nextListings[idx] = updated;
    await saveDb({ ...db, listings: nextListings });

    res.json({ listing: updated });
  });

  app.post('/api/listings/import', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as { listings?: unknown };
    if (!Array.isArray(body.listings) || body.listings.length === 0) {
      res.status(400).json({ error: 'No valid vehicle rows found in the uploaded file.' });
      return;
    }

    const db = loadDb();
    const nextListings = [...db.listings];
    const now = new Date().toISOString();
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (const raw of body.listings.slice(0, 200)) {
      const row = raw as Record<string, unknown>;
      const type = row.type;
      const brand = sanitizeText(row.brand, 60);
      const model = sanitizeText(row.model, 80);
      const year = Number(row.year);
      const kmDriven = Number(row.kmDriven);
      const fuelType = row.fuelType;
      const transmission = sanitizeText(row.transmission, 40) || 'Manual';
      const city = sanitizeText(row.city, 60) || user.city;
      const price = Number(row.price);
      const description = sanitizeText(row.description, 1500);
      const code = sanitizeText(row.code, 40).toUpperCase();

      if (
        !isValidVehicleType(type) ||
        !brand ||
        model.length < 1 ||
        !Number.isInteger(year) ||
        year < 1995 ||
        year > 2027 ||
        !Number.isFinite(kmDriven) ||
        kmDriven < 0 ||
        !isValidFuelType(fuelType) ||
        !Number.isFinite(price) ||
        price < 5000 ||
        price > 100000000
      ) {
        skippedCount += 1;
        continue;
      }

      const existingIdx = code
        ? nextListings.findIndex((l) => l.code === code && l.ownerId === user.id)
        : -1;

      if (existingIdx !== -1) {
        const existing = nextListings[existingIdx];
        nextListings[existingIdx] = {
          ...existing,
          type,
          brand,
          model,
          year,
          kmDriven: Math.round(kmDriven),
          fuelType,
          transmission,
          city,
          locality: city,
          rtoLocation: rtoForCity(city),
          price: Math.round(price),
          description: description || existing.description,
          updatedAt: now,
        };
        updatedCount += 1;
        continue;
      }

      const randomNum = Math.floor(1000 + Math.random() * 9000);
      const subType =
        type === '4w'
          ? 'car'
          : /activa|jupiter|access|chetak|scooter|ather|ola/i.test(model)
            ? 'scooter'
            : 'motorcycle';

      const listing: VehicleListing = {
        id: `veh-${crypto.randomUUID().slice(0, 8)}`,
        code: code || `POS-${cityCode(city)}-${randomNum}`,
        type,
        subType,
        brand,
        model,
        year,
        kmDriven: Math.round(kmDriven),
        fuelType,
        transmission,
        ownership: '1st Owner',
        rtoLocation: rtoForCity(city),
        city,
        locality: city,
        price: Math.round(price),
        description:
          description ||
          `Well-maintained ${year} ${brand} ${model} available for inspection in ${city}.`,
        photos: [],
        verified: false,
        status: 'active',
        ownerId: user.id,
        sellerName: user.fullName,
        sellerInitials: user.initials,
        sellerPhone: user.mobile,
        views: 1,
        inquiriesCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      nextListings.unshift(listing);
      createdCount += 1;
    }

    await saveDb({ ...db, listings: nextListings });
    res.status(201).json({ createdCount, updatedCount, skippedCount });
  });

  app.delete('/api/listings/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const db = loadDb();
    const existing = db.listings.find((l) => l.id === req.params.id);

    if (!existing) {
      res.status(404).json({ error: 'Vehicle listing not found.' });
      return;
    }
    if (existing.ownerId !== user.id) {
      res.status(403).json({ error: 'You can only delete your own listings.' });
      return;
    }

    const nextListings = db.listings.filter((l) => l.id !== req.params.id);
    const nextInquiries = db.inquiries.filter((inq) => inq.listingId !== req.params.id);
    await saveDb({ ...db, listings: nextListings, inquiries: nextInquiries });

    res.json({ ok: true });
  });

  app.post('/api/listings/:id/inquiry', async (req: AuthenticatedRequest, res: Response) => {
    const db = loadDb();
    const idx = db.listings.findIndex((l) => l.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Vehicle listing not found.' });
      return;
    }

    const body = req.body as {
      buyerName?: unknown;
      buyerPhone?: unknown;
      message?: unknown;
    };

    const buyerName = sanitizeText(body.buyerName, 80);
    const phoneDigits = normalizeMobile(sanitizeText(body.buyerPhone, 24));
    const message = sanitizeText(body.message, 800);

    if (buyerName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
      return;
    }
    if (!message) {
      res.status(400).json({ error: 'Please include a message for the seller.' });
      return;
    }

    const inquiry: VehicleInquiry = {
      id: `inq-${crypto.randomUUID().slice(0, 8)}`,
      listingId: req.params.id,
      buyerName,
      buyerPhone: formatMobileDisplay(phoneDigits),
      message,
      createdAt: new Date().toISOString(),
    };

    const nextListings = [...db.listings];
    nextListings[idx] = {
      ...nextListings[idx],
      inquiriesCount: nextListings[idx].inquiriesCount + 1,
    };

    await saveDb({
      ...db,
      listings: nextListings,
      inquiries: [inquiry, ...db.inquiries],
    });

    res.status(201).json({ inquiry, listing: nextListings[idx] });
  });

  // Saved Records & Past Sales Storage routes
  app.get('/api/records', (req: AuthenticatedRequest, res: Response) => {
    const db = loadDb();
    const q = sanitizeText(req.query.q, 120).toLowerCase();
    const recordType = sanitizeText(req.query.type, 30);

    let results = [...db.records].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    if (recordType && recordType !== 'all') {
      results = results.filter((r) => r.recordType === recordType);
    }

    if (q) {
      const terms = q.split(/\s+/).filter(Boolean);
      results = results.filter((r) => {
        const hay = [
          r.referenceNo,
          r.year,
          r.brand,
          r.model,
          r.vehicleType,
          r.customerName,
          r.customerPhone,
          r.buyerName,
          r.buyerFatherName,
          r.buyerAddress,
          r.buyerPhone,
          r.buyerLandmark,
          r.sellerName,
          r.sellerFatherName,
          r.sellerAddress,
          r.sellerPhone,
          r.sellerLandmark,
          r.vehiclePrice,
          r.soldPrice,
          r.netProfit,
          r.city,
          r.saleDate,
          r.amount,
          r.notes,
        ]
          .filter((v) => v !== undefined && v !== null && v !== '')
          .join(' ')
          .toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    }

    res.json({ records: results });
  });

  app.post('/api/records', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as Record<string, unknown>;

    const recordType = body.recordType;
    const referenceNo = sanitizeText(body.referenceNo, 50).toUpperCase();
    const vehicleType = body.vehicleType;
    const brand = sanitizeText(body.brand, 60);
    const model = sanitizeText(body.model, 80);
    const year = Number(body.year);

    const buyerName = sanitizeText(body.buyerName, 80) || sanitizeText(body.customerName, 80);
    const buyerFatherName = sanitizeText(body.buyerFatherName, 80);
    const buyerAddress = sanitizeText(body.buyerAddress, 240);
    const buyerPhone = sanitizeText(body.buyerPhone, 24) || sanitizeText(body.customerPhone, 24);
    const buyerLandmark = sanitizeText(body.buyerLandmark, 120);

    const sellerName = sanitizeText(body.sellerName, 80);
    const sellerFatherName = sanitizeText(body.sellerFatherName, 80);
    const sellerAddress = sanitizeText(body.sellerAddress, 240);
    const sellerPhone = sanitizeText(body.sellerPhone, 24);
    const sellerLandmark = sanitizeText(body.sellerLandmark, 120);

    const customerName = buyerName || sellerName;
    const customerPhone = buyerPhone || sellerPhone;

    const city = sanitizeText(body.city, 60);
    const saleDate = sanitizeText(body.saleDate, 20) || new Date().toISOString().slice(0, 10);

    const rawVehiclePrice =
      body.vehiclePrice !== undefined && body.vehiclePrice !== ''
        ? Number(body.vehiclePrice)
        : Number(body.amount ?? 0);
    const rawSoldPrice =
      body.soldPrice !== undefined && body.soldPrice !== ''
        ? Number(body.soldPrice)
        : Number(body.amount ?? 0);

    const notes = sanitizeText(body.notes, 1500);
    const photos = sanitizePhotos(body.photos);

    if (!isValidRecordType(recordType)) {
      res.status(400).json({ error: 'Please select Past Sale or Vehicle Detail record.' });
      return;
    }
    if (referenceNo.length < 2) {
      res.status(400).json({ error: 'Please enter a Registration or Reference Number.' });
      return;
    }
    if (!isValidVehicleType(vehicleType)) {
      res.status(400).json({ error: 'Please select Two-Wheeler or Four-Wheeler.' });
      return;
    }
    if (!brand || model.length < 1) {
      res.status(400).json({ error: 'Please enter the vehicle brand and model.' });
      return;
    }
    if (!Number.isInteger(year) || year < 1995 || year > 2027) {
      res.status(400).json({ error: 'Please select a valid vehicle year.' });
      return;
    }
    if (customerName.length < 2) {
      res.status(400).json({ error: 'Please enter Buyer Name or Seller Name.' });
      return;
    }
    if (!Number.isFinite(rawVehiclePrice) || rawVehiclePrice < 0 || rawVehiclePrice > 100000000) {
      res.status(400).json({ error: 'Please enter a valid Vehicle Price in ₹.' });
      return;
    }
    if (!Number.isFinite(rawSoldPrice) || rawSoldPrice < 0 || rawSoldPrice > 100000000) {
      res.status(400).json({ error: 'Please enter a valid Vehicle Sold On Price in ₹.' });
      return;
    }

    const vehiclePrice = Math.round(rawVehiclePrice);
    const soldPrice = Math.round(rawSoldPrice);
    const netProfit = soldPrice - vehiclePrice;
    const amount = soldPrice > 0 ? soldPrice : vehiclePrice;

    const db = loadDb();
    const now = new Date().toISOString();
    const record: StoredRecord = {
      id: `rec-${crypto.randomUUID().slice(0, 8)}`,
      recordType,
      referenceNo,
      vehicleType,
      brand,
      model,
      year,
      customerName,
      customerPhone,
      buyerName,
      buyerFatherName,
      buyerAddress,
      buyerPhone,
      buyerLandmark,
      sellerName,
      sellerFatherName,
      sellerAddress,
      sellerPhone,
      sellerLandmark,
      vehiclePrice,
      soldPrice,
      netProfit,
      city: city || user.city,
      saleDate,
      amount,
      notes,
      photos,
      ownerId: user.id,
      createdAt: now,
      updatedAt: now,
    };

    await saveDb({
      ...db,
      records: [record, ...db.records],
    });

    res.status(201).json({ record });
  });

  app.post('/api/records/import', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as { records?: unknown };
    if (!Array.isArray(body.records) || body.records.length === 0) {
      res.status(400).json({ error: 'No valid records found in the uploaded Excel file.' });
      return;
    }

    const db = loadDb();
    const nextRecords = [...db.records];
    const now = new Date().toISOString();
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (const raw of body.records.slice(0, 200)) {
      const row = raw as Record<string, unknown>;
      const recordType = row.recordType;
      const referenceNo = sanitizeText(row.referenceNo, 50).toUpperCase();
      const vehicleType = row.vehicleType;
      const brand = sanitizeText(row.brand, 60);
      const model = sanitizeText(row.model, 80);
      const year = Number(row.year);

      const buyerName = sanitizeText(row.buyerName, 80) || sanitizeText(row.customerName, 80);
      const buyerFatherName = sanitizeText(row.buyerFatherName, 80);
      const buyerAddress = sanitizeText(row.buyerAddress, 240);
      const buyerPhone = sanitizeText(row.buyerPhone, 24) || sanitizeText(row.customerPhone, 24);
      const buyerLandmark = sanitizeText(row.buyerLandmark, 120);

      const sellerName = sanitizeText(row.sellerName, 80);
      const sellerFatherName = sanitizeText(row.sellerFatherName, 80);
      const sellerAddress = sanitizeText(row.sellerAddress, 240);
      const sellerPhone = sanitizeText(row.sellerPhone, 24);
      const sellerLandmark = sanitizeText(row.sellerLandmark, 120);

      const customerName = buyerName || sellerName;
      const customerPhone = buyerPhone || sellerPhone;

      const city = sanitizeText(row.city, 60) || user.city;
      const saleDate = sanitizeText(row.saleDate, 20) || now.slice(0, 10);

      const rawVehiclePrice =
        row.vehiclePrice !== undefined ? Number(row.vehiclePrice) : Number(row.amount ?? 0);
      const rawSoldPrice =
        row.soldPrice !== undefined ? Number(row.soldPrice) : Number(row.amount ?? 0);
      const notes = sanitizeText(row.notes, 1500);

      if (
        !isValidRecordType(recordType) ||
        referenceNo.length < 2 ||
        !isValidVehicleType(vehicleType) ||
        !brand ||
        model.length < 1 ||
        !Number.isInteger(year) ||
        year < 1995 ||
        year > 2027 ||
        customerName.length < 2 ||
        !Number.isFinite(rawVehiclePrice) ||
        rawVehiclePrice < 0 ||
        rawVehiclePrice > 100000000 ||
        !Number.isFinite(rawSoldPrice) ||
        rawSoldPrice < 0 ||
        rawSoldPrice > 100000000
      ) {
        skippedCount += 1;
        continue;
      }

      const vehiclePrice = Math.round(rawVehiclePrice);
      const soldPrice = Math.round(rawSoldPrice);
      const netProfit = soldPrice - vehiclePrice;
      const amount = soldPrice > 0 ? soldPrice : vehiclePrice;

      const existingIdx = nextRecords.findIndex(
        (r) =>
          r.referenceNo === referenceNo &&
          (r.ownerId === user.id || r.ownerId === 'usr-seed-rohan')
      );

      if (existingIdx !== -1) {
        const existing = nextRecords[existingIdx];
        nextRecords[existingIdx] = {
          ...existing,
          recordType,
          vehicleType,
          brand,
          model,
          year,
          customerName,
          customerPhone,
          buyerName,
          buyerFatherName,
          buyerAddress,
          buyerPhone,
          buyerLandmark,
          sellerName,
          sellerFatherName,
          sellerAddress,
          sellerPhone,
          sellerLandmark,
          vehiclePrice,
          soldPrice,
          netProfit,
          city,
          saleDate,
          amount,
          notes,
          updatedAt: now,
        };
        updatedCount += 1;
        continue;
      }

      const record: StoredRecord = {
        id: `rec-${crypto.randomUUID().slice(0, 8)}`,
        recordType,
        referenceNo,
        vehicleType,
        brand,
        model,
        year,
        customerName,
        customerPhone,
        buyerName,
        buyerFatherName,
        buyerAddress,
        buyerPhone,
        buyerLandmark,
        sellerName,
        sellerFatherName,
        sellerAddress,
        sellerPhone,
        sellerLandmark,
        vehiclePrice,
        soldPrice,
        netProfit,
        city,
        saleDate,
        amount,
        notes,
        photos: [],
        ownerId: user.id,
        createdAt: now,
        updatedAt: now,
      };
      nextRecords.unshift(record);
      createdCount += 1;
    }

    await saveDb({ ...db, records: nextRecords });
    res.status(201).json({ createdCount, updatedCount, skippedCount });
  });

  app.patch('/api/records/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const db = loadDb();
    const idx = db.records.findIndex((r) => r.id === req.params.id);

    if (idx === -1) {
      res.status(404).json({ error: 'Stored record not found.' });
      return;
    }

    const existing = db.records[idx];
    if (existing.ownerId !== user.id && existing.ownerId !== 'usr-seed-rohan') {
      res.status(403).json({ error: 'You do not have permission to edit this record.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const updated: StoredRecord = {
      ...existing,
      updatedAt: new Date().toISOString(),
    };

    if (body.recordType !== undefined) {
      if (!isValidRecordType(body.recordType)) {
        res.status(400).json({ error: 'Invalid record type.' });
        return;
      }
      updated.recordType = body.recordType;
    }
    if (body.referenceNo !== undefined) {
      const ref = sanitizeText(body.referenceNo, 50).toUpperCase();
      if (ref.length < 2) {
        res.status(400).json({ error: 'Invalid registration or reference number.' });
        return;
      }
      updated.referenceNo = ref;
    }
    if (body.vehicleType !== undefined) {
      if (!isValidVehicleType(body.vehicleType)) {
        res.status(400).json({ error: 'Invalid vehicle category.' });
        return;
      }
      updated.vehicleType = body.vehicleType;
    }
    if (body.brand !== undefined) {
      const brand = sanitizeText(body.brand, 60);
      if (brand) updated.brand = brand;
    }
    if (body.model !== undefined) {
      const model = sanitizeText(body.model, 80);
      if (model) updated.model = model;
    }
    if (body.year !== undefined) {
      const year = Number(body.year);
      if (Number.isInteger(year) && year >= 1995 && year <= 2027) updated.year = year;
    }

    if (body.buyerName !== undefined) updated.buyerName = sanitizeText(body.buyerName, 80);
    if (body.buyerFatherName !== undefined) updated.buyerFatherName = sanitizeText(body.buyerFatherName, 80);
    if (body.buyerAddress !== undefined) updated.buyerAddress = sanitizeText(body.buyerAddress, 240);
    if (body.buyerPhone !== undefined) updated.buyerPhone = sanitizeText(body.buyerPhone, 24);
    if (body.buyerLandmark !== undefined) updated.buyerLandmark = sanitizeText(body.buyerLandmark, 120);

    if (body.sellerName !== undefined) updated.sellerName = sanitizeText(body.sellerName, 80);
    if (body.sellerFatherName !== undefined) updated.sellerFatherName = sanitizeText(body.sellerFatherName, 80);
    if (body.sellerAddress !== undefined) updated.sellerAddress = sanitizeText(body.sellerAddress, 240);
    if (body.sellerPhone !== undefined) updated.sellerPhone = sanitizeText(body.sellerPhone, 24);
    if (body.sellerLandmark !== undefined) updated.sellerLandmark = sanitizeText(body.sellerLandmark, 120);

    if (body.customerName !== undefined) {
      const customerName = sanitizeText(body.customerName, 80);
      if (customerName.length >= 2) updated.customerName = customerName;
    } else if (body.buyerName !== undefined || body.sellerName !== undefined) {
      const resolvedName = updated.buyerName || updated.sellerName || updated.customerName;
      if (resolvedName.length >= 2) updated.customerName = resolvedName;
    }

    if (body.customerPhone !== undefined) {
      updated.customerPhone = sanitizeText(body.customerPhone, 24);
    } else if (body.buyerPhone !== undefined || body.sellerPhone !== undefined) {
      updated.customerPhone = updated.buyerPhone || updated.sellerPhone || updated.customerPhone;
    }

    if (!updated.customerName || updated.customerName.length < 2) {
      res.status(400).json({ error: 'Please enter Buyer Name or Seller Name.' });
      return;
    }

    if (body.city !== undefined) {
      updated.city = sanitizeText(body.city, 60);
    }
    if (body.saleDate !== undefined) {
      updated.saleDate = sanitizeText(body.saleDate, 20);
    }

    if (body.vehiclePrice !== undefined) {
      const vehiclePrice = Number(body.vehiclePrice);
      if (!Number.isFinite(vehiclePrice) || vehiclePrice < 0 || vehiclePrice > 100000000) {
        res.status(400).json({ error: 'Please enter a valid Vehicle Price in ₹.' });
        return;
      }
      updated.vehiclePrice = Math.round(vehiclePrice);
    }
    if (body.soldPrice !== undefined) {
      const soldPrice = Number(body.soldPrice);
      if (!Number.isFinite(soldPrice) || soldPrice < 0 || soldPrice > 100000000) {
        res.status(400).json({ error: 'Please enter a valid Vehicle Sold On Price in ₹.' });
        return;
      }
      updated.soldPrice = Math.round(soldPrice);
    }
    if (body.amount !== undefined && body.soldPrice === undefined && body.vehiclePrice === undefined) {
      const amount = Number(body.amount);
      if (Number.isFinite(amount) && amount >= 0 && amount <= 100000000) {
        updated.amount = Math.round(amount);
        updated.soldPrice = Math.round(amount);
      }
    }

    const finalVehiclePrice = updated.vehiclePrice ?? updated.amount ?? 0;
    const finalSoldPrice = updated.soldPrice ?? updated.amount ?? 0;
    updated.vehiclePrice = finalVehiclePrice;
    updated.soldPrice = finalSoldPrice;
    updated.netProfit = finalSoldPrice - finalVehiclePrice;
    updated.amount = finalSoldPrice > 0 ? finalSoldPrice : finalVehiclePrice;

    if (body.notes !== undefined) {
      updated.notes = sanitizeText(body.notes, 1500);
    }
    if (body.photos !== undefined) {
      updated.photos = sanitizePhotos(body.photos);
    }

    const nextRecords = [...db.records];
    nextRecords[idx] = updated;
    await saveDb({ ...db, records: nextRecords });

    res.json({ record: updated });
  });

  app.delete('/api/records/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const db = loadDb();
    const existing = db.records.find((r) => r.id === req.params.id);

    if (!existing) {
      res.status(404).json({ error: 'Stored record not found.' });
      return;
    }
    if (existing.ownerId !== user.id && existing.ownerId !== 'usr-seed-rohan') {
      res.status(403).json({ error: 'You do not have permission to delete this record.' });
      return;
    }

    const nextRecords = db.records.filter((r) => r.id !== req.params.id);
    await saveDb({ ...db, records: nextRecords });

    res.json({ ok: true });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api')) {
      console.error('API error:', err);
      res.status(500).json({ error: 'Internal server error.' });
      return;
    }
    next(err);
  });

  return app;
}

let cachedServerlessAppPromise: Promise<express.Express> | null = null;

export async function getServerlessApp(): Promise<express.Express> {
  if (!cachedServerlessAppPromise) {
    cachedServerlessAppPromise = initDb()
      .then(() => createApiApp())
      .catch((err) => {
        cachedServerlessAppPromise = null;
        throw err;
      });
  }
  return cachedServerlessAppPromise;
}
