import { NextResponse } from "next/server";
import { getBackend } from "@/lib/backend";
import { fail, parseId } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ message: "Invalid job id" }, { status: 400 });
  try {
    const job = await getBackend().job(id);
    return job ? NextResponse.json(job) : NextResponse.json({ message: "Job not found" }, { status: 404 });
  } catch (e) {
    return fail(e);
  }
}
