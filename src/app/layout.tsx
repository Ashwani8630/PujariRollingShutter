import type { Metadata } from "next";
import {
  Instrument_Sans,
  Source_Code_Pro,
  Wix_Madefor_Display,
} from "next/font/google";
import "./globals.css";

const wixMadeforDisplay = Wix_Madefor_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-wix-display",
  display: "swap",
});

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-instrument-sans",
  display: "swap",
});

const sourceCodePro = Source_Code_Pro({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-source-code-pro",
  display: "swap",
});

export const metadata: Metadata = {
  title:
    "Pujari Rolling Shutter & Labour Works — Gates, Shutters, Windows & Light Vents",
  description:
    "Custom architectural iron and steel fabrication — rolling shutters, wall security gates, slim steel-framed windows, and weather-sealed light vents.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${wixMadeforDisplay.variable} ${instrumentSans.variable} ${sourceCodePro.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-light-surface text-light-on-surface font-body">
        {children}
      </body>
    </html>
  );
}
