import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: string;
  createdAt: string;
}

export interface DocumentRecord {
  id: string;
  userId: string | null;
  guestToken: string | null;
  originalName: string;
  storedKey: string;
  mimeType: string;
  fileSize: number;
  pageCount: number;
  status: "READY" | "PROCESSING" | "FAILED";
  isEncrypted: boolean;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersionRecord {
  id: string;
  documentId: string;
  versionNumber: number;
  storedKey: string;
  fileSize: number;
  operation: string;
  createdAt: string;
}

export interface ProcessingJobRecord {
  id: string;
  documentId: string | null;
  userId: string | null;
  guestToken: string | null;
  type: "OCR" | "MERGE" | "SPLIT" | "COMPRESS" | "CONVERT" | "REDACT" | "SECURITY" | "EDIT";
  status: "QUEUED" | "ACTIVE" | "COMPLETED" | "FAILED" | "CANCELLED";
  progress: number;
  resultKey: string | null;
  resultMeta: Record<string, unknown> | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettingsRecord {
  userId: string;
  defaultOcrLang: string;
  maxUploadMb: number;
  retentionHours: number;
  theme: string;
  updatedAt: string;
}

export interface UsageStatisticsRecord {
  userId: string;
  documentsUploaded: number;
  pagesProcessed: number;
  ocrPagesRun: number;
  bytesProcessed: number;
  updatedAt: string;
}

interface LocalDbSchema {
  users: UserRecord[];
  documents: DocumentRecord[];
  versions: DocumentVersionRecord[];
  jobs: ProcessingJobRecord[];
  settings: UserSettingsRecord[];
  usage: UsageStatisticsRecord[];
}

const DB_FILE = resolve(process.env.STORAGE_LOCAL_DIR || "./storage", ".foliopdf-meta.json");

function loadLocalDb(): LocalDbSchema {
  if (!existsSync(DB_FILE)) {
    return { users: [], documents: [], versions: [], jobs: [], settings: [], usage: [] };
  }
  try {
    return JSON.parse(readFileSync(DB_FILE, "utf8")) as LocalDbSchema;
  } catch {
    return { users: [], documents: [], versions: [], jobs: [], settings: [], usage: [] };
  }
}

function saveLocalDb(data: LocalDbSchema) {
  mkdirSync(dirname(DB_FILE), { recursive: true });
  writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
}

export const metadataRepo = {
  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const db = loadLocalDb();
    return db.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
  },

  async findUserById(id: string): Promise<UserRecord | null> {
    const db = loadLocalDb();
    return db.users.find((u) => u.id === id) ?? null;
  },

