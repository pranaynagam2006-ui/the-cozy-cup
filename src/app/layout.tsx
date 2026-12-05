import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/navigation/Navbar";
import { CartDrawer } from "@/components/commerce/CartDrawer";
import { CustomizerModal } from "@/components/commerce/CustomizerModal";
import { Footer } from "@/components/navigation/Footer";
import { BusinessCurrencyProvider } from "@/components/commerce/BusinessCurrencyProvider";

export const metadata: Metadata = {
  title: "The Cozy Cup | Interactive 3D Cafe Experience",
  description:
    "Explore The Cozy Cup through an interactive 3D preview. Cafe menu, location, and reservation details are supplied by the owner.",
  keywords: [
    "The Cozy Cup",
    "3D cafe experience",
    "interactive cafe preview",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-stone-950 text-stone-100 min-h-screen flex flex-col antialiased selection:bg-amber-600 selection:text-white">
        <BusinessCurrencyProvider>
          <Navbar />
          <div className="flex-1 pt-20">{children}</div>
          <Footer />
          <CartDrawer />
          <CustomizerModal />
        </BusinessCurrencyProvider>
      </body>
    </html>
  );
}
