# Emails Supabase sends for Prayer Warrior

Thirteen emails in the missal look. They are written by `scripts/build-emails.mjs`; change the words there and run it again, rather than editing the HTML by hand.

## Where each one goes

In the Supabase dashboard: Authentication, then Emails (Email Templates). Paste the subject into the subject box and the whole HTML file into the body. The last column gives the field names for the Management API (`PATCH /v1/projects/{ref}/config/auth`).

### Sign-in emails

| Supabase template | File | Subject | Management API fields |
| --- | --- | --- | --- |
| Confirm sign up | `confirm-signup.html` | Finish your Prayer Warrior account | `mailer_subjects_confirmation`, `mailer_templates_confirmation_content` |
| Change email address | `change-email.html` | Confirm your email for Prayer Warrior | `mailer_subjects_email_change`, `mailer_templates_email_change_content` |
| Reset password | `reset-password.html` | Choose a new Prayer Warrior password | `mailer_subjects_recovery`, `mailer_templates_recovery_content` |
| Magic link or OTP | `magic-link.html` | Your Prayer Warrior sign-in link | `mailer_subjects_magic_link`, `mailer_templates_magic_link_content` |
| Invite user | `invite.html` | You are invited to Prayer Warrior | `mailer_subjects_invite`, `mailer_templates_invite_content` |
| Reauthentication | `reauthentication.html` | {{ .Token }} is your Prayer Warrior code | `mailer_subjects_reauthentication`, `mailer_templates_reauthentication_content` |

### Security notices

These are sent only when the notice is switched on for the project.

| Supabase template | File | Subject | Management API fields |
| --- | --- | --- | --- |
| Password changed | `notice-password-changed.html` | Your Prayer Warrior password was changed | `mailer_subjects_password_changed_notification`, `mailer_templates_password_changed_notification_content`, `mailer_notifications_password_changed_enabled` |
| Email address changed | `notice-email-changed.html` | Your Prayer Warrior email was changed | `mailer_subjects_email_changed_notification`, `mailer_templates_email_changed_notification_content`, `mailer_notifications_email_changed_enabled` |
| Sign-in method linked | `notice-identity-linked.html` | A sign-in was added to your Prayer Warrior account | `mailer_subjects_identity_linked_notification`, `mailer_templates_identity_linked_notification_content`, `mailer_notifications_identity_linked_enabled` |
| Sign-in method removed | `notice-identity-unlinked.html` | A sign-in was removed from your Prayer Warrior account | `mailer_subjects_identity_unlinked_notification`, `mailer_templates_identity_unlinked_notification_content`, `mailer_notifications_identity_unlinked_enabled` |
| Phone number changed | `notice-phone-changed.html` | Your Prayer Warrior phone number was changed | `mailer_subjects_phone_changed_notification`, `mailer_templates_phone_changed_notification_content`, `mailer_notifications_phone_changed_enabled` |
| Verification method added | `notice-verification-added.html` | A verification step was added to your Prayer Warrior account | `mailer_subjects_mfa_factor_enrolled_notification`, `mailer_templates_mfa_factor_enrolled_notification_content`, `mailer_notifications_mfa_factor_enrolled_enabled` |
| Verification method removed | `notice-verification-removed.html` | A verification step was removed from your Prayer Warrior account | `mailer_subjects_mfa_factor_unenrolled_notification`, `mailer_templates_mfa_factor_unenrolled_notification_content`, `mailer_notifications_mfa_factor_unenrolled_enabled` |

## Which ones the app uses today

- **Change email address** is the one a guest receives when they create an account with an email address and a password. Supabase treats that as a guest adding an email, so it sends this template, not Confirm sign up. `{{ .Email }}` is empty in that case, which is why this file uses `{{ .NewEmail }}`.
- **Confirm sign up** is sent when someone with no guest session creates an account, and only while Confirm email is switched on.
- **Reset password** is sent from I forgot my password.
- **Password changed** and **Sign-in method linked** are worth switching on.
- Magic link, Invite, Reauthentication and the phone and verification notices are not used by the app yet. They are here so nothing goes out in Supabase's default look.

## Before switching them on

- The links in the footer and the write-to-us link use `{{ .SiteURL }}`, so Site URL must be the live address of the app.
- The sign-in links return to `/settings/you`, which must be in the list of allowed redirect URLs.
- On Supabase's Free plan, a project created on or after June 3, 2026 cannot change templates while it uses the built-in email service. It needs custom SMTP, the Send Email hook or a paid plan.
- Turn off link tracking at the email provider: rewritten links break the sign-in links.
- Some mail scanners open links before the reader does, which uses up a one-time link. If people report expired links, Supabase's guide on email prefetching gives two ways round it.
- The emails have no pictures, so nothing needs hosting. Garamond shows where the reader has it; otherwise Georgia.
