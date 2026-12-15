import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import appJson from '../../app.json';

// Die Web-App liegt auf GitHub Pages im Unterordner /meine-buecher (siehe app.json → experiments.baseUrl)
const BASE = appJson.expo.experiments?.baseUrl ?? '';

// HTML-Gerüst der Web-App (nur Web, wird beim Export für jede Seite erzeugt).
export default function Root({ children }: PropsWithChildren) {
  const { headNodes, bodyNodes, htmlAttributes, bodyAttributes } = useServerDocumentContext();

  return (
    <html lang="de" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />

        <title>Meine Bücher</title>

        {/* Web-App (PWA): Manifest und App-Symbole */}
        <link rel="manifest" href={`${BASE}/manifest.json`} />
        <meta name="theme-color" content="#F7F4EF" />
        <meta name="description" content="Meine Bücher – persönliches Bücherregal mit Covern" />

        {/* iPhone: „Zum Home-Bildschirm“ als eigenständige App ohne Safari-Leiste */}
        <link rel="apple-touch-icon" href={`${BASE}/apple-touch-icon.png`} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Bücher" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />

        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: 'html, body { background-color: #F7F4EF; }' }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
