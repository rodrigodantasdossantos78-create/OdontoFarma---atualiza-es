"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, LogOut, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth-provider";
import { PrivacidadeTexto, TermosTexto } from "@/components/legal-textos";
import { PRIVACIDADE_VERSAO, TERMOS_VERSAO } from "@/lib/legal";
import {
  aceiteEstaAtual,
  carregarAceitesDoSupabase,
  lerAceiteLocal,
  registrarAceite,
  sincronizarAceiteLocal,
  marcarConsentimentoResolvido,
} from "@/lib/legal";

/**
 * Tela de aceite de privacidade, termos de uso e cookies.
 *
 * - Sem login: não bloqueia (a tela de login cuida do acesso).
 * - Com login: confere o Supabase primeiro. Se o aceite atual já existe,
 *   não mostra de novo. Se não existe, mostra a tela e só libera o app
 *   depois do aceite, que fica salvo no Supabase com data e versão.
 * - Sem rede ou sem tabela: usa a reserva local do aparelho.
 */
export function ConsentGate() {
  const { user, loading, signOut } = useAuth();
  const [textoAberto, setTextoAberto] = useState<"privacidade" | "termos">("privacidade");
  const [saindo, setSaindo] = useState(false);
  const [verificando, setVerificando] = useState(true);
  const [precisaAceitar, setPrecisaAceitar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const dialogoRef = useRef<HTMLDivElement>(null);
  const bloqueando = loading || (user !== null && (verificando || precisaAceitar));

  // Foco preso no diálogo enquanto bloqueia: Tab não alcança o app atrás.
  useEffect(() => {
    if (!bloqueando) return;
    const dialogo = dialogoRef.current;
    if (!dialogo) return;
    const focaveis = () =>
      Array.from(
        dialogo.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, [tabindex]:not([tabindex="-1"])'
        )
      );
    (focaveis()[0] ?? dialogo).focus();
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const itens = focaveis();
      if (itens.length === 0) {
        e.preventDefault();
        return;
      }
      const primeiro = itens[0];
      const ultimo = itens[itens.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro.focus();
      }
    };
    document.addEventListener("keydown", aoTeclar, true);
    return () => document.removeEventListener("keydown", aoTeclar, true);
  }, [bloqueando, precisaAceitar, textoAberto]);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      setPrecisaAceitar(false);
      setVerificando(false);
      marcarConsentimentoResolvido();
      return;
    }
    let cancelado = false;
    setVerificando(true);
    (async () => {
      // Aceite só no aparelho: tenta enviar agora, sem bloquear o uso.
      if (aceiteEstaAtual(lerAceiteLocal()?.aceites)) {
        setPrecisaAceitar(false);
        setVerificando(false);
        const okRemoto = await carregarAceitesDoSupabase();
        if (cancelado) return;
        if (okRemoto && aceiteEstaAtual(okRemoto)) { return; }
        if (!okRemoto) {
          // Sem a tabela no Supabase: o aceite fica só no aparelho e é
          // reenviado sozinho na próxima abertura. Sem aviso na tela.
          await sincronizarAceiteLocal().catch(() => false);
          return;
        }
        // Remoto existe mas desatualizado: cai para a tela de aceite abaixo.
        setPrecisaAceitar(true);
        setVerificando(false);
        return;
      }
      const remoto = await carregarAceitesDoSupabase();
      if (cancelado) return;
      if (remoto) {
        setPrecisaAceitar(!aceiteEstaAtual(remoto));
        if (aceiteEstaAtual(remoto)) {
          try {
            const agora = new Date().toISOString();
            const atual = lerAceiteLocal();
            if (!atual || !aceiteEstaAtual(atual.aceites)) {
              window.localStorage.setItem(
                "odontofarma:aceite:v1",
                JSON.stringify({ version: 1, aceitosEm: agora, aceites: remoto, origem: "app" })
              );
            }
          } catch {
            // reserva local é opcional
          }
        }
      } else {
        const local = lerAceiteLocal();
        setPrecisaAceitar(!aceiteEstaAtual(local?.aceites));
      }
      if (!cancelado) setVerificando(false);
    })();
    return () => {
      cancelado = true;
    };
  }, [user, loading]);

  // Onboarding e tour só começam depois desta tela resolvida.
  useEffect(() => {
    if (!verificando && !precisaAceitar) marcarConsentimentoResolvido();
  }, [verificando, precisaAceitar]);

  async function aceitar() {
    setSalvando(true);
    setErro(null);
    const { ok, local } = await registrarAceite();
    setSalvando(false);
    if (!ok && !local) {
      setErro("Não consegui salvar seu aceite. Confira a conexão e toque em Aceitar de novo.");
      return;
    }
    setPrecisaAceitar(false);
  }

  // Enquanto verifica o consentimento, o app atrás não é clicável nem
  // focável pelo teclado: uma camada cobre tudo até resolver.
  if (loading || (user && verificando)) {
    return (
      <div
        ref={dialogoRef}
        tabIndex={-1}
        role="alertdialog"
        aria-modal="true"
        aria-busy="true"
        aria-label="Verificando privacidade e termos"
        className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm"
      >
        <p className="flex items-center gap-2 rounded-2xl border border-border bg-card px-5 py-4 text-sm font-medium text-card-foreground shadow-2xl">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Verificando privacidade e termos…
        </p>
      </div>
    );
  }

  if (!user) return null;

  if (precisaAceitar) {
    return (
      <div
        ref={dialogoRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="consent-titulo"
        className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center"
      >
        <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-2xl sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <ShieldCheck className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 id="consent-titulo" className="text-lg font-semibold tracking-tight">
                Privacidade, termos e cookies
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Leia os textos completos aqui mesmo, rolando a caixa abaixo, e aceite para usar o
                OdontoFarma. Seu aceite fica salvo na sua conta, com data e versão. Se não quiser
                aceitar, saia da conta — sem aceitar, o app não libera o acesso.
              </p>
            </div>
          </div>

          <div
            className="mt-4 grid shrink-0 grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1"
            role="tablist"
            aria-label="Textos para ler antes de aceitar"
          >
            {(
              [
                { valor: "privacidade" as const, rotulo: `Política de Privacidade (v${PRIVACIDADE_VERSAO})` },
                { valor: "termos" as const, rotulo: `Termos de Uso (v${TERMOS_VERSAO})` },
              ]
            ).map((aba) => (
              <button
                key={aba.valor}
                type="button"
                role="tab"
                aria-selected={textoAberto === aba.valor}
                onClick={() => setTextoAberto(aba.valor)}
                className={`min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors ${
                  textoAberto === aba.valor
                    ? "bg-primary text-primary-foreground shadow"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {aba.rotulo}
              </button>
            ))}
          </div>

          <div
            role="tabpanel"
            aria-label={textoAberto === "privacidade" ? "Política de Privacidade" : "Termos de Uso"}
            tabIndex={0}
            className="mt-3 min-h-40 flex-1 overflow-y-auto overscroll-contain rounded-xl border border-border/70 bg-muted/20 p-4"
          >
            {textoAberto === "privacidade" ? <PrivacidadeTexto /> : <TermosTexto />}
            <section className="mt-6 border-t border-border/70 pt-4 text-sm leading-relaxed">
              <h2 className="text-base font-semibold">Cookies e armazenamento local</h2>
              <p className="mt-2">
                Usamos um cookie de login (sessão) e guardamos no aparelho o tema, o tutorial, o
                progresso do Aprender e o registro deste aceite para o app funcionar. Sem aceitar,
                não liberamos o acesso.
              </p>
            </section>
          </div>

          {erro ? (
            <p role="alert" className="mt-3 shrink-0 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              {erro}
            </p>
          ) : null}

          <div className="mt-4 flex shrink-0 flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              disabled={salvando || saindo}
              onClick={async () => {
                setSaindo(true);
                await signOut();
              }}
              className="sm:w-auto"
              size="lg"
            >
              <LogOut data-icon="inline-start" />
              {saindo ? "Saindo…" : "Sair da conta"}
            </Button>
            <Button type="button" onClick={aceitar} disabled={salvando || saindo} className="flex-1" size="lg">
              {salvando ? "Salvando aceite…" : "Li, entendi e aceito"}
            </Button>
          </div>
          <p className="mt-2 shrink-0 text-center text-xs text-muted-foreground">
            Ao aceitar, você concorda com a Política de Privacidade e os Termos de Uso atuais.
          </p>
        </div>
      </div>
    );
  }

  return null;
}
