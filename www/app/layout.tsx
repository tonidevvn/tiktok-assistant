import type { Metadata } from "next";
import { Raleway } from "next/font/google";
import "./globals.css";

const raleway = Raleway({
  variable: "--font-raleway",
  subsets: ["latin", "vietnamese"],
});

export const metadata: Metadata = {
  title: "TikTok Video Stats Checker | UNO Media",
  description: "Check TikTok video statistics including views, likes, comments, and shares. Bulk URL checking with CSV export.",
  keywords: ["TikTok", "video stats", "analytics", "social media", "UNO Media"],
  authors: [{ name: "UNO Media" }],
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
  openGraph: {
    title: "TikTok Video Stats Checker | UNO Media",
    description: "Check TikTok video statistics including views, likes, comments, and shares.",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${raleway.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-[family-name:var(--font-raleway)]">{children}</body>
    </html>
  );
}