  async createUser(input: Omit<UserRecord, "id" | "createdAt">): Promise<UserRecord> {
    const db = loadLocalDb();
    const user: UserRecord = {
      ...input,
      id: `usr_${randomUUID().slice(0, 12)}`,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    db.settings.push({
      userId: user.id,
      defaultOcrLang: "eng",
      maxUploadMb: 50,
      retentionHours: 24,
      theme: "system",
      updatedAt: new Date().toISOString(),
    });
    db.usage.push({
      userId: user.id,
      documentsUploaded: 0,
      pagesProcessed: 0,
      ocrPagesRun: 0,
      bytesProcessed: 0,
      updatedAt: new Date().toISOString(),
    });
    saveLocalDb(db);
    return user;
  },

  async updateUserPassword(userId: string, passwordHash: string): Promise<void> {
    const db = loadLocalDb();
    const user = db.users.find((u) => u.id === userId);
    if (user) {
      user.passwordHash = passwordHash;
      saveLocalDb(db);
    }
  },

  async createDocument(
    input: Omit<DocumentRecord, "id" | "createdAt" | "updatedAt">
  ): Promise<DocumentRecord> {
    const db = loadLocalDb();
    const now = new Date().toISOString();
    const doc: DocumentRecord = {
      ...input,
      id: `doc_${randomUUID().slice(0, 12)}`,
      createdAt: now,
      updatedAt: now,
    };
    db.documents.unshift(doc);
    db.versions.push({
      id: `ver_${randomUUID().slice(0, 10)}`,
      documentId: doc.id,
      versionNumber: 1,
      storedKey: doc.storedKey,
      fileSize: doc.fileSize,
      operation: "original_upload",
      createdAt: now,
    });

    if (input.userId) {
      const usage = db.usage.find((u) => u.userId === input.userId);
      if (usage) {
        usage.documentsUploaded += 1;
        usage.pagesProcessed += input.pageCount;
        usage.bytesProcessed += input.fileSize;
        usage.updatedAt = now;
      }
    }
    saveLocalDb(db);
    return doc;
  },

  async addDocumentVersion(
    documentId: string,
    storedKey: string,
    fileSize: number,
    operation: string
  ): Promise<DocumentVersionRecord> {
    const db = loadLocalDb();
    const existing = db.versions.filter((v) => v.documentId === documentId);
    const nextNum = existing.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
    const version: DocumentVersionRecord = {
      id: `ver_${randomUUID().slice(0, 10)}`,
      documentId,
      versionNumber: nextNum,
      storedKey,
      fileSize,
      operation,
      createdAt: new Date().toISOString(),
    };
    db.versions.push(version);
    const doc = db.documents.find((d) => d.id === documentId);
    if (doc) {
      doc.updatedAt = version.createdAt;
    }
    saveLocalDb(db);
    return version;
  },

  async getDocument(id: string): Promise<DocumentRecord | null> {
    const db = loadLocalDb();
    return db.documents.find((d) => d.id === id) ?? null;
  },

  async getDocumentVersions(documentId: string): Promise<DocumentVersionRecord[]> {
    const db = loadLocalDb();
    return db.versions
      .filter((v) => v.documentId === documentId)
      .sort((a, b) => b.versionNumber - a.versionNumber);
  },

  async listDocumentsForActor(actor: { userId: string | null; guestToken: string }): Promise<DocumentRecord[]> {
    const db = loadLocalDb();
    const now = Date.now();
    return db.documents.filter((d) => {
      if (new Date(d.expiresAt).getTime() < now) return false;
      if (actor.userId) return d.userId === actor.userId;
      return d.guestToken === actor.guestToken;
    });
  },

  async deleteDocument(id: string): Promise<void> {
    const db = loadLocalDb();
    db.documents = db.documents.filter((d) => d.id !== id);
    db.versions = db.versions.filter((v) => v.documentId !== id);
    saveLocalDb(db);
  },

  async createJob(
    input: Omit<ProcessingJobRecord, "id" | "createdAt" | "updatedAt">
  ): Promise<ProcessingJobRecord> {
    const db = loadLocalDb();
    const now = new Date().toISOString();
    const job: ProcessingJobRecord = {
      ...input,
      id: `job_${randomUUID().slice(0, 12)}`,
      createdAt: now,
      updatedAt: now,
    };
    db.jobs.unshift(job);
    saveLocalDb(db);
    return job;
  },

  async updateJob(
    id: string,
    patch: Partial<Omit<ProcessingJobRecord, "id" | "createdAt">>
  ): Promise<ProcessingJobRecord | null> {
    const db = loadLocalDb();
    const job = db.jobs.find((j) => j.id === id);
    if (!job) return null;
    Object.assign(job, patch, { updatedAt: new Date().toISOString() });
    saveLocalDb(db);
    return job;
  },

  async getJob(id: string): Promise<ProcessingJobRecord | null> {
    const db = loadLocalDb();
    return db.jobs.find((j) => j.id === id) ?? null;
  },

  async getSettings(userId: string): Promise<UserSettingsRecord> {
    const db = loadLocalDb();
    const found = db.settings.find((s) => s.userId === userId);
    if (found) return found;
    return {
      userId,
      defaultOcrLang: "eng",
      maxUploadMb: 50,
      retentionHours: 24,
      theme: "system",
      updatedAt: new Date().toISOString(),
    };
  },

  async updateSettings(
    userId: string,
    patch: Partial<Omit<UserSettingsRecord, "userId" | "updatedAt">>
  ): Promise<UserSettingsRecord> {
    const db = loadLocalDb();
    let item = db.settings.find((s) => s.userId === userId);
    const now = new Date().toISOString();
    if (!item) {
      item = {
        userId,
        defaultOcrLang: "eng",
        maxUploadMb: 50,
        retentionHours: 24,
        theme: "system",
        updatedAt: now,
      };
      db.settings.push(item);
    }
    Object.assign(item, patch, { updatedAt: now });
    saveLocalDb(db);
    return item;
  },

  async getUsage(userId: string): Promise<UsageStatisticsRecord> {
    const db = loadLocalDb();
    const found = db.usage.find((u) => u.userId === userId);
    if (found) return found;
    return {
      userId,
      documentsUploaded: 0,
      pagesProcessed: 0,
      ocrPagesRun: 0,
      bytesProcessed: 0,
      updatedAt: new Date().toISOString(),
    };
  },

  async listExpiredDocuments(): Promise<DocumentRecord[]> {
    const db = loadLocalDb();
    const now = Date.now();
    return db.documents.filter((d) => new Date(d.expiresAt).getTime() <= now);
  },
};
