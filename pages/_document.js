// pages/_document.js
// Καθολικά <head> tags για όλες τις σελίδες:
// - apple-touch-icon (ΑΠΑΡΑΙΤΗΤΟ για το iOS «Προσθήκη στην οθόνη Αφετηρίας»)
// - manifest (Android/Chrome PWA)
// - theme-color
import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
  return (
    <Html lang="el">
      <Head>
        {/* Εικονίδιο εφαρμογής για iOS — το iOS αγνοεί το manifest, διαβάζει ΜΟΝΟ αυτό */}
        <link rel="apple-touch-icon" href="/icon-512.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icon-512.png" />
        <link rel="apple-touch-icon" sizes="192x192" href="/icon-192.png" />

        {/* Εικονίδιο browser / favicon */}
        <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
        <link rel="icon" type="image/png" sizes="512x512" href="/icon-512.png" />
        <link rel="shortcut icon" href="/icon-192.png" />

        {/* PWA manifest (Android/Chrome) */}
        <link rel="manifest" href="/manifest.json" />

        {/* iOS standalone behaviour */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="ΛΕΒΙΑΘΑΝ" />
        <meta name="mobile-web-app-capable" content="yes" />

        {/* Χρώμα γραμμής κατάστασης / theme */}
        <meta name="theme-color" content="#1a1a1a" />

        {/* Χρώματα θέματος (φωτεινό / νυχτερινό) — χρησιμοποιούνται από την κεντρική σελίδα */}
        <style dangerouslySetInnerHTML={{ __html: `:root{--paper:#faf9f5;--side:#f3f1ea;--card:#ffffff;--soft:#f7f5ef;--soft2:#f0ede4;--line:#e8e4d8;--line2:#e0dcd0;--lineHi:#d9d3c1;--ink:#2f2b22;--ink2:#5c564a;--muted:#7a7464;--faint:#a59f8e;--olive:#8a7d4a;--accent:#c96442;--accentSoft:#f6e6de;--accentLine:#ecd3c6;--accentFaint:#fcf6f2;--sage:#5f7a5a;--sageSoft:#e8efe4;--sageLine:#d3dfcd;--sageFaint:#f5f8f2;--okSoft:#f0fdf4;--okInk:#15803d;--badSoft:#fef2f2;--badInk:#b91c1c;--badLine:#f1c4c4;--okLine:#b9d8bf;--plum:#8a4a7d;--plumSoft:#f3e3f0;--teal:#3d6b7a;--tealSoft:#dbe9ee}:root[data-theme="dark"]{--paper:#262624;--side:#1f1e1d;--card:#30302e;--soft:#2b2a27;--soft2:#383732;--line:#3e3d38;--line2:#45443e;--lineHi:#55534c;--ink:#ece9e1;--ink2:#c9c5bb;--muted:#a6a39a;--faint:#7f7c73;--olive:#c4b47f;--accent:#d97757;--accentSoft:#4a2f25;--accentLine:#6b4031;--accentFaint:#33251f;--sage:#94b58b;--sageSoft:#2e3a2b;--sageLine:#46573f;--sageFaint:#283025;--okSoft:#1e3325;--okInk:#74d095;--badSoft:#3a2323;--badInk:#f19292;--badLine:#6b3434;--okLine:#3f6b4a;--plum:#d7a3cb;--plumSoft:#3b2a37;--teal:#93c1cf;--tealSoft:#243840;color-scheme:dark}.lg-d{display:none!important}:root[data-theme="dark"] .lg-l{display:none!important}:root[data-theme="dark"] .lg-d{display:inline-block!important}` }} />
        {/* Το θέμα εφαρμόζεται πριν φορτώσει η σελίδα (χωρίς «αναβόσβημα»)· μόνο στην κεντρική σελίδα */}
        <script dangerouslySetInnerHTML={{ __html: `try{if(location.pathname==='/'){var p=localStorage.getItem('lev_theme')||'auto';var d=p==='dark'||(p==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';}}catch(e){}` }} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
