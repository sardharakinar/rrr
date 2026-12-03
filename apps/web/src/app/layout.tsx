import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { seoConfig } from '@/config/seo.config';
import { activeTheme } from '@/config/theme.config';
import { rootMetadata } from '@/lib/seo/metadata';
import { buildCssVariables } from '@/lib/theme/build-css-variables';
import { AuthProvider } from '@/providers/AuthProvider';
import { ToastProvider } from '@/providers/ToastProvider';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = rootMetadata();

export const viewport: Viewport = {
  themeColor: activeTheme.colors.background,
  colorScheme: activeTheme.colorScheme,
};

const themeCss = buildCssVariables(activeTheme);

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang={seoConfig.locale.htmlLang} className={inter.variable}>
      <head>
        <style id="theme-variables" dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body className="min-h-dvh">
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
