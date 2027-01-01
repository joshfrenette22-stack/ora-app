"use client";

import { AccountFlow } from "@/components/account/AccountFlow";
import "../settings.css";

/** Signing in, creating an account, and the account itself. */
export default function AccountPage() {
  return (
    <div className="gut set-page">
      <AccountFlow />
    </div>
  );
}
