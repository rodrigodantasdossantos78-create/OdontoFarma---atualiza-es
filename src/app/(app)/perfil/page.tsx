"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Download,
  History,
  Loader2,
  LogOut,
  MapPin,
  Monitor,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { montarExportacao, nomeArquivoExportacao } from "@/lib/fase-c";
import {
  PERFIL_VAZIO,
  loadPerfil,
  savePerfil,
  type PerfilProfissional,
} from "@/lib/storage";
import { carregarProgresso } from "@/lib/trilha";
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
import { limparDadosLocaisDaConta } from "@/lib/limpeza-local";
import { formatarDataHoraLocal } from "@/lib/datas";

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

const formatarDataHora = formatarDataHoraLocal;

function IconeAparelho({ tipo }: { tipo: string }) {
  const classe = "size-5 shrink-0 text-primary";
  if (tipo === "celular") return <Smartphone className={classe} />;
  if (tipo === "tablet") return <Tablet className={classe} />;
  return <Monitor className={classe} />;
}

function RegistroDeSessoes() {
  const [sessoes, setSessoes] = useState<SessaoAcesso[] | null>(null);
  const [erro, setErro] = useState(false);
  // Registro indisponível (tabela ainda não criada) NÃO é "nenhuma sessão".
  const [indisponivel, setIndisponivel] = useState(false);
  const [novoAparelho, setNovoAparelho] = useState(false);

  useEffect(() => {
    let ativo = true;
    fetch("/api/data/sessoes", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          sessoes?: SessaoAcesso[];
          indisponivel?: boolean;
        };
        if (!ativo) return;
        if (!res.ok) {
          setErro(true);
          setSessoes([]);
          return;
        }
        setIndisponivel(Boolean(data.indisponivel));
        const lista = Array.isArray(data.sessoes) ? data.sessoes : [];
        setSessoes(lista);
        const atual = lista.find((sessao) => sessao.atual);
        const primeiro = atual?.primeiroAcessoEm
          ? new Date(atual.primeiroAcessoEm).getTime()
          : NaN;
        setNovoAparelho(
          lista.some((sessao) => !sessao.atual) &&
            Number.isFinite(primeiro) &&
            Date.now() - primeiro < 24 * 60 * 60 * 1000
        );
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
              ? "Não foi possível carregar o registro agora. Isso não quer dizer que não há sessões — tente recarregar a página."
              : indisponivel
                ? "O registro de sessões está indisponível no momento (recurso ainda não ativado no servidor). Isso não quer dizer que não houve acessos — só que eles não estão sendo listados aqui."
                : "Nenhuma sessão registrada ainda — os próximos acessos aparecem aqui."}
          </p>
        </div>
      ) : (
        <>
          {novoAparelho && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
            >
              <strong>Novo aparelho:</strong> este acesso começou há menos de 24 h e já
              havia outro aparelho na conta. Se não foi você, troque a senha da sua conta
              Google e saia das sessões desconhecidas.
            </p>
          )}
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
        </>
      )}
    </section>
  );
}

export default function PerfilPage() {
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const [exportando, setExportando] = useState(false);
  const [perfilProf, setPerfilProf] = useState<PerfilProfissional>(PERFIL_VAZIO);
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);

  useEffect(() => {
    loadPerfil().then(setPerfilProf).catch(() => {});
  }, []);

  async function salvarPerfilProfissional() {
    if (salvandoPerfil) return;
    setSalvandoPerfil(true);
    try {
      await savePerfil(perfilProf);
      toast.success("Perfil profissional salvo. Ele aparece no cabeçalho da receita.");
    } catch {
      toast.error("Não foi possível salvar o perfil profissional. Tente de novo.");
    } finally {
      setSalvandoPerfil(false);
    }
  }

  async function exportarMeusDados() {
    if (exportando) return;
    setExportando(true);
    try {
      const res = await fetch("/api/data/exportar", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        dados?: Record<string, unknown>;
        error?: string;
      };
      if (!res.ok || !data.dados) {
        toast.error(data.error ?? "Não foi possível exportar seus dados agora.");
        return;
      }
      const pacote = montarExportacao({
        ...data.dados,
        aprenderNesteAparelho: carregarProgresso(),
      });
      const blob = new Blob([JSON.stringify(pacote, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nomeArquivoExportacao();
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Seus dados foram exportados em JSON.");
    } catch {
      toast.error("Não foi possível exportar seus dados agora.");
    } finally {
      setExportando(false);
    }
  }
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
      limparDadosLocaisDaConta({ incluirTema: true });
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

      <div className="mt-6 grid flex-1 gap-4 sm:gap-5 lg:min-h-0 lg:grid-cols-2 lg:grid-rows-[auto_auto_auto_minmax(12rem,1fr)_auto]">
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
          <Button variant="outline" className="min-h-11" nativeButton={false} render={<Link href="/privacidade" />}>
            Política de Privacidade
          </Button>
          <Button variant="outline" className="min-h-11" nativeButton={false} render={<Link href="/termos" />}>
            Termos de Uso
          </Button>
        </div>
      </section>

      <section className="surface p-5 sm:p-6 lg:col-span-2 lg:p-8">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <ShieldCheck className="size-4 text-primary" /> Perfil profissional e clínica
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Estes dados vão no cabeçalho da receita. Preencha uma vez e reuse em todas.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {(
            [
              ["nome", "Nome do profissional", "Ex.: Dra. Ana Souza"],
              ["cro", "CRO", "Ex.: 123456"],
              ["uf", "UF do CRO", "Ex.: SP"],
              ["especialidade", "Especialidade", "Ex.: Odontopediatria"],
              ["clinica", "Clínica", "Ex.: Clínica Sorriso Kids"],
              ["endereco", "Endereço da clínica", "Rua, número, bairro, cidade"],
              ["telefone", "Telefone da clínica", "Ex.: (11) 99999-0000"],
            ] as const
          ).map(([campo, rotulo, exemplo]) => (
            <div key={campo} className="flex flex-col gap-2">
              <Label htmlFor={`perfil-${campo}`}>{rotulo}</Label>
              <Input
                id={`perfil-${campo}`}
                value={perfilProf[campo] ?? ""}
                onChange={(e) =>
                  setPerfilProf((atual) => ({ ...atual, [campo]: e.target.value }))
                }
                placeholder={exemplo}
              />
            </div>
          ))}
        </div>
        <Button
          type="button"
          className="mt-4 min-h-11"
          onClick={salvarPerfilProfissional}
          disabled={salvandoPerfil}
        >
          {salvandoPerfil ? "Salvando…" : "Salvar perfil profissional"}
        </Button>
      </section>

      <section className="surface p-5 sm:p-6 lg:col-span-2 lg:p-8">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Download className="size-4 text-primary" /> Meus dados e sair da conta
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Exporte uma cópia em JSON de tudo que o OdontoFarma guarda da sua conta
          (perfil, cálculos, catálogo salvo, progresso do Aprender, aceites e sessões).
          O arquivo contém dados dos cálculos salvos — guarde em local seguro.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={exportarMeusDados} disabled={exportando}>
            <Download data-icon="inline-start" />
            {exportando ? "Exportando…" : "Exportar meus dados (JSON)"}
          </Button>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => signOut()}>
            <LogOut data-icon="inline-start" />
            Sair da conta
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
