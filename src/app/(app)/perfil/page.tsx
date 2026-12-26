"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  History,
  Loader2,
  MapPin,
  Monitor,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/auth-provider";
import { Badge } from "@/components/ui/badge";

function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

interface SessaoAcesso {
  atual: boolean;
  aplicativo: "navegador" | "pwa";
  navegador: string;
  sistema: string;
  tipoAparelho: string;
  rotulo: string;
  ip: string | null;
  local: string | null;
  primeiroAcessoEm: string | null;
  ultimoAcessoEm: string | null;
}

function formatarDataHora(iso: string | null): string {
  if (!iso) return "";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "";
  const dia = data.toLocaleDateString("pt-BR");
  const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${dia} às ${hora}`;
}

function IconeAparelho({ tipo }: { tipo: string }) {
  const classe = "size-5 shrink-0 text-primary";
  if (tipo === "celular") return <Smartphone className={classe} />;
  if (tipo === "tablet") return <Tablet className={classe} />;
  return <Monitor className={classe} />;
}

function RegistroDeSessoes() {
  const [sessoes, setSessoes] = useState<SessaoAcesso[] | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    fetch("/api/data/sessoes", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          sessoes?: SessaoAcesso[];
        };
        if (!ativo) return;
        if (!res.ok) {
          setErro(true);
          setSessoes([]);
          return;
        }
        setSessoes(Array.isArray(data.sessoes) ? data.sessoes : []);
      })
      .catch(() => {
        if (!ativo) return;
        setErro(true);
        setSessoes([]);
      });
    return () => {
      ativo = false;
    };
  }, []);

  return (
    <section className="surface flex min-h-[26rem] flex-col p-5 sm:p-6 lg:col-span-2 lg:min-h-0 lg:p-8">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <History className="size-4 text-primary" /> Registro de sessões
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Aparelhos e navegadores que acessaram sua conta, com data, hora e localização
        aproximada pelo IP. Se aparecer um acesso que você não reconhece, troque a senha
        da sua conta Google.
      </p>

      {sessoes === null ? (
        <div className="mt-4 flex flex-1 items-center justify-center">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Carregando sessões…
          </p>
        </div>
      ) : sessoes.length === 0 ? (
        <div className="mt-4 flex flex-1 rounded-xl border border-dashed border-border p-4">
          <p className="m-auto max-w-md text-center text-sm text-muted-foreground">
            {erro
              ? "Não foi possível carregar o registro agora. Tente recarregar a página."
              : "Nenhuma sessão registrada ainda — os próximos acessos aparecem aqui."}
          </p>
        </div>
      ) : (
        <ul className="mt-4 min-h-0 flex-1 divide-y divide-border overflow-y-auto pr-1">
          {sessoes.map((sessao, indice) => (
            <li
              key={`${sessao.ultimoAcessoEm ?? ""}-${indice}`}
              className="flex items-start gap-3 py-3 first:pt-1 last:pb-0"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <IconeAparelho tipo={sessao.tipoAparelho} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  {sessao.aplicativo === "pwa"
                    ? `Aplicativo instalado · ${sessao.sistema || sessao.rotulo}`
                    : sessao.rotulo}
                  {sessao.atual ? <Badge>Este aparelho · sessão atual</Badge> : null}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Último acesso em {formatarDataHora(sessao.ultimoAcessoEm)}
                  {sessao.primeiroAcessoEm &&
                  sessao.primeiroAcessoEm.slice(0, 10) !==
                    (sessao.ultimoAcessoEm ?? "").slice(0, 10)
                    ? ` · primeiro acesso em ${formatarDataHora(sessao.primeiroAcessoEm)}`
                    : ""}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  {sessao.local ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3" /> {sessao.local} (aproximado)
                    </span>
                  ) : null}
                  {sessao.ip ? <span>IP {sessao.ip}</span> : null}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function PerfilPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [modalAberto, setModalAberto] = useState(false);
  const [nomeDigitado, setNomeDigitado] = useState("");
  const [fraseDigitada, setFraseDigitada] = useState("");
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const primeiroNome = (user?.name || user?.email?.split("@")[0] || "")
    .trim()
    .split(/[\s._-]+/)[0];
  const nomeCorreto =
    primeiroNome.length > 0 && normalizar(nomeDigitado) === normalizar(primeiroNome);
  const fraseCorreta = normalizar(fraseDigitada) === "excluir minha conta";
  const podeExcluir = nomeCorreto && fraseCorreta && !excluindo;

  function fecharModal() {
    if (excluindo) return;
    setModalAberto(false);
    setNomeDigitado("");
    setFraseDigitada("");
    setErro(null);
  }

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  async function excluirConta() {
    setExcluindo(true);
    setErro(null);
    try {
      const res = await fetch("/api/data/conta", { method: "DELETE", cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setErro(data.error || "Não foi possível excluir a conta. Tente de novo.");
        setExcluindo(false);
        return;
      }
      try {
        for (const key of [
          "odontofarma:onboarding:v1",
          "odontofarma:onboarding-mobile:v1",
          "odontofarma:tour:v1",
          "odontofarma:aceite:v1",
          "odontofarma:theme",
        ]) {
          window.localStorage.removeItem(key);
        }
      } catch {
        // reserva local é opcional
      }
      window.location.href = "/login";
    } catch {
      setErro("Não foi possível excluir a conta. Confira a conexão e tente de novo.");
      setExcluindo(false);
    }
  }

  if (loading || !user) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Carregando perfil…
      </div>
    );
  }

  return (
    <div className="flex min-h-full w-full flex-col">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">Perfil</h1>
      <p className="mt-1 text-muted-foreground lg:text-lg">
        Sua conta Google e os dados que o OdontoFarma guarda para você.
      </p>

      <div className="mt-6 grid flex-1 gap-4 sm:gap-5 lg:min-h-0 lg:grid-cols-2 lg:grid-rows-[auto_minmax(12rem,1fr)_auto]">
      <section className="surface p-5 sm:p-6 lg:p-8">
        <div className="flex items-center gap-4">
          {user.picture ? (
            <Image
              src={user.picture}
              alt="Foto da conta Google"
              width={56}
              height={56}
              className="size-14 rounded-full object-cover"
              unoptimized
            />
          ) : (
            <span className="flex size-14 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
              {(user.name || user.email || "?").slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-base font-semibold">{user.name || "Usuário"}</p>
            <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            <p className="text-xs text-muted-foreground">Login com a conta Google</p>
          </div>
        </div>
      </section>

      <section className="surface p-5 sm:p-6 lg:p-8">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <ShieldCheck className="size-4 text-primary" /> Privacidade e termos
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Leia os textos que você aceitou ao abrir o app. Seu aceite, com data e versão, fica
          registrado na sua conta.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" nativeButton={false} render={<Link href="/privacidade" />}>
            Política de Privacidade
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/termos" />}>
            Termos de Uso
          </Button>
        </div>
      </section>

      <RegistroDeSessoes />

      <section className="rounded-2xl border border-destructive/40 bg-destructive/5 p-5 sm:p-6 lg:col-span-2 lg:p-8">
        <h2 className="flex items-center gap-2 text-base font-semibold text-destructive">
          <AlertTriangle className="size-4" /> Zona de perigo
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Excluir a conta apaga <strong className="text-foreground">para sempre</strong> todos os
          seus dados no OdontoFarma: perfil profissional, pacientes, cálculos, catálogo salvo,
          respostas do onboarding, registros de aceite e o registro de sessões. Também encerra seu login neste aparelho.
          Isso <strong className="text-foreground">não</strong> apaga sua conta do Google.
        </p>
        <p className="mt-1 text-sm font-medium text-destructive">
          Depois de excluir, não tem como recuperar.
        </p>

        <Button
          type="button"
          variant="destructive"
          className="mt-4"
          onClick={() => {
            setErro(null);
            setNomeDigitado("");
            setFraseDigitada("");
            setModalAberto(true);
          }}
        >
          <Trash2 data-icon="inline-start" /> Excluir minha conta para sempre
        </Button>
      </section>
      </div>

      <Dialog
        open={modalAberto}
        onOpenChange={(open) => {
          if (!open) fecharModal();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5" /> Excluir minha conta para sempre
            </DialogTitle>
            <DialogDescription>
              Isso apaga <strong className="text-foreground">para sempre</strong> todos os seus
              dados no OdontoFarma e encerra seu login. Depois de excluir, não tem como
              recuperar. Sua conta do Google não é apagada.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="excluir-nome">
                Para confirmar, escreva seu primeiro nome
                {primeiroNome ? (
                  <>
                    {" "}
                    (<span className="font-semibold">{primeiroNome}</span>)
                  </>
                ) : null}
              </Label>
              <Input
                id="excluir-nome"
                value={nomeDigitado}
                onChange={(e) => setNomeDigitado(e.target.value)}
                placeholder="Seu primeiro nome"
                autoComplete="off"
                disabled={excluindo}
                aria-invalid={nomeDigitado.length > 0 && !nomeCorreto}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="excluir-frase">
                Agora digite{" "}
                <span className="font-semibold">excluir minha conta</span>
              </Label>
              <Input
                id="excluir-frase"
                value={fraseDigitada}
                onChange={(e) => setFraseDigitada(e.target.value)}
                placeholder="excluir minha conta"
                autoComplete="off"
                disabled={excluindo}
                aria-invalid={fraseDigitada.length > 0 && !fraseCorreta}
              />
            </div>
            {erro ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
              >
                {erro}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={fecharModal} disabled={excluindo}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="bg-destructive text-white hover:bg-destructive/90 dark:bg-destructive dark:hover:bg-destructive/90"
              onClick={excluirConta}
              disabled={!podeExcluir}
            >
              <Trash2 data-icon="inline-start" />
              {excluindo ? "Excluindo…" : "Excluir minha conta para sempre"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
