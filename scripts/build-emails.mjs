// Writes the emails Supabase Auth sends for Prayer Warrior into supabase/email-templates/.
// Run: node scripts/build-emails.mjs   Then paste each file into Supabase (see the README there).
import { mkdirSync, writeFileSync } from "node:fs";

const out = new URL("../supabase/email-templates/", import.meta.url);
mkdirSync(out, { recursive: true });

const PAPER = "#FAF6EA", DESK = "#EFE8D6", INK = "#1C1815", SOFT = "#5B5249", RED = "#A51D17", EDGE = "#CBBFA6";
const SERIF = "'EB Garamond',Georgia,'Times New Roman',serif";
const p = (text, extra = "") => `<p style="margin:0 0 16px;font-family:${SERIF};font-size:19px;line-height:1.5;color:${INK};${extra}">${text}</p>`;
const rubric = (text) => p(text, `font-style:italic;color:${RED};`);
const small = (text) => `<p style="margin:0 0 10px;font-family:${SERIF};font-size:15.5px;line-height:1.45;font-style:italic;color:${SOFT};">${text}</p>`;
const button = (label, href) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:8px auto 22px;"><tr><td align="center" bgcolor="${RED}" style="background:${RED};">
<a href="${href}" style="display:inline-block;padding:15px 30px;font-family:${SERIF};font-size:15px;font-weight:bold;letter-spacing:3px;text-transform:uppercase;color:#FFFFFF;text-decoration:none;">${label}</a></td></tr></table>
${small(`If the button does not work, copy this link into your browser:<br><a href="${href}" style="color:${RED};word-break:break-all;">${href}</a>`)}`;
const code = (value) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:8px auto 22px;"><tr><td style="border:1px solid ${INK};padding:4px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="border:1px solid ${INK};padding:14px 26px;font-family:${SERIF};font-size:32px;letter-spacing:8px;color:${INK};">${value}</td></tr></table></td></tr></table>`;
const HELP = `If this was not you, <a href="{{ .SiteURL }}/settings/contact" style="color:${RED};">write to us</a> straight away.`;

