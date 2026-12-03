/**
 * Notes Wall — Host half.
 *
 * Owns the durable note list (one JSON document under `$DSH_HOME/notes-wall`)
 * and the small HTTP surface the Web UI panel calls. The browser panel never
 * touches the filesystem: it reads `GET /plugin/notes-wall/state` and mutates
 * through `POST /plugin/notes-wall/op`.
 */
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

/** Route prefix owned by this plugin; the browser panel hard-codes the same path. */
const ROUTE = '/plugin/notes-wall';
/** Sticky-note palette ids shared with the Client half. */
const COLORS = ['yellow', 'mint', 'sky', 'rose', 'lilac', 'sand'];
const COLOR_SET = new Set(COLORS);
const MAX_TEXT_LENGTH = 4000;
const MAX_NOTES = 500;
const DOCUMENT_VERSION = 1;
/** Manual note geometry bounds (px); `null` means "the wall decides". */
const MIN_WIDTH = 150;
const MAX_WIDTH = 720;
const MIN_HEIGHT = 60;
const MAX_HEIGHT = 960;
/** Per-note text formatting bounds. */
const MIN_FONT_SIZE = 11;
const MAX_FONT_SIZE = 28;
const DEFAULT_FONT_SIZE = 15;

/**
 * Clamp one stored or requested dimension.
 * @returns the clamped integer, or `null` when the dimension is absent/invalid.
 */
function readSize(value, min, max) {
  if (value === null || value === undefined) return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.min(max, Math.max(min, Math.round(number)));
}

/**
 * Validate one requested dimension: `null` clears it, anything else must be a
 * finite number inside the bounds.
 */
function requireSize(value, min, max) {
  if (value === null) return null;
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error('invalid-size');
  return Math.min(max, Math.max(min, Math.round(number)));
}

/** Coerce one stored format into a complete record the Client can rely on. */
function normalizeFormat(value) {
  const source = value !== null && typeof value === 'object' ? value : {};
  return {
    size: readSize(source.size, MIN_FONT_SIZE, MAX_FONT_SIZE) ?? DEFAULT_FONT_SIZE,
    bold: source.bold === true,
    italic: source.italic === true,
    underline: source.underline === true,
    strike: source.strike === true,
  };
}

/** Merge a requested format over the current one; unknown fields are dropped. */
function mergeFormat(current, value) {
  if (value === null || typeof value !== 'object') throw new Error('invalid-format');
  const next = normalizeFormat(current);
  if (value.size !== undefined) {
    const size = Number(value.size);
    if (!Number.isFinite(size)) throw new Error('invalid-format');
    next.size = Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Math.round(size)));
  }
  for (const flag of ['bold', 'italic', 'underline', 'strike']) {
    if (value[flag] !== undefined) next[flag] = value[flag] === true;
  }
  return next;
}

/** Absolute path of the note document. */
function dataFile() {
  const configured = process.env.DSH_HOME;
  const home = typeof configured === 'string' && configured.trim() !== '' ? configured : join(homedir(), '.dsh');
  return join(home, 'notes-wall', 'notes.json');
}

/** Coerce one stored record into a usable note, or `undefined` when unsalvageable. */
function normalizeNote(value) {
  if (value === null || typeof value !== 'object') return undefined;
  const text = typeof value.text === 'string' ? value.text.trim() : '';
  if (text === '') return undefined;
  const createdAt = Number.isFinite(value.createdAt) ? value.createdAt : Date.now();
  return {
    id: typeof value.id === 'string' && value.id !== '' ? value.id : randomUUID(),
    text: text.slice(0, MAX_TEXT_LENGTH),
    color: COLOR_SET.has(value.color) ? value.color : 'yellow',
    pinned: value.pinned === true,
    width: readSize(value.width, MIN_WIDTH, MAX_WIDTH),
    height: readSize(value.height, MIN_HEIGHT, MAX_HEIGHT),
    format: normalizeFormat(value.format),
    createdAt,
    updatedAt: Number.isFinite(value.updatedAt) ? value.updatedAt : createdAt,
  };
}

