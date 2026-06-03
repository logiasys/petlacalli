import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_URL || 'http://localhost:3001'),
  title: {
    default: "BookmarkVault - Tu Gestor de Bookmarks Personal",
    template: "%s | BookmarkVault",
  },
  description: "Organiza, sincroniza y accede a tus bookmarks desde cualquier lugar. Importa y exporta desde Chrome, Firefox, Safari y más.",
  keywords: ["bookmarks", "gestor", "sincronizar", "importar", "exportar", "Chrome", "Firefox", "Safari", "PWA"],
  authors: [{ name: "BookmarkVault Team" }],
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "BookmarkVault",
  },
  openGraph: {
    title: "BookmarkVault - Tu Gestor de Bookmarks Personal",
    description: "Organiza, sincroniza y accede a tus bookmarks desde cualquier lugar",
    type: "website",
    images: [
      {
        url: "/icons/icon-512x512.png",
        width: 512,
        height: 512,
        alt: "BookmarkVault Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "BookmarkVault - Tu Gestor de Bookmarks Personal",
    description: "Organiza, sincroniza y accede a tus bookmarks desde cualquier lugar",
    images: ["/icons/icon-512x512.png"],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark" suppressHydrationWarning>
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="application-name" content="BookmarkVault" />
        <meta name="msapplication-TileColor" content="#6366f1" />
        <meta name="msapplication-tap-highlight" content="no" />
      </head>
      <body className="antialiased bg-background text-foreground">
        {children}
        <Toaster position="bottom-right" richColors />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').then(
                    function(registration) {
                      console.log('SW registered: ', registration);
                      if (registration.waiting) {
                        window.dispatchEvent(new CustomEvent('petlacalli-sw-update-ready'));
                      }
                      registration.addEventListener('updatefound', function() {
                        const newWorker = registration.installing;
                        if (!newWorker) return;
                        newWorker.addEventListener('statechange', function() {
                          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                            window.dispatchEvent(new CustomEvent('petlacalli-sw-update-ready'));
                          }
                        });
                      });
                    },
                    function(registrationError) {
                      console.log('SW registration failed: ', registrationError);
                    }
                  );
                });
              }
              
              // PWA install prompt
              let deferredPrompt;
              window.addEventListener('beforeinstallprompt', (e) => {
                e.preventDefault();
                deferredPrompt = e;
                window.deferredPrompt = deferredPrompt;
              });
            `,
          }}
        />
      </body>
    </html>
  );
}
