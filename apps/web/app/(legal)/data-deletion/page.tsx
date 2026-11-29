import { T } from '@/components/i18n/t';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LEGAL } from '../../../lib/legal';
import { Prose } from '../prose';
import { DeletionStatus } from './status';

export const metadata: Metadata = { title: `Data deletion · ${LEGAL.product}` };

export default async function DataDeletionPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return (
    <Prose title={<T k="legal.deletingData" />} updated={LEGAL.effectiveDate}>
      <p>You can have {LEGAL.product} delete your data in any of these ways.</p>

      <h2>If you have a {LEGAL.product} account</h2>
      <ul>
        <li>
          <strong><T k="ui.dataDeletion.deleteYourAccount" /></strong>{' '}<T k="ui.dataDeletion.signInGoTo" />{' '}<em><T k="ui.dataDeletion.settingsPrivacy" /></em>{' '}<T k="ui.dataDeletion.andChoose" />{' '}<em><T k="ui.settingsPrivacy.deleteMyAccount" /></em>.
          You have 30 days to change your mind; after that we anonymize your profile and remove your access.
        </li>
        <li>
          <strong><T k="ui.dataDeletion.deleteAnOrganization" /></strong> (owners only): <em><T k="ui.dataDeletion.settingsOrganizationDeleteOrganization" /></em>. After 30
          days we permanently delete its workspaces, posts, media, connected accounts, inbox and analytics.
        </li>
        <li>
          <strong><T k="ui.dataDeletion.disconnectASocialAccount" /></strong> <em><T k="ui.dataDeletion.settingsSocialAccountsDisconnect" /></em>. We stop using it and
          revoke its stored access immediately.
        </li>
      </ul>

      <h2><T k="ui.dataDeletion.ifYouConnectedFacebookOr" /></h2>
      <ul>
        <li>
          <T k="ui.dataDeletion.openFacebook" />{' '}<em><T k="ui.dataDeletion.settingsAmpPrivacySettingsApps" /></em> (or Instagram{' '}
          <em><T k="ui.dataDeletion.settingsAppsAndWebsites" /></em>), find {LEGAL.product} and select <em><T k="common.remove" /></em>.
        </li>
        <li>
          <T k="ui.dataDeletion.chooseToDeleteYourData" />
        </li>
        <li><T k="ui.dataDeletion.metaShowsYouAConfirmation" /></li>
      </ul>

      <h2><T k="ui.dataDeletion.byEmail" /></h2>
      <p>
        Write to {LEGAL.privacyEmail} from the email address on your account. We verify the request and complete it within 30
        days. More detail is in our <Link href="/privacy"><T k="legal.privacy" /></Link>.
      </p>

      <h2><T k="ui.dataDeletion.checkARequest" /></h2>
      <DeletionStatus initialCode={code || ''} />
    </Prose>
  );
}