/** Wire-safe copy of a note. */
function cloneNote(note) {
  return {
    id: note.id,
    text: note.text,
    color: note.color,
    pinned: note.pinned,
    width: note.width ?? null,
    height: note.height ?? null,
    format: { ...normalizeFormat(note.format) },
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  };
}

/** Validate and trim incoming note text. */
function requireText(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text === '') throw new Error('note-text-empty');
  if (text.length > MAX_TEXT_LENGTH) throw new Error('note-text-too-long');
  return text;
}

/** In-memory view of the document, serialized through a single write queue. */
class NotesStore {
  constructor(ctx) {
    this.ctx = ctx;
    this.file = dataFile();
    this.cache = undefined;
    this.queue = Promise.resolve();
  }

  /** Load the document once; a missing file is an empty wall. */
  async read() {
    if (this.cache !== undefined) return this.cache;
    let raw;
    try {
      raw = await readFile(this.file, 'utf8');
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'ENOENT') {
        this.cache = [];
        return this.cache;
      }
      throw error;
    }
    let notes = [];
    try {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.notes) ? parsed.notes : [];
      notes = list.map(normalizeNote).filter((note) => note !== undefined);
    } catch (error) {
      this.ctx.logger.warn(
        `notes-wall: ignoring unreadable ${this.file}: ${error instanceof Error ? error.message : String(error)}`,
      );
      notes = [];
    }
    this.cache = notes;
    return this.cache;
  }

  /** Persist the list atomically (write beside it, then rename over it). */
  async write(notes) {
    const document = JSON.stringify({ version: DOCUMENT_VERSION, notes }, null, 2) + '\n';
    await mkdir(dirname(this.file), { recursive: true });
    const temporary = `${this.file}.${process.pid}.tmp`;
    await writeFile(temporary, document, 'utf8');
    await rename(temporary, this.file);
    this.cache = notes;
  }

  /** Serialize one read-modify-write operation behind every earlier one. */
  serial(work) {
    const run = this.queue.then(work, work);
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  /** Current wall. */
  async state() {
    const notes = await this.read();
    return { notes: notes.map(cloneNote) };
  }

  /** Apply one operation and answer with the whole wall. */
  async apply(op) {
    return this.serial(async () => {
      if (op === null || typeof op !== 'object') throw new Error('invalid-operation');
      const notes = await this.read();
      const type = op.type;

      if (type === 'create') {
        if (notes.length >= MAX_NOTES) throw new Error('too-many-notes');
        const text = requireText(op.text);
        const now = Date.now();
        // A missing colour is drawn for the author so a wall fills with mixed notes.
        const color = op.color === undefined ? COLORS[Math.floor(Math.random() * COLORS.length)] : op.color;
        if (!COLOR_SET.has(color)) throw new Error('invalid-color');
        const note = {
          id: randomUUID(),
          text,
          color,
          pinned: false,
          width: readSize(op.width, MIN_WIDTH, MAX_WIDTH),
          height: readSize(op.height, MIN_HEIGHT, MAX_HEIGHT),
          format: normalizeFormat(op.format),
          createdAt: now,
          updatedAt: now,
        };
        const next = [note, ...notes];
        await this.write(next);
        return { notes: next.map(cloneNote), note: cloneNote(note) };
      }

      if (type === 'update') {
        const index = notes.findIndex((note) => note.id === op.id);
        if (index === -1) throw new Error('note-not-found');
        const current = notes[index];
        const nextNote = { ...current };
        if (op.text !== undefined) nextNote.text = requireText(op.text);
        if (op.color !== undefined) {
          if (!COLOR_SET.has(op.color)) throw new Error('invalid-color');
          nextNote.color = op.color;
        }
        if (op.pinned !== undefined) nextNote.pinned = op.pinned === true;
        if (op.width !== undefined) nextNote.width = requireSize(op.width, MIN_WIDTH, MAX_WIDTH);
        if (op.height !== undefined) nextNote.height = requireSize(op.height, MIN_HEIGHT, MAX_HEIGHT);
        if (op.format !== undefined) nextNote.format = mergeFormat(current.format, op.format);
        // Only a text edit moves the note in the wall; pinning, resizing and
        // formatting leave its place (and its timestamp) alone.
        if (op.text !== undefined) nextNote.updatedAt = Date.now();
        const next = notes.slice();
        next[index] = nextNote;
        await this.write(next);
        return { notes: next.map(cloneNote), note: cloneNote(nextNote) };
      }

      if (type === 'delete') {
        const next = notes.filter((note) => note.id !== op.id);
        if (next.length === notes.length) throw new Error('note-not-found');
        await this.write(next);
        return { notes: next.map(cloneNote) };
      }

      throw new Error('unknown-operation');
    });
  }
}

