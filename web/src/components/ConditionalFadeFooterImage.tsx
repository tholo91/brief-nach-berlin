"use client";

import { usePathname } from "next/navigation";
import FadeFooterImage from "./FadeFooterImage";

export default function ConditionalFadeFooterImage() {
  const pathname = usePathname();

  // Diese Seiten setzen eigene Footer-Bilder oder Hintergründe.
  if (pathname.startsWith("/kampagne") || pathname === "/ngo-briefkampagne" || pathname === "/schule" || pathname === "/schreib-merz" || pathname === "/weihnachten") {
    return null;
  }

  return <FadeFooterImage variant="content" />;
}
