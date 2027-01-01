import Link from "next/link";
import { Divider } from "@/components/Missal";
import { TERMS_VERSION } from "@/components/account/AccountFlow";
import { CONTACT_EMAIL } from "../blanks";
import "../settings.css";

const GROUP: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 8 };
const HEAD: React.CSSProperties = { margin: 0, fontSize: 14 };

/** The terms someone accepts when they create an account. Plain words, to be read by a lawyer before launch. */
export default function TermsPage() {
  const changed = new Date(`${TERMS_VERSION}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  return (
    <div className="gut set-page">
      <header style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 className="h1" style={{ fontSize: 34 }}>Terms</h1>
        <p style={{ fontStyle: "italic" }}>What you agree to when you create an account.</p>
      </header>
      <Divider />

      <section style={GROUP}>
        <h2 className="caps red" style={HEAD}>The app</h2>
        <p>Prayer Warrior is a book of Catholic prayers, readings and devotions. It is free to use, and you can use it without an account.</p>
        <p>It is an aid to prayer. It does not replace the sacraments, your parish or the advice of a priest.</p>
      </section>

      <section style={GROUP}>
        <h2 className="caps red" style={HEAD}>Your account</h2>
        <p>An account keeps your name and your prayer count. You must be at least 13 years old to create one.</p>
        <p>Keep your password to yourself. You are responsible for what is done with your account.</p>
        <p>You can delete your account at any time from <Link href="/settings/delete" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>Delete my data</Link>.</p>
      </section>

      <section style={GROUP}>
        <h2 className="caps red" style={HEAD}>Using it fairly</h2>
        <p>Do not try to break the app, get into another person&rsquo;s account, or copy its contents in bulk.</p>
        <p>Notes you send us must be your own words and must not be abusive. We may close an account that is used to harm the app or other people.</p>
      </section>

      <section style={GROUP}>
        <h2 className="caps red" style={HEAD}>The texts and pictures</h2>
        <p>The prayers and readings come from the sources listed on <Link href="/settings/about" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>About and sources</Link>. They are for your own prayer. The design, engravings and recordings of the app may not be reused without permission.</p>
      </section>

      <section style={GROUP}>
        <h2 className="caps red" style={HEAD}>No promises</h2>
        <p>We work to keep the texts correct and the app running, but it is offered as it is. It may have mistakes, and it may be unavailable at times. To the extent the law allows, we are not liable for loss that comes from using it.</p>
      </section>

      <section style={GROUP}>
        <h2 className="caps red" style={HEAD}>Your privacy</h2>
        <p>What is kept, and where, is set out on the <Link href="/settings/privacy" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>Privacy</Link> page.</p>
      </section>

      <section style={GROUP}>
        <h2 className="caps red" style={HEAD}>Changes</h2>
        <p>If these terms change in a way that matters, the app will ask you to accept them again.</p>
      </section>

      <p className="soft" style={{ fontStyle: "italic", fontSize: 17, textAlign: "center" }}>
        {CONTACT_EMAIL && `Questions: ${CONTACT_EMAIL}. `}Last changed {changed}.
      </p>
    </div>
  );
}
