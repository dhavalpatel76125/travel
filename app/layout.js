import { Host_Grotesk } from "next/font/google";
import "./globals.css";

const host = Host_Grotesk({
  variable: "--font-host",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "L D Tours & Travels: Volvo AC sleeper bus from Rajkot to Surat",
    template: "%s | L D Tours & Travels",
  },
  description:
    "Book a berth on a Volvo AC sleeper coach between Rajkot, Ahmedabad, Vadodara and Surat. Pick your berth, pay by UPI, get the ticket on WhatsApp.",
  openGraph: {
    title: "L D Tours & Travels: Volvo AC sleeper bus from Rajkot to Surat",
    description: "Day and night Volvo AC sleeper coaches on Rajkot, Ahmedabad, Vadodara and Surat. Book a berth online.",
    type: "website",
    images: ["/img/expressway-1280.webp"],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport = {
  themeColor: "#f5f4f0",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={host.variable}>
      <body className="min-h-dvh flex flex-col">{children}</body>
    </html>
  );
}
