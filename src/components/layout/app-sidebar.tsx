"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Calculator,
  Pill,
  FileText,
  History,
  User,
  ShieldCheck,
  GraduationCap,
  BookOpen,
  Sparkles,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/components/auth-provider";
import { abrirTour } from "@/components/product-tour";
import { InstallAppButton } from "@/components/install-app";

const items = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, description: "Visão geral" },
  { href: "/calculadora", label: "Calculadora", icon: Calculator, description: "Doses e volumes" },
  { href: "/catalogo", label: "Catálogo", icon: Pill, description: "Medicamentos" },
  { href: "/receitas", label: "Receitas", icon: FileText, description: "Prescrições" },
  { href: "/historico", label: "Histórico", icon: History, description: "Cálculos salvos" },
  { href: "/aprender", label: "Aprender", icon: GraduationCap, description: "Trilha de lições" },
  { href: "/tcc", label: "TCC", icon: BookOpen, description: "Trabalho de conclusão" },
];

// Em janelas baixas (ex.: 1024×597) o menu inteiro precisa caber sem
// rolagem: as variantes [@media(max-height:820px)] abaixo compactam os
// espaçamentos sem esconder nenhum item.

export function AppSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user, signOut } = useAuth();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={cn("shrink-0 border-b border-border/70 px-5 py-4", `[@media(max-height:820px)]:py-2`)}>
        <div className="flex items-center gap-3">
          <Image
            src="/Icon.png"
            alt="Logo OdontoFarma"
            width={44}
            height={44}
            className={cn("size-11 shrink-0 rounded-2xl object-contain shadow-md", `[@media(max-height:820px)]:size-9`)}
          />
          <div className="min-w-0">
            <h1 className={cn("truncate text-base font-bold text-foreground", `[@media(max-height:820px)]:text-sm [@media(max-height:820px)]:leading-tight`)}>
              OdontoFarma
            </h1>
            <p className={cn("truncate text-xs text-muted-foreground", `[@media(max-height:820px)]:leading-tight`)}>
              Farmacologia odontopediátrica
            </p>
          </div>
        </div>
      </div>

      <nav
        data-tour="nav-menu"
        className={cn(
          "flex-1 min-h-0 flex flex-col gap-1 overflow-y-auto px-3 py-3",
          `[@media(max-height:820px)]:gap-0.5 [@media(max-height:820px)]:py-2`
        )}
      >
        <p className={cn("px-3 pb-1.5 text-xs font-medium text-muted-foreground", `[@media(max-height:820px)]:hidden`)}>
          Menu
        </p>
        {items.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              data-tour={`nav-${item.href === "/" ? "dashboard" : item.href.slice(1)}`}
              onClick={onNavigate}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all",
                `[@media(max-height:820px)]:py-1`,
                active
                  ? "bg-primary text-primary-foreground shadow-md"
                  : "text-foreground hover:bg-muted/80"
              )}
            >
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                  `[@media(max-height:820px)]:size-7`,
                  active ? "bg-white/15" : "bg-muted text-primary group-hover:bg-primary/10"
                )}
              >
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium leading-tight">{item.label}</span>
                <span
                  className={cn(
                    "block text-xs leading-tight",
                    `[@media(max-height:820px)]:text-[11px]`,
                    active ? "text-primary-foreground/80" : "text-muted-foreground"
                  )}
                >
                  {item.description}
                </span>
              </span>
            </Link>
          );
        })}
      </nav>

      <div
        className={cn(
          "flex shrink-0 flex-col gap-2 border-t border-border/70 p-3",
          `[@media(max-height:820px)]:gap-1.5 [@media(max-height:820px)]:p-2.5`
        )}
      >
        <div className={cn("rounded-xl border border-border/70 bg-muted/30 p-2.5 text-xs", `[@media(max-height:820px)]:p-2`)}>
          <p className={cn("mb-1.5 text-muted-foreground", `[@media(max-height:820px)]:hidden`)}>
            Conta Google: {user ? "conectada" : "não conectada"}
          </p>
          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/perfil"
                onClick={onNavigate}
                className="group flex min-w-0 flex-1 items-center gap-2 rounded-lg -mx-1 px-1 py-1 text-left transition-colors hover:bg-muted/60"
                aria-label="Abrir perfil"
              >
                {user.picture ? (
                  <Image
                    src={user.picture}
                    alt=""
                    width={24}
                    height={24}
                    className="size-6 shrink-0 rounded-full object-cover"
                    unoptimized
                  />
                ) : (
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                    {(user.name || user.email || "?").slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium group-hover:text-primary">
                    {user.name || user.email}
                  </span>
                  {user.name ? (
                    <span className={cn("block truncate text-muted-foreground", `[@media(max-height:820px)]:hidden`)}>
                      {user.email}
                    </span>
                  ) : null}
                </span>
                <User className="size-3.5 shrink-0 text-muted-foreground group-hover:text-primary" />
              </Link>
              <button
                type="button"
                onClick={() => signOut()}
                className="min-h-11 shrink-0 px-2 text-muted-foreground hover:text-foreground"
              >
                Sair
              </button>
            </div>
          ) : (
            <Link href="/login" className="font-medium text-primary hover:underline" onClick={onNavigate}>
              Entrar / Criar conta
            </Link>
          )}
        </div>
        <InstallAppButton compact />
        <div className={cn("flex flex-col gap-2", `[@media(max-height:820px)]:grid [@media(max-height:820px)]:grid-cols-2 [@media(max-height:820px)]:gap-1.5`)}>
          {/* Mesmo estilo do botão de tema (outline/sm) ao lado */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-tour="rever-tutorial"
            onClick={() => {
              // Rever tutorial = só o tour guiado. O questionário de
              // primeiro acesso não reabre.
              onNavigate?.();
              abrirTour();
            }}
            className="min-h-11 w-full min-w-0 justify-start gap-2"
          >
            <Sparkles className="size-4 shrink-0" />
            <span className="truncate">Rever tutorial</span>
          </Button>
          <ThemeToggle />
        </div>
        <div className={cn("rounded-2xl border border-amber-300 bg-amber-50 dark:border-amber-900/40 dark:bg-amber-950/40 p-2.5", `[@media(max-height:820px)]:p-2`)}>
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" />
            <p className={cn("text-xs leading-snug text-amber-900 dark:text-amber-200", `[@media(max-height:820px)]:text-[11px]`)}>
              Dados de referência educacional. Valide com fontes oficiais antes de prescrever.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
