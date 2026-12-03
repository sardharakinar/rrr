import { PageContainer } from '@/components/layout/PageContainer';
import { ProfileView } from '@/components/profile/ProfileView';
import { privatePageMetadata } from '@/lib/seo/metadata';

export const metadata = privatePageMetadata('Your profile', { follow: false });

export default function ProfilePage() {
  return (
    <PageContainer size="md" className="py-12">
      <ProfileView />
    </PageContainer>
  );
}
