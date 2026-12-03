import { appConfig, type AdSlotPosition } from '@/config/app.config';
import { cn } from '@/lib/utils/cn';

const slotLayout: Record<AdSlotPosition, string> = {
  header: 'mx-auto w-full max-w-[728px] min-h-[90px]',
  belowStage: 'mx-auto w-full max-w-[728px] min-h-[90px]',
  sidebar: 'w-full min-h-[250px]',
  footer: 'mx-auto w-full max-w-[728px] min-h-[90px]',
};

export function AdSlot({ position, className }: { position: AdSlotPosition; className?: string }) {
  if (!appConfig.ads.enabled || !appConfig.ads.slots[position]) {
    return null;
  }
  return (
    <aside
      aria-label="Advertisement"
      data-ad-slot={position}
      className={cn('grid place-items-center rounded-xl border border-dashed border-border text-xs text-muted', slotLayout[position], className)}
    >
      Advertisement
    </aside>
  );
}
