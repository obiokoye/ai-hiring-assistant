import { NextResponse } from "next/server";
import { getBackend } from "@/lib/backend";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getBackend().jobs());
  } catch (e) {
    return fail(e);
  }
}
