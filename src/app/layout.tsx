import type { Metadata, Viewport } from "next";
import { EB_Garamond, Uncial_Antiqua } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { ThemeProvider } from "@/components/ThemeProvider";
import { VoiceProvider } from "@/components/VoiceProvider";
import { NowPlayingProvider } from "@/components/NowPlayingProvider";
import { SplashScreen } from "@/components/SplashScreen";
import { CarryOver } from "@/components/CarryOver";
import { NoSignal } from "@/components/NoSignal";
import { UpdateChecker } from "@/components/UpdateChecker";

// Kept with the app, not fetched from Google each visit, so the words show sooner.
const garamond = EB_Garamond({ subsets: ["latin", "latin-ext"], style: ["normal", "italic"], variable: "--font-garamond" });
// Only for the red initial at the head of a text.
const uncial = Uncial_Antiqua({ subsets: ["latin"], weight: "400", variable: "--font-uncial" });

export const metadata: Metadata = {
  title: "Prayer Warrior",
  description: "A reverent Catholic prayer companion. Daily Mass readings, Liturgy of the Hours, the Holy Rosary, and more.",
  applicationName: "Prayer Warrior",
  appleWebApp: { capable: true, title: "Prayer Warrior", statusBarStyle: "black-translucent" },
  openGraph: {
    title: "Prayer Warrior",
    description: "A reverent Catholic prayer companion. Daily Mass readings, Liturgy of the Hours, the Holy Rosary, and more.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Prayer Warrior",
    description: "A reverent Catholic prayer companion.",
  },
};

export const viewport: Viewport = {
  themeColor: "#FAF6EA",
  // Required for env(safe-area-inset-*) to resolve on iOS standalone (home-screen
  // app), so the bottom nav clears the home indicator and the header clears the notch.
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${garamond.variable} ${uncial.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <VoiceProvider>
            <NowPlayingProvider>
              <AppShell>{children}</AppShell>
            </NowPlayingProvider>
            {/* Inside the voice's keeper: the welcome asks which voice should read. */}
            <SplashScreen />
          </VoiceProvider>
          <UpdateChecker />
          <NoSignal />
          <CarryOver />
        </ThemeProvider>
      </body>
    </html>
  );
}
