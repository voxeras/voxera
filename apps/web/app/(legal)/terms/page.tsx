import type { Metadata } from 'next';
import Link from 'next/link';
import { LEGAL } from '../../../lib/legal';
import { Prose } from '../prose';

export const metadata: Metadata = { title: `Terms of Service · ${LEGAL.product}` };

export default function TermsPage() {
  return (
    <Prose title="Terms of Service" updated={LEGAL.effectiveDate}>
      <p>
        These terms are an agreement between you (or the organization you represent) and {LEGAL.entity} for use of{' '}
        {LEGAL.product}. By creating an account or using the Service you accept them. If you accept on behalf of an
        organization, you confirm you have authority to bind it.
      </p>

      <h2>1. The Service</h2>
      <p>
        {LEGAL.product} helps teams plan, publish, monitor and analyze social media. Features depend on your plan. We may
        improve or change features; we will not materially reduce a paid feature during a billing period you have paid for.
      </p>

      <h2>2. Accounts</h2>
      <ul>
        <li>Give accurate information and keep your credentials secure. You are responsible for activity under your account.</li>
        <li>Organization owners and admins control their members’ access and the content in their workspaces.</li>
        <li>Tell us promptly at {LEGAL.supportEmail} if you suspect unauthorized access.</li>
      </ul>

      <h2>3. Social networks</h2>
      <p>
        When you connect a social account you authorize us to act on it as you direct, for example publishing posts or
        replying to messages. You must have the right to manage those accounts and must follow each network’s own terms and
        policies. Networks can change or limit their APIs; we are not responsible for features they withdraw, but we will
        tell you when it affects the Service.
      </p>

      <h2>4. Your content</h2>
      <p>
        You keep ownership of content you upload or create. You grant us a limited license to host, process, transmit and
        display it only to provide the Service. You are responsible for your content and confirm you have the rights to
        publish it.
      </p>

      <h2>5. Acceptable use</h2>
      <p>You will not use the Service to:</p>
      <ul>
        <li>post spam, automate fake engagement, or run misleading or coordinated inauthentic campaigns;</li>
        <li>publish unlawful, infringing, hateful, harassing or sexually exploitative content;</li>
        <li>collect personal data from social networks beyond what their policies allow;</li>
        <li>probe, overload or disrupt the Service, or bypass plan limits or security controls;</li>
        <li>resell the Service without a written agreement with us.</li>
      </ul>
      <p>We may suspend accounts that break these rules, with notice where practical.</p>

      <h2>6. AI features</h2>
      <p>
        AI suggestions can be wrong. Review AI-generated text before you publish or send it; you are responsible for what you
        publish. We do not use your content to train AI models.
      </p>

      <h2>7. Plans, billing and cancellation</h2>
      <ul>
        <li>Paid plans renew automatically each month or year until cancelled. Prices and taxes are shown before you pay.</li>
        <li>You can cancel any time in Settings → Billing; access continues until the end of the paid period.</li>
        <li>Fees are non-refundable except where the law requires or we agree otherwise in writing.</li>
        <li>We will give at least 30 days’ notice of price changes, which apply from your next renewal.</li>
        <li>If payment fails we may limit the account after reminders; your data is kept for 30 days so you can resolve it.</li>
      </ul>

      <h2>8. Privacy</h2>
      <p>
        Our <Link href="/privacy">Privacy Policy</Link> explains how we handle personal data. Where we process personal
        data on your organization’s behalf, we act as its processor; a data processing agreement is available on request.
      </p>

      <h2>9. Availability and support</h2>
      <p>
        We aim for high availability but the Service is provided without a guaranteed uptime unless your plan or a written
        agreement includes a service level.
      </p>

      <h2>10. Termination</h2>
      <p>
        You may stop using the Service and delete your account at any time. We may end these terms if you materially breach
        them and do not fix the breach within 15 days of notice, or immediately for serious abuse. After termination you can
        export your data for 30 days, after which we delete it as described in the Privacy Policy.
      </p>

      <h2>11. Disclaimers and liability</h2>
      <p>
        Except as expressly stated, the Service is provided “as is”. To the extent the law allows, neither party is liable for
        indirect or consequential losses, lost profits or lost data, and each party’s total liability is limited to the fees
        you paid us in the 12 months before the claim. These limits do not apply to fraud, wilful misconduct, or liability
        that cannot be limited by law.
      </p>

      <h2>12. Changes to these terms</h2>
      <p>
        We may update these terms. For material changes we will notify account owners at least 30 days in advance. Continuing
        to use the Service after changes take effect means you accept them.
      </p>

      <h2>13. Governing law</h2>
      <p>These terms are governed by {LEGAL.governingLaw}.</p>

      <h2>14. Contact</h2>
      <p>
        {LEGAL.entity}, {LEGAL.address}. {LEGAL.supportEmail}.
      </p>
    </Prose>
  );
}
