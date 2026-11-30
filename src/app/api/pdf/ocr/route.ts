import { NextResponse } from "next/server";
import { getActorContext } from "@/lib/auth/crypto";
import { checkRateLimit } from "@/lib/rate-limit";
import { validatePdfBytes } from "@/lib/pdf/validation";
import { runServerPdfOcr } from "@/services/ocr/ocr-service";
import { dispatchBackgroundJob } from "@/services/processing/queue-service";

export async function POST(req: Request) {
  try {
    const actor = await getActorContext();
    const rate = checkRateLimit(`ocr:${actor.ownerKey}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Too many OCR requests. Please wait." }, { status: 429 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const language = formData.get("language")?.toString() || "eng";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "PDF file is required." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const validation = await validatePdfBytes(bytes);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.message }, { status: 400 });
    }

    const { job, result } = await dispatchBackgroundJob({
      type: "OCR",
      userId: actor.userId,
      guestToken: actor.isGuest ? actor.guestToken : null,
      run: async (_signal, updateProgress) => {
        await updateProgress(25);
        const ocrOut = await runServerPdfOcr(bytes, language, 15);
        await updateProgress(95);
        return { payload: ocrOut };
      },
    });

    return NextResponse.json({
      jobId: job.id,
      language,
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "OCR processing failed" },
      { status: 500 }
    );
  }
}
