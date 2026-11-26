import type { Metadata } from 'next';
import Link from 'next/link';
import { LEGAL } from '../../../lib/legal';
import { Prose } from '../prose';
import { DeletionStatus } from './status';

export const metadata: Metadata = { title: `Data deletion · ${LEGAL.product}` };

export default function DataDeletionPage({ searchParams }: { searchParams: { code?: string } }) {
  return (
    <Prose title="Deleting your data" updated={LEGAL.effectiveDate}>
      <p>You can have {LEGAL.product} delete your data in any of these ways.</p>

      <h2>If you have a {LEGAL.product} account</h2>
      <ul>
        <li>
          <strong>Delete your account:</strong> sign in, go to <em>Settings → Privacy</em> and choose <em>Delete my account</em>.
          You have 30 days to change your mind; after that we anonymize your profile and remove your access.
        </li>
        <li>
          <strong>Delete an organization</strong> (owners only): <em>Settings → Organization → Delete organization</em>. After 30
          days we permanently delete its workspaces, posts, media, connected accounts, inbox and analytics.
        </li>
        <li>
          <strong>Disconnect a social account:</strong> <em>Settings → Social accounts → Disconnect</em>. We stop using it and
          revoke its stored access immediately.
        </li>
      </ul>

      <h2>If you connected Facebook or Instagram</h2>
      <ul>
        <li>
          Open Facebook <em>Settings &amp; privacy → Settings → Apps and websites</em> (or Instagram{' '}
          <em>Settings → Apps and websites</em>), find {LEGAL.product} and select <em>Remove</em>.
        </li>
        <li>
          Choose to delete your data when asked. Meta notifies us automatically and we delete what we received from Meta for
          you: access tokens, the connected pages and profiles, and their inbox conversations and messages.
        </li>
        <li>Meta shows you a confirmation code. You can check its status below.</li>
      </ul>

      <h2>By email</h2>
      <p>
        Write to {LEGAL.privacyEmail} from the email address on your account. We verify the request and complete it within 30
        days. More detail is in our <Link href="/privacy">Privacy Policy</Link>.
      </p>

      <h2>Check a request</h2>
      <DeletionStatus initialCode={searchParams.code || ''} />
    </Prose>
  );
}
