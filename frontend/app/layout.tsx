import type { Metadata } from "next";
import "./globals.css";
import "./travel.css";
import { AmbientBackground } from "../components/AmbientBackground";
import { HelpChat } from "../components/HelpChat";

export const metadata: Metadata = {
  title: "Lingovia · Speak from day one",
  description:
    "Pick a language, hear real audio lessons, and build your daily streak with Pip.",
  icons: { icon: "/art/pip.webp" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("lingovia-theme")==="dark")document.documentElement.dataset.theme="dark"}catch{}`,
          }}
        />
      </head>
      <body>
        <AmbientBackground />
        {children}
        <HelpChat />
      </body>
    </html>
  );
}
