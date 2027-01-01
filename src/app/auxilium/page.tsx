"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** The old address of this part of the book: it goes on to Prayers for Protection. */
export default function MovedPage() {
  const router = useRouter();
  useEffect(() => { router.replace("/protection"); }, [router]);
  return null;
}