/** Write one JSON response. */
function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(payload);
}

/** Parse a bounded JSON request body. */
async function readJsonBody(req, limit = 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('payload-too-large');
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (text === '') return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('invalid-json');
  }
}

/** Loopback peers only: the wall is personal state that never leaves this machine. */
function isLoopbackPeer(req) {
  const remote = req.socket === null || typeof req.socket !== 'object' ? undefined : req.socket.remoteAddress;
  if (typeof remote !== 'string') return false;
  const address = remote.startsWith('::ffff:') ? remote.slice(7) : remote;
  return address === '::1' || address === 'localhost' || address.startsWith('127.');
}

/**
 * Refuse requests a foreign page could drive: browsers mark those with
 * `sec-fetch-site`, and a same-origin write carries `Origin` equal to `Host`.
 */
function foreignRequest(req) {
  const site = req.headers['sec-fetch-site'];
  if (typeof site === 'string' && site !== '' && site !== 'same-origin' && site !== 'none') {
    return 'cross-origin';
  }
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  const type = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return 'unsupported-media-type';
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin !== '') {
    const scheme = req.socket !== null && typeof req.socket === 'object' && req.socket.encrypted ? 'https' : 'http';
    if (origin !== `${scheme}://${req.headers.host ?? ''}`) return 'cross-origin';
  }
  return undefined;
}

/** HTTP handler for the whole prefix. */
function createHandler(store) {
  return async (req, res) => {
    if (!isLoopbackPeer(req)) {
      sendJson(res, 403, { error: 'local-only' });
      return;
    }
    const foreign = foreignRequest(req);
    if (foreign !== undefined) {
      sendJson(res, 403, { error: foreign });
      return;
    }
    const url = new URL(req.url ?? '/', 'http://localhost');
    const tail = url.pathname.slice(ROUTE.length).replace(/\/+$/u, '');
    try {
      if (tail === '' || tail === '/state') {
        if (req.method === 'HEAD') {
          res.writeHead(200, { 'cache-control': 'no-store' });
          res.end();
          return;
        }
        if (req.method !== 'GET') {
          sendJson(res, 405, { error: 'method-not-allowed' });
          return;
        }
        sendJson(res, 200, await store.state());
        return;
      }
      if (tail === '/op') {
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'method-not-allowed' });
          return;
        }
        sendJson(res, 200, await store.apply(await readJsonBody(req)));
        return;
      }
      sendJson(res, 404, { error: 'not-found' });
    } catch (error) {
      sendJson(res, 400, { error: error instanceof Error ? error.message : String(error) });
    }
  };
}

/** Hard dependency: the browser carrier that serves this Web UI. */
export const inject = ['webServer'];

/** Mount the notes route for as long as the plugin is loaded. */
export function apply(ctx) {
  const store = new NotesStore(ctx);
  const handler = createHandler(store);
  ctx.effect(() => ctx.webServer.register({ kind: 'prefix', path: ROUTE, handler }), 'notes-wall: http route');
}
