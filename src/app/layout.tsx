import type { Metadata } from "next";
import { Nunito, Press_Start_2P } from "next/font/google";
import { SparkleCursor } from "@/components/SparkleCursor";
import { siteDescription } from "@/lib/theaters/registry";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
});

const pressStart = Press_Start_2P({
  variable: "--font-press-start",
  weight: "400",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Local Marquee",
  description: siteDescription,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${nunito.variable} ${pressStart.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SparkleCursor />
        <div className="scanlines" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