function page({ title, preheader, body }) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${title}</title></head>
<body style="margin:0;padding:0;background:${DESK};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${DESK};">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${DESK}" style="background:${DESK};"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;"><tr><td bgcolor="${PAPER}" style="background:${PAPER};border:1px solid ${INK};padding:5px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border:1px solid ${INK};padding:30px 28px 24px;">
<p style="margin:0;text-align:center;font-family:${SERIF};font-size:15px;letter-spacing:5px;text-transform:uppercase;color:${INK};">Prayer Warrior</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:14px 0 4px;"><tr><td style="border-top:2px solid ${RED};border-bottom:1px solid ${RED};height:3px;line-height:3px;font-size:0;">&nbsp;</td></tr></table>
<p style="margin:18px 0 6px;text-align:center;font-family:${SERIF};font-size:24px;line-height:1;color:${RED};">&#10016;</p>
<h1 style="margin:0 0 18px;text-align:center;font-family:${SERIF};font-size:30px;line-height:1.2;font-weight:500;color:${INK};">${title}</h1>
${body}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:10px 0 16px;"><tr><td style="border-top:1px solid ${EDGE};height:1px;line-height:1px;font-size:0;">&nbsp;</td></tr></table>
<p style="margin:0;text-align:center;font-family:${SERIF};font-size:15px;line-height:1.45;font-style:italic;color:${SOFT};">Prayer Warrior &middot; <a href="{{ .SiteURL }}" style="color:${SOFT};">Open the app</a> &middot; <a href="{{ .SiteURL }}/settings/privacy" style="color:${SOFT};">Privacy</a></p>
</td></tr></table></td></tr></table></td></tr></table></body></html>
`;
}

const LINK = "{{ .ConfirmationURL }}";
const emails = [
  // Authentication emails
  { file: "confirm-signup", name: "Confirm sign up", key: "confirmation", subject: "Finish your Prayer Warrior account", title: "Finish your account",
    preheader: "One tap confirms your email address.",
    body: p("Thank you for creating an account. Tap the button to confirm this email address.") + rubric("Open this on the phone where you pray, and you will be signed in there.") + button("Confirm my email", LINK) + small("If you did not create an account, you can ignore this email. Nothing will be kept.") },
  { file: "change-email", name: "Change email address", key: "email_change", subject: "Confirm your email for Prayer Warrior", title: "Confirm your email address",
    preheader: "One tap confirms this address for your account.",
    body: p("Tap the button to confirm <b>{{ .NewEmail }}</b> as the email address for your Prayer Warrior account.") + rubric("Your name and your prayer count stay with your account.") + button("Confirm this email", LINK) + small("If you did not ask for this, you can ignore this email. Nothing will change.") },
  { file: "reset-password", name: "Reset password", key: "recovery", subject: "Choose a new Prayer Warrior password", title: "Choose a new password",
    preheader: "Tap to choose a new password.",
    body: p("We were asked for a new password for the account at <b>{{ .Email }}</b>. Tap the button to choose one.") + button("Choose a new password", LINK) + small("The link works once and does not last long. If you did not ask for this, ignore this email and your password stays as it is.") },
  { file: "magic-link", name: "Magic link or OTP", key: "magic_link", subject: "Your Prayer Warrior sign-in link", title: "Sign in",
    preheader: "Tap to sign in. No password needed.",
    body: p("Tap the button to sign in to Prayer Warrior.") + button("Sign me in", LINK) + p("Or enter this code in the app:", "text-align:center;") + code("{{ .Token }}") + small("The link and the code work once and do not last long. If you did not ask to sign in, ignore this email.") },
  { file: "invite", name: "Invite user", key: "invite", subject: "You are invited to Prayer Warrior", title: "You are invited",
    preheader: "An app of Catholic prayers, readings and devotions.",
    body: p("You have been invited to Prayer Warrior, an app of Catholic prayers, readings and devotions.") + rubric("Pray the Rosary, the Hours and the day&rsquo;s Mass readings, read aloud if you wish.") + button("Accept the invitation", LINK) + small("If you were not expecting this, you can ignore this email.") },
  { file: "reauthentication", name: "Reauthentication", key: "reauthentication", subject: "{{ .Token }} is your Prayer Warrior code", title: "Your code",
    preheader: "Enter this code in the app to continue.",
    body: p("Enter this code in Prayer Warrior to continue:", "text-align:center;") + code("{{ .Token }}") + small("The code works once and does not last long. " + HELP) },
  // Security notifications
  { file: "notice-password-changed", name: "Password changed", key: "password_changed_notification", notice: "password_changed", subject: "Your Prayer Warrior password was changed", title: "Your password was changed",
    preheader: "A note for your records.",
    body: p("The password for the account at <b>{{ .Email }}</b> was just changed.") + p("If you changed it, there is nothing more to do.") + small(HELP + " You can also choose a new password from the sign-in page.") },
  { file: "notice-email-changed", name: "Email address changed", key: "email_changed_notification", notice: "email_changed", subject: "Your Prayer Warrior email was changed", title: "Your email address was changed",
    preheader: "A note for your records.",
    body: p("The email address for your account was changed from <b>{{ .OldEmail }}</b> to <b>{{ .Email }}</b>.") + p("If you changed it, there is nothing more to do.") + small(HELP) },
  { file: "notice-identity-linked", name: "Sign-in method linked", key: "identity_linked_notification", notice: "identity_linked", subject: "A sign-in was added to your Prayer Warrior account", title: "A way to sign in was added",
    preheader: "A note for your records.",
    body: p("Your <b>{{ .Provider }}</b> sign-in was added to the account at <b>{{ .Email }}</b>. You can now sign in with it.") + small(HELP) },
  { file: "notice-identity-unlinked", name: "Sign-in method removed", key: "identity_unlinked_notification", notice: "identity_unlinked", subject: "A sign-in was removed from your Prayer Warrior account", title: "A way to sign in was removed",
    preheader: "A note for your records.",
    body: p("Your <b>{{ .Provider }}</b> sign-in was removed from the account at <b>{{ .Email }}</b>. It can no longer be used to sign in.") + small(HELP) },
  { file: "notice-phone-changed", name: "Phone number changed", key: "phone_changed_notification", notice: "phone_changed", subject: "Your Prayer Warrior phone number was changed", title: "Your phone number was changed",
    preheader: "A note for your records.",
    body: p("The phone number for your account was changed from <b>{{ .OldPhone }}</b> to <b>{{ .Phone }}</b>.") + small(HELP) },
  { file: "notice-verification-added", name: "Verification method added", key: "mfa_factor_enrolled_notification", notice: "mfa_factor_enrolled", subject: "A verification step was added to your Prayer Warrior account", title: "A verification step was added",
    preheader: "A note for your records.",
    body: p("A second step for signing in ({{ .FactorType }}) was added to the account at <b>{{ .Email }}</b>.") + small(HELP) },
  { file: "notice-verification-removed", name: "Verification method removed", key: "mfa_factor_unenrolled_notification", notice: "mfa_factor_unenrolled", subject: "A verification step was removed from your Prayer Warrior account", title: "A verification step was removed",
    preheader: "A note for your records.",
    body: p("A second step for signing in ({{ .FactorType }}) was removed from the account at <b>{{ .Email }}</b>.") + small(HELP) },
];

for (const e of emails) writeFileSync(new URL(`${e.file}.html`, out), page(e));

const row = (e) => `| ${e.name} | \`${e.file}.html\` | ${e.subject.replace(/\|/g, "\\|")} | \`mailer_subjects_${e.key}\`, \`mailer_templates_${e.key}_content\`${e.notice ? `, \`mailer_notifications_${e.notice}_enabled\`` : ""} |`;
writeFileSync(new URL("README.md", out), `# Emails Supabase sends for Prayer Warrior

