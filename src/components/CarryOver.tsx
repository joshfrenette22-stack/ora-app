"use client";

import { useEffect } from "react";
import { keepCarrying } from "@/lib/carry";

/** Keeps the streak and playlist in step with the person's other phones. Renders nothing. */
export function CarryOver() {
  useEffect(keepCarrying, []);
  return null;
}
