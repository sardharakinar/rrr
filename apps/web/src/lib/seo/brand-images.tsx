import { ImageResponse } from 'next/og';
import { activeTheme } from '@/config/theme.config';
import { seoConfig } from '@/config/seo.config';

const colors = activeTheme.colors;

const ICON_PATHS = [
  'M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z',
  'M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1',
];

function BrandMark({ size, radius }: { size: number; radius: number }) {
  const glyph = Math.round(size * 0.56);
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundImage: `linear-gradient(135deg, ${colors.primary}, ${colors.accent})`,
      }}
    >
      <svg
        width={glyph}
        height={glyph}
        viewBox="0 0 24 24"
        fill="none"
        stroke={colors.foreground}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ICON_PATHS.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </div>
  );
}

export function brandIconResponse(size: number): ImageResponse {
  return new ImageResponse(<BrandMark size={size} radius={Math.round(size * 0.22)} />, { width: size, height: size });
}

export function socialImageResponse(): ImageResponse {
  const { width, height } = seoConfig.socialImage;
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 80,
          backgroundColor: colors.background,
          backgroundImage: `radial-gradient(circle at 85% 0%, ${colors.primary}66, transparent 55%), radial-gradient(circle at 0% 100%, ${colors.accent}33, transparent 50%)`,
          color: colors.foreground,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <BrandMark size={88} radius={22} />
          <div style={{ fontSize: 44, fontWeight: 700 }}>{seoConfig.siteName}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>
            Random video &amp; text chat with strangers
          </div>
          <div style={{ fontSize: 34, color: colors.muted }}>Free, no sign-up, nothing recorded.</div>
        </div>
      </div>
    ),
    { width, height },
  );
}
