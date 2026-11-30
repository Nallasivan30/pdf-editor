import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { randomUUID } from "node:crypto";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { metadataRepo } from "@/lib/db";

const STORAGE_DRIVER = process.env.STORAGE_DRIVER || "local";
const LOCAL_ROOT = resolve(/*turbopackIgnore: true*/ process.env.STORAGE_LOCAL_DIR || "./storage");

function getS3Client(): S3Client {
  return new S3Client({
    region: process.env.S3_REGION || "us-east-1",
    endpoint: process.env.S3_ENDPOINT,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
    },
  });
}

function safeLocalPath(key: string): string {
  const cleanKey = key.replace(/^\/+/, "").replace(/\.\./g, "");
  const full = resolve(LOCAL_ROOT, cleanKey);
  if (!full.startsWith(LOCAL_ROOT + sep) && full !== LOCAL_ROOT) {
    throw new Error("Invalid storage key path");
  }
  return full;
}

export async function putObject(
  folder: "uploads" | "outputs" | "temp",
  ext: string,
  data: Uint8Array | Buffer
): Promise<string> {
  const key = `${folder}/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext.replace(/^\./, "")}`;

  if (STORAGE_DRIVER === "s3" && process.env.S3_BUCKET) {
    const client = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: key,
        Body: data,
      })
    );
    return key;
  }

  const dest = safeLocalPath(key);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, data);
  return key;
}

export async function getObjectBytes(key: string): Promise<Uint8Array> {
  if (STORAGE_DRIVER === "s3" && process.env.S3_BUCKET) {
    const client = getS3Client();
    const res = await client.send(
      new GetObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: key,
      })
    );
    const bytes = await res.Body?.transformToByteArray();
    if (!bytes) throw new Error("Object body empty");
    return bytes;
  }

  const full = safeLocalPath(key);
  if (!existsSync(/*turbopackIgnore: true*/ full)) {
    throw new Error("Stored document not found or expired");
  }
  return new Uint8Array(readFileSync(/*turbopackIgnore: true*/ full));
}

export async function deleteObject(key: string): Promise<void> {
  if (STORAGE_DRIVER === "s3" && process.env.S3_BUCKET) {
    const client = getS3Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: key,
      })
    );
    return;
  }

  const full = safeLocalPath(key);
  if (existsSync(/*turbopackIgnore: true*/ full)) {
    unlinkSync(/*turbopackIgnore: true*/ full);
  }
}

export async function cleanupExpiredDocuments(): Promise<number> {
  const expired = await metadataRepo.listExpiredDocuments();
  let removed = 0;
  for (const doc of expired) {
    try {
      const versions = await metadataRepo.getDocumentVersions(doc.id);
      for (const v of versions) {
        await deleteObject(v.storedKey);
      }
      await deleteObject(doc.storedKey);
      await metadataRepo.deleteDocument(doc.id);
      removed += 1;
    } catch {
      // Continue cleanup
    }
  }
  return removed;
}
