import { NextResponse } from "next/server";
import { getBackend } from "@/lib/backend";
import { fail, parseId } from "@/lib/http";
import { isDecision } from "@/lib/validation";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = parseId((await params).id);
  const body = (await req.json().catch(() => ({}))) as { decision?: unknown };
  if (!id) return NextResponse.json({ message: "Invalid candidate id" }, { status: 400 });
  if (!isDecision(body.decision)) return NextResponse.json({ message: "decision must be 'advance' or 'reject'" }, { status: 422 });
  try {
    return NextResponse.json(await getBackend().decide(id, body.decision));
  } catch (e) {
    return fail(e);
  }
}
