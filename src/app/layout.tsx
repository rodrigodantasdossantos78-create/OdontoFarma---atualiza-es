import type { Metadata, Viewport } from "next";
import { CruzeiroBadge } from "@/components/cruzeiro-badge";
import { Inter } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/components/auth-provider";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";
import { cn } from "@/lib/utils";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "OdontoFarma",
  description: "Cálculo farmacológico odontopediátrico",
  icons: {
    icon: [{ url: "/Icon.png", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "OdontoFarma",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  // The bottom bar of the installed app takes this color at install time
  // (from the manifest), so it cannot follow the in-app light/dark toggle.
  // Use the dark theme background: oklch(0.145 0 0) = #0a0a0a. The two
  // light/dark metas below recolor the TOP bar when the in-app theme changes.
  themeColor: [
    { color: "#0a0a0a", media: "(prefers-color-scheme: dark)" },
    { color: "#ffffff", media: "(prefers-color-scheme: light)" },
  ],
  // Do NOT use viewportFit: "cover": in the installed app it makes the
  // page draw under the system navigation bar, and the seam shows as a
  // white line above the 3 buttons on every page. Without "cover" the
  // page stops above the bar and the bar takes the dark color above.
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={cn("h-full", "dark", "antialiased", inter.variable)}
      suppressHydrationWarning
    >
      <head>
        {/* Tema salvo aplicado antes da primeira pintura: sem flash
            escuro->claro (ou o contrário) ao abrir/recarregar. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('odontofarma:theme');if(t==='light'){document.documentElement.classList.remove('dark')}else{document.documentElement.classList.add('dark')}}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <AuthProvider>{children}</AuthProvider>
        <PwaRegister />
        <CruzeiroBadge />
        {/* Topo: nunca cobre rodapés de ação (Continuar/Novo cálculo) */}
        <Toaster position="top-center" offset={16} />
      </body>
    </html>
  );
}
