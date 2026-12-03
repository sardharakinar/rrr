import { AdSlot } from '@/components/ads/AdSlot';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';

export default function SiteLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <AdSlot position="header" className="mt-4 px-4" />
      <main className="flex-1">{children}</main>
      <AdSlot position="footer" className="mb-4 px-4" />
      <SiteFooter />
    </div>
  );
}
