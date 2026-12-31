import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

// This file is web-only and used to configure the root HTML for every
// web page during static rendering.
// The contents of this function only run in Node.js environments and
// do not have access to the DOM or browser APIs.
export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>BitácoraFin</title>
        <meta name="description" content="Tus finanzas personales, claras y al día" />
        <meta property="og:title" content="BitácoraFin" />
        <meta property="og:description" content="Tus finanzas personales, claras y al día" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://bitacorafin.onrender.com" />
        <meta property="og:image" content="https://bitacorafin.onrender.com/apple-touch-icon.png" />
        <meta name="twitter:card" content="summary" />
        <meta name="theme-color" content="#0f172a" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />

        {/*
          Disable body scrolling on web. This makes ScrollView components work closer to how they do on native.
          However, body scrolling is often nice to have for mobile web. If you want to enable it, remove this line.
        */}
        <ScrollViewStyleReset />

        {/* Set the initial page background; ThemeModeProvider keeps it in sync after hydration. */}
        <style dangerouslySetInnerHTML={{ __html: responsiveBackground }} />
        <script dangerouslySetInnerHTML={{ __html: initializeTheme }} />
        {/* Add any additional <head> elements that you want globally available on web... */}
      </head>
      <body>{children}</body>
    </html>
  );
}

const responsiveBackground = `
html,
body {
  min-height: 100%;
  background-color: #fff;
}

html[data-theme='light'],
html[data-theme='light'] body {
  background-color: #fff;
}

html[data-theme='dark'],
html[data-theme='dark'] body {
  background-color: #000;
}

@media (prefers-color-scheme: dark) {
  html:not([data-theme]),
  html:not([data-theme]) body {
    background-color: #000;
  }
}
`;

const initializeTheme = `
try {
  var savedTheme = localStorage.getItem('boletasia-color-scheme');
  var initialTheme =
    savedTheme === 'light' || savedTheme === 'dark'
      ? savedTheme
      : window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
  document.documentElement.dataset.theme = initialTheme;
  document.documentElement.style.colorScheme = initialTheme;
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute(
      'content',
      initialTheme === 'dark' ? '#0f172a' : '#ffffff'
    );
  }
} catch (error) {
  console.warn('No se pudo restaurar el tema guardado al iniciar.', error);
}
`;
