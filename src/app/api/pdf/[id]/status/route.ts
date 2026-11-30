import { NextResponse } from "next/server";
import { getActorContext } from "@/lib/auth/crypto";
import { metadataRepo } from "@/lib/db";
import { cancelBackgroundJob } from "@/services/processing/queue-service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const actor = await getActorContext();
  const job = await metadataRepo.getJob(id);

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }
  if (
    (actor.userId && job.userId !== actor.userId) ||
    (!actor.userId && job.guestToken !== actor.guestToken)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(job);
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const actor = await getActorContext();
  const job = await metadataRepo.getJob(id);

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }
  if (
    (actor.userId && job.userId !== actor.userId) ||
    (!actor.userId && job.guestToken !== actor.guestToken)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cancelled = await cancelBackgroundJob(id);
  return NextResponse.json({ cancelled });
}
