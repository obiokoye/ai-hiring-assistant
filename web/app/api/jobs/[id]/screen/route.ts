import { NextResponse } from "next/server";
import { getBackend } from "@/lib/backend";
import { fail, parseId } from "@/lib/http";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ message: "Invalid job id" }, { status: 400 });
  try {
    return NextResponse.json(await getBackend().screenPending(id));
  } catch (e) {
    return fail(e);
  }
}
