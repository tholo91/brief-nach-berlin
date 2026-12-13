import { NextRequest, NextResponse } from "next/server";
import {
  createInternalStatsCookieValue,
  INTERNAL_STATS_COOKIE,
  INTERNAL_STATS_OWNER_COOKIE,
  internalStatsCookieOptions,
  isInternalStatsOwnerPasswordValid,
  isInternalStatsPasswordValid,
} from "@/lib/internalStats/access";

function unlock(password: string | null) {
  const pressPassword = process.env.INTERNAL_STATS_PASSWORD;
  const ownerPassword = process.env.INTERNAL_STATS_OWNER_PASSWORD;
  const isOwner = isInternalStatsOwnerPasswordValid(password, ownerPassword, pressPassword);
  const isPress = !isOwner && isInternalStatsPasswordValid(password, pressPassword);

  const location = isOwner ? "/stats/intern" : isPress ? "/stats" : "/stats?error=1";
  const response = new NextResponse(null, {
    status: 303,
    headers: {
      Location: location,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });

  if (password && isOwner) {
    response.cookies.set(
      INTERNAL_STATS_OWNER_COOKIE,
      createInternalStatsCookieValue(password),
      internalStatsCookieOptions("/stats/intern"),
    );
  } else if (password && isPress) {
    response.cookies.set(
      INTERNAL_STATS_COOKIE,
      createInternalStatsCookieValue(password),
      internalStatsCookieOptions("/stats"),
    );
  }

  return response;
}

export function GET() {
  return new NextResponse(null, {
    status: 405,
    headers: {
      Allow: "POST",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export async function POST(request: NextRequest) {
  const formData = await request.formData().catch(() => null);
  const password = formData?.get("password");
  return unlock(typeof password === "string" ? password : null);
}
