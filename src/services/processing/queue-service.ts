import { Queue } from "bullmq";
import IORedis from "ioredis";
import { metadataRepo, type ProcessingJobRecord } from "@/lib/db";

const activeControllers = new Map<string, AbortController>();

let redisAvailable: boolean | null = null;
let sharedQueue: Queue | null = null;

async function tryGetQueue(): Promise<Queue | null> {
  if (redisAvailable === false) return null;
  if (!process.env.REDIS_URL) {
    redisAvailable = false;
    return null;
  }
  if (sharedQueue) return sharedQueue;

  try {
    const conn = new IORedis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: 800,
      lazyConnect: true,
    });
    await conn.connect();
    await conn.ping();
    sharedQueue = new Queue("foliopdf-jobs", { connection: conn });
    redisAvailable = true;
    return sharedQueue;
  } catch {
    redisAvailable = false;
    return null;
  }
}

export async function dispatchBackgroundJob<T>(params: {
  type: ProcessingJobRecord["type"];
  documentId?: string | null;
  userId?: string | null;
  guestToken?: string | null;
  run: (signal: AbortSignal, updateProgress: (pct: number) => Promise<void>) => Promise<{
    resultKey?: string | null;
    resultMeta?: Record<string, unknown> | null;
    payload?: T;
  }>;
}): Promise<{ job: ProcessingJobRecord; result?: T }> {
  const job = await metadataRepo.createJob({
    documentId: params.documentId ?? null,
    userId: params.userId ?? null,
    guestToken: params.guestToken ?? null,
    type: params.type,
    status: "QUEUED",
    progress: 0,
    resultKey: null,
    resultMeta: null,
    errorMessage: null,
  });

  // Record in BullMQ if Redis is connected (for distributed observability)
  const queue = await tryGetQueue();
  if (queue) {
    try {
      await queue.add(params.type, { jobId: job.id, documentId: params.documentId });
    } catch {
      // Fallback safely to local execution
    }
  }

  const controller = new AbortController();
  activeControllers.set(job.id, controller);

  await metadataRepo.updateJob(job.id, { status: "ACTIVE", progress: 10 });

  try {
    const out = await params.run(controller.signal, async (pct) => {
      await metadataRepo.updateJob(job.id, { progress: Math.min(99, Math.max(0, pct)) });
    });

    if (controller.signal.aborted) {
      const cancelled = await metadataRepo.updateJob(job.id, { status: "CANCELLED" });
      return { job: cancelled ?? job };
    }

    const done = await metadataRepo.updateJob(job.id, {
      status: "COMPLETED",
      progress: 100,
      resultKey: out.resultKey ?? null,
      resultMeta: out.resultMeta ?? null,
    });

    return { job: done ?? job, result: out.payload };
  } catch (err) {
    const failed = await metadataRepo.updateJob(job.id, {
      status: "FAILED",
      errorMessage: err instanceof Error ? err.message : "Processing failed",
    });
    throw Object.assign(new Error(failed?.errorMessage || "Processing failed"), { job: failed });
  } finally {
    activeControllers.delete(job.id);
  }
}

export async function cancelBackgroundJob(jobId: string): Promise<boolean> {
  const controller = activeControllers.get(jobId);
  if (controller) {
    controller.abort();
  }
  const updated = await metadataRepo.updateJob(jobId, { status: "CANCELLED" });
  return Boolean(updated);
}
