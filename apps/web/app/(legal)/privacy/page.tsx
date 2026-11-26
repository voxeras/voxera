import type { Metadata } from 'next';
import Link from 'next/link';
import { LEGAL } from '../../../lib/legal';
import { Prose } from '../prose';

export const metadata: Metadata = { title: `Privacy Policy · ${LEGAL.product}` };

export default function PrivacyPage() {
  return (
    <Prose title="Privacy Policy" updated={LEGAL.effectiveDate}>
      <p>
        This policy explains what personal data {LEGAL.product} (“we”, operated by {LEGAL.entity}, {LEGAL.address}) collects,
        why, who we share it with, and the choices you have. It applies to our website, web app, mobile apps and browser
        extension (together, the “Service”).
      </p>

      <h2>1. Data we collect</h2>
      <h3>Account and organization data</h3>
      <ul>
        <li>Name, email address, password (stored only as a salted hash), language, time zone and profile photo.</li>
        <li>Your organization, workspaces, team members, roles and invitations.</li>
        <li>If your company uses single sign-on, the identity details your provider sends us (name, email, group).</li>
      </ul>
      <h3>Connected social accounts</h3>
      <p>
        When you connect a social network (for example Facebook, Instagram, LinkedIn, X, YouTube, TikTok, Pinterest,
        Threads, Google Business Profile), you authorize us through that network’s login. We then receive and store:
      </p>
      <ul>
        <li>Access tokens, encrypted at rest with AES-256-GCM. We never see or store your social network passwords.</li>
        <li>Basic profile details of the connected page, profile or channel: id, name, username, picture and link.</li>
        <li>For Facebook and Instagram, the app-scoped id of the person who connected the account, so we can honor deletion requests.</li>
        <li>Posts, comments, messages, mentions and reviews on those accounts, so your team can read and reply in the inbox.</li>
        <li>Performance metrics such as reach, impressions, engagement and follower counts.</li>
      </ul>
      <p>We only request the permissions needed for the features you use, and only act on accounts you connect.</p>
      <h3>Content you create</h3>
      <p>Drafts, scheduled posts, media files, captions, notes, reports, links and other content you or your team add.</p>
      <h3>Billing</h3>
      <p>
        Plan, invoices and billing address. Card and UPI details are collected directly by our payment processors
        (Stripe, Razorpay or PayPal); we do not receive full card numbers.
      </p>
      <h3>Usage and device data</h3>
      <p>
        IP address, browser and device type, pages visited, actions taken and error logs, used for security, debugging and
        improving the Service. Mobile push notification tokens if you enable notifications.
      </p>

      <h2>2. How we use data</h2>
      <ul>
        <li>To provide the Service: publish and schedule posts, show your inbox and analytics, run reports and automations.</li>
        <li>To secure accounts: sign-in, two-step verification, fraud and abuse prevention, audit logs.</li>
        <li>To bill you and enforce your plan’s limits.</li>
        <li>To send service emails such as invitations, approvals, alerts and receipts. Marketing emails only with your consent.</li>
        <li>To improve the Service using aggregated, de-identified usage data.</li>
      </ul>
      <p>
        <strong>AI features.</strong> When you use AI writing, reply suggestions or analysis, the relevant text is sent to the
        AI provider your organization has selected to generate a result. We do not use your content or social data to train
        AI models.
      </p>
      <p>
        <strong>Google user data.</strong> {LEGAL.product}’s use and transfer of information received from Google APIs
        (including YouTube and Google Business Profile) adheres to the{' '}
        <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">
          Google API Services User Data Policy
        </a>
        , including the Limited Use requirements.
      </p>
      <p>We do not sell personal data, and we do not use data from social platforms for advertising profiles.</p>

      <h2>3. Who we share data with</h2>
      <ul>
        <li><strong>Social networks</strong>, when you publish, reply or request data, as you instruct.</li>
        <li><strong>Service providers</strong> who process data for us: cloud hosting and databases, file storage, email delivery, payment processors, error monitoring and AI providers. They may only use it to provide their service to us.</li>
        <li><strong>Your organization.</strong> Workspace content and activity are visible to members according to their roles. Clients you invite to approval links or the client portal see only what you share with them.</li>
        <li><strong>Legal reasons</strong>, when required by law or to protect the rights and safety of users and the public.</li>
        <li><strong>Business transfers</strong>, if we are involved in a merger or acquisition, under this policy’s protections.</li>
      </ul>

      <h2>4. Retention</h2>
      <ul>
        <li>Account and workspace data is kept while your account is active.</li>
        <li>When you disconnect a social account, we immediately revoke its stored access tokens so they can no longer be used.</li>
        <li>When you delete your account, there is a 30-day grace period in which you can cancel. After it, we anonymize your profile, end your sessions and remove your memberships. If you were the only owner of an organization with other members, ownership passes to one of its admins.</li>
        <li>When an organization is deleted, we keep it for 30 days so it can be restored, then permanently delete its workspaces, content, media files, connected accounts, inbox and analytics. Billing records are kept as tax and accounting law requires.</li>
        <li>Database backups are kept for 30 days, so deleted data leaves our backups within 30 days of deletion.</li>
        <li>Audit logs stay with your organization’s data and are deleted with it.</li>
      </ul>

      <h2>5. Deleting your data</h2>
      <p>
        You can delete your account from <em>Settings → Privacy</em>, export your data from the same page, or email{' '}
        {LEGAL.privacyEmail}. If you connected Facebook or Instagram and remove {LEGAL.product} from your Facebook or
        Instagram settings, we receive the request automatically and delete the data we obtained from Meta.{' '}
        <Link href="/data-deletion">How data deletion works</Link>.
      </p>

      <h2>6. Security</h2>
      <p>
        Data is encrypted in transit (TLS) and sensitive fields such as tokens are encrypted at rest. Access is limited by
        role, staff access requires two-step verification, and administrative actions are logged. No system is perfectly
        secure; if we learn of a breach affecting you, we will notify you and the authorities as the law requires.
      </p>

      <h2>7. International transfers</h2>
      <p>
        We and our providers may process data in countries other than yours. Where required, we use safeguards such as
        Standard Contractual Clauses. Enterprise customers can choose a data residency region.
      </p>

      <h2>8. Your rights</h2>
      <p>
        Depending on where you live (including under the EU/UK GDPR, India’s Digital Personal Data Protection Act and US
        state laws), you may have the right to access, correct, delete, export or restrict use of your personal data, to
        withdraw consent, and to complain to a data protection authority. Contact {LEGAL.privacyEmail}; we respond within 30
        days. If your organization manages your account, we may refer your request to them.
      </p>

      <h2>9. Cookies</h2>
      <p>
        We use essential cookies to keep you signed in and secure the Service, and preferences such as theme and language.
        We do not use third-party advertising cookies.
      </p>

      <h2>10. Children</h2>
      <p>The Service is for businesses and is not directed to anyone under 16. We do not knowingly collect their data.</p>

      <h2>11. Changes</h2>
      <p>
        We will post changes here and update the effective date. For material changes we will notify account owners by email
        or in the app before they take effect.
      </p>

      <h2>12. Contact</h2>
      <p>
        {LEGAL.entity}, {LEGAL.address}. Privacy questions and requests: {LEGAL.privacyEmail}. Everything else:{' '}
        {LEGAL.supportEmail}.
      </p>
    </Prose>
  );
}
