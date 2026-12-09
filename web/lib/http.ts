// Small helpers for the route handlers (≈ a base Controller in Laravel).

import { NextResponse } from "next/server";
import { BackendError } from "./backend";

export function fail(error: unknown) {
  if (error instanceof BackendError) return NextResponse.json({ message: error.message }, { status: error.status });
  const message = error instanceof Error ? error.message : "Unexpected error";
  return NextResponse.json({ message }, { status: 500 });
}

export function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}
