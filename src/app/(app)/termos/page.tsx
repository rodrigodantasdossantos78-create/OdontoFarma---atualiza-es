import { TERMOS_VERSAO } from "@/lib/legal";
import { TermosTexto } from "@/components/legal-textos";

export default function TermosPage() {
  return (
    <article className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold tracking-tight">Termos de Uso</h1>
      <p className="mt-1 text-sm text-muted-foreground">Versão {TERMOS_VERSAO}</p>
      <div className="mt-6">
        <TermosTexto />
      </div>
    </article>
  );
}
