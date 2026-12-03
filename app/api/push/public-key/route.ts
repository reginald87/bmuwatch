import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const publicKey = process.env.VAPID_PUBLIC_KEY || null;
  const configured = Boolean(publicKey && process.env.VAPID_PRIVATE_KEY);
  return NextResponse.json(
    { publicKey: configured ? publicKey : null, configured },
    { headers: { "Cache-Control": "no-store" } }
  );
}
