import { Globe2 } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { CountryLabel } from '@/components/ui/CountryFlag';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import type { CountryCount } from '@/shared/admin.types';

export function CountryTable({ countries, limit }: { countries: CountryCount[] | null; limit?: number }) {
  const rows = countries ? (limit ? countries.slice(0, limit) : countries) : null;
  const max = rows && rows.length > 0 ? Math.max(...rows.map((row) => row.count)) : 1;

  return (
    <Card>
      <CardHeader title="Active users by country" description="Approximate, from live connections only." />
      {rows === null ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-8" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon={Globe2} title="No active users" description="Country stats appear when people connect." />
      ) : (
        <table className="w-full text-sm">
          <thead className="sr-only">
            <tr>
              <th scope="col">Country</th>
              <th scope="col">Active users</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.code ?? 'unknown'} className="border-b border-border/60 last:border-0">
                <td className="py-2.5 pr-3">
                  <div className="space-y-1.5">
                    <CountryLabel code={row.code} />
                    <div className="h-1.5 overflow-hidden rounded-full bg-background" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-linear-to-r from-primary to-accent transition-[width] duration-500"
                        style={{ width: `${(row.count / max) * 100}%` }}
                      />
                    </div>
                  </div>
                </td>
                <td className="w-20 py-2.5 text-right align-top font-semibold tabular-nums">
                  {row.count}
                  <span className="ml-1 text-xs font-normal text-muted">users</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
