import { PageContainer } from '@/components/layout/PageContainer';
import { ConnectivityStatus } from '@/components/system/ConnectivityStatus';
import { privatePageMetadata } from '@/lib/seo/metadata';

export const metadata = privatePageMetadata('System status');

export default function StatusPage() {
  return (
    <PageContainer size="sm" className="flex flex-col items-center gap-6 py-16">
      <h1 className="text-2xl font-bold">System status</h1>
      <ConnectivityStatus />
    </PageContainer>
  );
}