Thirteen emails in the missal look. They are written by \`scripts/build-emails.mjs\`; change the words there and run it again, rather than editing the HTML by hand.

## Where each one goes

In the Supabase dashboard: Authentication, then Emails (Email Templates). Paste the subject into the subject box and the whole HTML file into the body. The last column gives the field names for the Management API (\`PATCH /v1/projects/{ref}/config/auth\`).

### Sign-in emails

| Supabase template | File | Subject | Management API fields |
| --- | --- | --- | --- |
${emails.filter((e) => !e.notice).map(row).join("\n")}

### Security notices

These are sent only when the notice is switched on for the project.

| Supabase template | File | Subject | Management API fields |
| --- | --- | --- | --- |
${emails.filter((e) => e.notice).map(row).join("\n")}

## Which ones the app uses today

- **Change email address** is the one a guest receives when they create an account with an email address and a password. Supabase treats that as a guest adding an email, so it sends this template, not Confirm sign up. \`{{ .Email }}\` is empty in that case, which is why this file uses \`{{ .NewEmail }}\`.
- **Confirm sign up** is sent when someone with no guest session creates an account, and only while Confirm email is switched on.
- **Reset password** is sent from I forgot my password.
- **Password changed** and **Sign-in method linked** are worth switching on.
- Magic link, Invite, Reauthentication and the phone and verification notices are not used by the app yet. They are here so nothing goes out in Supabase's default look.

## Before switching them on

- The links in the footer and the write-to-us link use \`{{ .SiteURL }}\`, so Site URL must be the live address of the app.
- The sign-in links return to \`/settings/you\`, which must be in the list of allowed redirect URLs.
- On Supabase's Free plan, a project created on or after June 3, 2026 cannot change templates while it uses the built-in email service. It needs custom SMTP, the Send Email hook or a paid plan.
- Turn off link tracking at the email provider: rewritten links break the sign-in links.
- Some mail scanners open links before the reader does, which uses up a one-time link. If people report expired links, Supabase's guide on email prefetching gives two ways round it.
- The emails have no pictures, so nothing needs hosting. Garamond shows where the reader has it; otherwise Georgia.
`);
console.log(`${emails.length} emails written`);
