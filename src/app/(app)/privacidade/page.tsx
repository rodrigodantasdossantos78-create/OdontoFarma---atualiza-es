import { PRIVACIDADE_VERSAO } from "@/lib/legal";
import { PrivacidadeTexto } from "@/components/legal-textos";

export default function PrivacidadePage() {
  return (
    <article className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold tracking-tight">Política de Privacidade</h1>
      <p className="mt-1 text-sm text-muted-foreground">Versão {PRIVACIDADE_VERSAO}</p>
      <div className="mt-6">
        <PrivacidadeTexto />
      </div>
    </article>
  );
}
