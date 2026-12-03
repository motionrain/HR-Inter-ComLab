import "./globals.css";

export const metadata = {
  title: "HR inter ComLab — Interner Netzwerk-Chat",
  description: "Lokaler Discord-ähnlicher Chat für das interne Netzwerk von Hans Richter",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/icons/icon-180x180.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#1e1f22",
};

export default function RootLayout({ children }) {
  return (
    <html lang="de" className="dark">
      <body className="bg-discord-dark text-discord-text antialiased overflow-hidden">
        {children}
      </body>
    </html>
  );
}
