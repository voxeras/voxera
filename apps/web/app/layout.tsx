import type { Metadata } from 'next';
import {
  Plus_Jakarta_Sans,
  Noto_Sans_Devanagari,
  Noto_Sans_Tamil,
  Noto_Sans_Telugu,
  Noto_Sans_Gujarati,
  Noto_Sans_Bengali,
  Noto_Sans_Malayalam,
  Noto_Sans_Kannada,
  Noto_Sans_Oriya,
} from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const deva = Noto_Sans_Devanagari({ subsets: ['devanagari'], weight: ['400', '600', '700'], variable: '--font-deva', display: 'swap' });
const tamil = Noto_Sans_Tamil({ subsets: ['tamil'], weight: ['400', '600', '700'], variable: '--font-tamil', display: 'swap' });
const telugu = Noto_Sans_Telugu({ subsets: ['telugu'], weight: ['400', '600', '700'], variable: '--font-telugu', display: 'swap' });
const gujarati = Noto_Sans_Gujarati({ subsets: ['gujarati'], weight: ['400', '600', '700'], variable: '--font-gujarati', display: 'swap' });
const bengali = Noto_Sans_Bengali({ subsets: ['bengali'], weight: ['400', '600', '700'], variable: '--font-bengali', display: 'swap' });
const malayalam = Noto_Sans_Malayalam({ subsets: ['malayalam'], weight: ['400', '600', '700'], variable: '--font-malayalam', display: 'swap' });
const kannada = Noto_Sans_Kannada({ subsets: ['kannada'], weight: ['400', '600', '700'], variable: '--font-kannada', display: 'swap' });
const oriya = Noto_Sans_Oriya({ subsets: ['oriya'], weight: ['400', '600', '700'], variable: '--font-oriya', display: 'swap' });

export const metadata: Metadata = {
  title: 'Voxera — Social Media Management',
  description: 'Next-generation social media management platform for teams and enterprises.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('voxera-theme')||'system';var dark=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',dark);if(localStorage.getItem('voxera-density')==='compact')document.documentElement.classList.add('density-compact');var l=localStorage.getItem('voxera-locale')||'en';document.documentElement.lang=l;document.documentElement.dataset.locale=l;}catch(e){}})();`,
          }}
        />
      </head>
      <body className={`${sans.variable} ${deva.variable} ${tamil.variable} ${telugu.variable} ${gujarati.variable} ${bengali.variable} ${malayalam.variable} ${kannada.variable} ${oriya.variable} font-sans`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
