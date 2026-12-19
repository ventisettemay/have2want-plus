// Store per progetti creativi e libreria media (Punto 1 — Creative Studio).
// Persistenza su file JSON locale, stesso pattern di adStore/adOrders.
// Nessuna nuova dipendenza esterna.

import fs from 'fs';
import { safeKey, hasOwn, nullProto } from './safeKey';
import path from 'path';

const PROJECTS_PATH = path.resolve(process.cwd(), '.runtime-creative-projects.json');
const MEDIA_PATH = path.resolve(process.cwd(), '.runtime-creative-media.json');

export interface CreativeProject {
  id: string;
  advertiserId: string;
  advertiserUsername?: string;
  name: string;
  type: 'banner' | 'video';
  canvasState: Record<string, unknown>;
  exportedUrl?: string;
  mimeType?: string;
  width: number;
  height: number;
  format?: string;
  status: 'draft' | 'exported' | 'submitted';
  campaignId?: string;
  orderId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface MediaItem {
  id: string;
  advertiserId: string;
  fileKey: string;
  fileUrl: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: number;
  tags?: string[];
}

interface ProjectsStore {
  projects: Record<string, CreativeProject>;
}

interface MediaStore {
  media: Record<string, MediaItem>;
}

const EMPTY_PROJECTS: ProjectsStore = { projects: Object.create(null) };
const EMPTY_MEDIA: MediaStore = { media: Object.create(null) };

let _projectsCache: ProjectsStore | null = null;
let _mediaCache: MediaStore | null = null;
let _projectsDirty = false;
let _mediaDirty = false;

function loadProjects(): ProjectsStore {
  if (_projectsCache) return _projectsCache;
  try {
    if (fs.existsSync(PROJECTS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(PROJECTS_PATH, 'utf8')) as Partial<ProjectsStore>;
      _projectsCache = { projects: nullProto(parsed.projects) };
    } else {
      _projectsCache = { projects: Object.create(null) };
    }
  } catch {
    _projectsCache = { projects: Object.create(null) };
  }
  return _projectsCache;
}

function saveProjects(): void {
  if (!_projectsCache || !_projectsDirty) return;
  try {
    fs.writeFileSync(PROJECTS_PATH, JSON.stringify(_projectsCache, null, 2), 'utf8');
    _projectsDirty = false;
  } catch {
    // scrittura fallita: il cache resta in memoria
  }
}

function loadMedia(): MediaStore {
  if (_mediaCache) return _mediaCache;
  try {
    if (fs.existsSync(MEDIA_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(MEDIA_PATH, 'utf8')) as Partial<MediaStore>;
      _mediaCache = { media: nullProto(parsed.media) };
    } else {
      _mediaCache = { media: Object.create(null) };
    }
  } catch {
    _mediaCache = { media: Object.create(null) };
  }
  return _mediaCache;
}

function saveMedia(): void {
  if (!_mediaCache || !_mediaDirty) return;
  try {
    fs.writeFileSync(MEDIA_PATH, JSON.stringify(_mediaCache, null, 2), 'utf8');
    _mediaDirty = false;
  } catch {
    // scrittura fallita
  }
}

function genId(): string {
  const buf = new Uint8Array(4);
  try {
    crypto.getRandomValues(buf);
  } catch {
    // fallback se Web Crypto non disponibile
  }
  const hex = Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${Date.now().toString(36)}-${hex}`;
}

function nowMs(): number {
  return Date.now();
}

// ========== Progetti creativi ==========

export function getProject(id: string): CreativeProject | null {
  const key = safeKey(id);
  if (!key) return null;
  const projects = loadProjects().projects;
  return hasOwn(projects, key) ? projects[key] : null;
}

export function listProjectsByAdvertiser(advertiserId: string): CreativeProject[] {
  return Object.values(loadProjects().projects).filter((p) => p.advertiserId === advertiserId);
}

export function createProject(input: {
  advertiserId: string;
  advertiserUsername?: string;
  name: string;
  type: 'banner' | 'video';
  canvasState: Record<string, unknown>;
  width: number;
  height: number;
  format?: string;
}): CreativeProject {
  const project: CreativeProject = {
    id: genId(),
    advertiserId: input.advertiserId,
    advertiserUsername: input.advertiserUsername,
    name: input.name,
    type: input.type,
    canvasState: input.canvasState,
    width: input.width,
    height: input.height,
    format: input.format,
    status: 'draft',
    createdAt: nowMs(),
    updatedAt: nowMs(),
  };
  const key = safeKey(project.id);
  if (!key) return project;
  const store = loadProjects();
  store.projects[key] = project;
  _projectsDirty = true;
  saveProjects();
  return project;
}

const PROJECT_STATUSES = new Set(['draft', 'exported', 'submitted']);
const MAX_CANVAS_BYTES = 2 * 1024 * 1024;

function cleanString(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return undefined;
  return trimmed;
}

function cleanDimension(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  if (value <= 0 || value > 20_000) return undefined;
  return Math.round(value);
}

const MAX_DATA_URL_LENGTH = 4 * 1024 * 1024;
const SAFE_DATA_URL = /^data:(?:image\/(?:png|jpe?g|webp|gif)|video\/(?:mp4|webm)|audio\/(?:mpeg|wav|ogg));base64,[A-Za-z0-9+/=]+$/i;

function cleanStoredUrl(value: unknown): string | undefined {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return undefined;

  if (SAFE_DATA_URL.test(raw)) {
    return raw.length <= MAX_DATA_URL_LENGTH ? raw : undefined;
  }

  const limited = cleanString(raw, 2048);
  if (!limited) return undefined;
  if (limited.startsWith('/') && !limited.startsWith('//')) return limited;
  try {
    const parsed = new URL(limited);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
    return parsed.href;
  } catch {
    return undefined;
  }
}

function cleanCanvasState(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  try {
    if (JSON.stringify(value).length > MAX_CANVAS_BYTES) return undefined;
  } catch {
    return undefined;
  }
  return value as Record<string, unknown>;
}

/**
 * Applica solo i campi previsti: il body della richiesta non puo' sovrascrivere
 * id, advertiserId, type o le date.
 */
export function updateProject(
  id: string,
  patch: Partial<Pick<CreativeProject, 'name' | 'canvasState' | 'width' | 'height' | 'format' | 'status' | 'exportedUrl' | 'mimeType' | 'campaignId' | 'orderId'>>
): CreativeProject | null {
  const store = loadProjects();
  const key = safeKey(id);
  if (!key) return null;
  const project = hasOwn(store.projects, key) ? store.projects[key] : null;
  if (!project) return null;

  const name = cleanString(patch.name, 200);
  if (name !== undefined) project.name = name;

  const canvasState = cleanCanvasState(patch.canvasState);
  if (canvasState !== undefined) project.canvasState = canvasState;

  const width = cleanDimension(patch.width);
  if (width !== undefined) project.width = width;

  const height = cleanDimension(patch.height);
  if (height !== undefined) project.height = height;

  const format = cleanString(patch.format, 40);
  if (format !== undefined) project.format = format;

  if (typeof patch.status === 'string' && PROJECT_STATUSES.has(patch.status)) {
    project.status = patch.status;
  }

  const exportedUrl = cleanStoredUrl(patch.exportedUrl);
  if (exportedUrl !== undefined) project.exportedUrl = exportedUrl;

  const mimeType = cleanString(patch.mimeType, 100);
  if (mimeType !== undefined) project.mimeType = mimeType;

  const campaignId = cleanString(patch.campaignId, 100);
  if (campaignId !== undefined) project.campaignId = campaignId;

  const orderId = cleanString(patch.orderId, 100);
  if (orderId !== undefined) project.orderId = orderId;

  project.updatedAt = nowMs();
  _projectsDirty = true;
  saveProjects();
  return project;
}

export function deleteProject(id: string): boolean {
  const key = safeKey(id);
  if (!key) return false;
  const store = loadProjects();
  if (!hasOwn(store.projects, key)) return false;
  delete store.projects[key];
  _projectsDirty = true;
  saveProjects();
  return true;
}

export function exportProject(id: string, exportedUrl: string, mimeType: string): CreativeProject | null {
  return updateProject(id, { exportedUrl, mimeType, status: 'exported' });
}

// ========== Libreria media ==========

export function getMedia(id: string): MediaItem | null {
  const key = safeKey(id);
  if (!key) return null;
  const media = loadMedia().media;
  return hasOwn(media, key) ? media[key] : null;
}

export function listMediaByAdvertiser(advertiserId: string): MediaItem[] {
  return Object.values(loadMedia().media).filter((m) => m.advertiserId === advertiserId);
}

export function addMedia(input: {
  advertiserId: string;
  fileKey: string;
  fileUrl: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  tags?: string[];
}): MediaItem {
  const item: MediaItem = {
    id: genId(),
    advertiserId: input.advertiserId,
    fileKey: input.fileKey,
    fileUrl: input.fileUrl,
    fileName: input.fileName,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
    tags: input.tags,
    uploadedAt: nowMs(),
  };
  const key = safeKey(item.id);
  if (!key) return item;
  const store = loadMedia();
  store.media[key] = item;
  _mediaDirty = true;
  saveMedia();
  return item;
}

export function deleteMedia(id: string): boolean {
  const key = safeKey(id);
  if (!key) return false;
  const store = loadMedia();
  if (!hasOwn(store.media, key)) return false;
  delete store.media[key];
  _mediaDirty = true;
  saveMedia();
  return true;
}

/** Resetta entrambi gli store per i test. */
export function resetCreativeStoreForTests(): void {
  _projectsCache = null;
  _mediaCache = null;
  _projectsDirty = false;
  _mediaDirty = false;
  try {
    fs.unlinkSync(PROJECTS_PATH);
  } catch {
    // ignorato
  }
  try {
    fs.unlinkSync(MEDIA_PATH);
  } catch {
    // ignorato
  }
}
