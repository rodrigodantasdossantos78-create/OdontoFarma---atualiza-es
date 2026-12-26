"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Calculator,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Pill,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { OnboardingMobile } from "@/components/onboarding-mobile";
import { ConsentGate } from "@/components/consent-gate";
import { ProductTour, TOUR_MENU_EVENT } from "@/components/product-tour";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [tourMenu, setTourMenu] = useState(false);
  const pathname = usePathname();
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const aoMenuDoTour = (evento: Event) => {
      const detalhe = (evento as CustomEvent<{ open?: boolean }>).detail;
      const abrir = Boolean(detalhe?.open);
      setTourMenu(abrir);
      setOpen(abrir);
    };
    window.addEventListener(TOUR_MENU_EVENT, aoMenuDoTour);
    return () => window.removeEventListener(TOUR_MENU_EVENT, aoMenuDoTour);
  }, []);

  // A rolagem da página é do <main> (não da janela), então trocar de
  // página precisa voltar ao topo manualmente.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    // Shell de altura fixa: quem rola é só a área principal. Assim o menu
    // lateral nunca sai do lugar (nem fica com o topo cortado) e uma trava
    // de rolagem esquecida no body/html por um modal não congela a página.
    <div className="flex h-[100dvh] overflow-hidden bg-muted/40">
      <aside className="hidden shrink-0 border-r border-border/70 bg-card/95 backdrop-blur-xl lg:flex lg:w-72 lg:flex-col">
        <AppSidebar />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="shrink-0 border-b border-border/70 bg-background/85 px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] backdrop-blur-xl lg:hidden">
          <div className="flex items-center gap-3">
            <Sheet
              open={open}
              onOpenChange={(aberto) => {
                setOpen(aberto);
                if (!aberto) setTourMenu(false);
              }}
              modal={!tourMenu}
              disablePointerDismissal={tourMenu}
            >
              <SheetTrigger
                render={
                  <Button
                    data-tour="tour-menu"
                    aria-label="Abrir menu"
                    variant="ghost"
                    className="min-h-11 min-w-11"
                  />
                }
              >
                <Menu className="size-5" />
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <AppSidebar onNavigate={() => setOpen(false)} />
              </SheetContent>
            </Sheet>
            <Image
              src="/Icon.png"
              alt="Logo OdontoFarma"
              width={36}
              height={36}
              className="size-9 shrink-0 rounded-xl object-contain"
            />
            <div>
              <p className="text-sm font-semibold text-primary">OdontoFarma</p>
              <p className="text-xs text-muted-foreground">Farmacologia odontopediátrica</p>
            </div>
          </div>
        </header>

        <main
          ref={mainRef}
          data-app-main
          className="min-h-0 w-full flex-1 overflow-y-auto overscroll-contain px-3 pt-4 pb-4 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:px-4 lg:px-5 2xl:px-6"
        >
          {children}
        </main>

        {/* Barra inferior no celular: atalhos principais sempre à mão.
            Fica no fluxo (não sobrepõe o conteúdo) e some no desktop,
            onde o menu lateral assume. Histórico, TCC e Perfil seguem
            no menu do topo. */}
        <nav
          aria-label="Navegação principal"
          className="grid shrink-0 grid-cols-5 border-t border-border/70 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        >
          {[
            { href: "/", rotulo: "Início", icone: LayoutDashboard },
            { href: "/calculadora", rotulo: "Calcular", icone: Calculator },
            { href: "/catalogo", rotulo: "Catálogo", icone: Pill },
            { href: "/receitas", rotulo: "Receitas", icone: FileText },
            { href: "/aprender", rotulo: "Aprender", icone: GraduationCap },
          ].map((item) => {
            const Icone = item.icone;
            const ativo = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={ativo ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium ${
                  ativo ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <Icone className="size-5" />
                {item.rotulo}
              </Link>
            );
          })}
        </nav>
      </div>

      <ProductTour />
      {/* Questionário de primeiro acesso: celular na vertical,
          computador na horizontal (mesmo fluxo, layout largo). */}
      <OnboardingMobile />
      <ConsentGate />
    </div>
  );
}
