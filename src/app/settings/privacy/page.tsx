import Link from "next/link";
import { Divider } from "@/components/Missal";
import { CONTACT_EMAIL, PRIVACY_CHANGED } from "../blanks";
import "../settings.css";

const GROUP: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 12 };

function Kept({ what, children }: { what: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="sc" style={{ margin: 0, fontSize: 20, fontWeight: 700, lineHeight: 1.2 }}>{what}</h3>
      <p style={{ marginTop: 2 }}>{children}</p>
    </div>
  );
}

/** What is kept, and where (design/boards/Privacy.html). Each line here was checked
 *  against the code; where the board said less than the app does, the line says more. */
export default function PrivacyPage() {
  const foot = [CONTACT_EMAIL && `Questions: ${CONTACT_EMAIL}.`, PRIVACY_CHANGED && `Last changed ${PRIVACY_CHANGED}.`].filter(Boolean).join(" ");
  return (
    <div className="gut set-page">
      <header style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 className="h1" style={{ fontSize: 34 }}>Privacy</h1>
        <p style={{ fontStyle: "italic" }}>Prayer Warrior has no ads. You can use it without signing in.</p>
      </header>
      <Divider />

      <section style={GROUP}>
        <h2 className="caps red" style={{ margin: 0, fontSize: 14 }}>Kept on this phone only</h2>
        <Kept what="Your Confession marks">What you mark in the examination never leaves your phone.</Kept>
        <Kept what="Your settings">Text size, night pages, voice, music and reading speed.</Kept>
        {/* Not on the board, but kept: the page says it lists everything. */}
        <Kept what="Your place">Where you stopped in the Rosary, in the Bible or in a recording, the chapters you have read and the verses you keep.</Kept>
      </section>

      <section style={GROUP}>
        <h2 className="caps red" style={{ margin: 0, fontSize: 14 }}>Sent to our server</h2>
        <Kept what="Your first name">Only if you give one. It is kept under a random number.</Kept>
        <Kept what="Your account">If you sign in with Apple, Google or an email address, your sign-in details and email are linked to that number, with the day you accepted the terms. A password is kept only in scrambled form. Your prayers are not sent to Apple or Google.</Kept>
        <Kept what="Notes you send">We keep your note and any reply address separately from your account. Deleting your account leaves these notes in place. We use a scrambled network address to limit notes each day.</Kept>
        <Kept what="A count of prayers">Each prayer you finish is counted under that same number, with which prayer it was and how long it took, for the total of prayers offered together.</Kept>
        {/* The board leaves out that they are otherwise kept on the phone. */}
        <Kept what="Your streak and playlist">Kept on this phone. Sent only if you use a code for another phone. Anyone with the code can see and change them.</Kept>
      </section>

      <section style={GROUP}>
        <h2 className="caps red" style={{ margin: 0, fontSize: 14 }}>Sent to others</h2>
        <Kept what="Words to be read aloud">When you tap Listen or a word to start reading aloud, the text of the prayer or reading goes to the voice service. Nothing about you goes with it.</Kept>
        <Kept what="Reminders">These are made in your phone&rsquo;s own calendar. The app does not see it.</Kept>
      </section>

      <div className="box">
        <div style={{ display: "flex", flexDirection: "column", gap: 10, textAlign: "center" }}>
          <h2 className="h2">Your data on our server</h2>
          <p>Remove your name, your count and your code from our server.</p>
          <Link className="btn btn2" href="/settings/delete" style={{ color: "var(--red)", borderColor: "var(--red)" }}>Delete my data</Link>
        </div>
      </div>

      {foot && <p className="soft" style={{ fontStyle: "italic", fontSize: 16.5 }}>{foot}</p>}
    </div>
  );
}
