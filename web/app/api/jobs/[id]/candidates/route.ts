import { NextResponse } from "next/server";
import { getBackend } from "@/lib/backend";
import { fail, parseId } from "@/lib/http";
import { validateCandidate } from "@/lib/validation";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ message: "Invalid job id" }, { status: 400 });
  const { data, errors } = validateCandidate(await req.json().catch(() => null));
  if (!data) return NextResponse.json({ message: "Validation failed", errors }, { status: 422 });
  try {
    return NextResponse.json(await getBackend().addCandidate(id, data), { status: 201 });
  } catch (e) {
    return fail(e);
  }
}
