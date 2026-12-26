"use client";

/**
 * Trava de rolagem compartilhada com contador.
 * Tour, onboarding e outros modais podem se sobrepor: a rolagem só
 * volta quando o último deles fechar. Sem isso, um modal restaurava
 * o "hidden" do outro e a página ficava sem rolar.
 *
 * Trava três lugares:
 * - <html> e <body>: a rolagem da janela (páginas fora do shell do app).
 *   Travar só o body não bastava: o globals.css põe `overflow-y: auto`
 *   no html, e é ele quem vira o rolador da janela.
 * - [data-app-main]: a área principal do app, que é quem rola dentro
 *   do shell de altura fixa (ver src/app/(app)/layout.tsx).
 */
let travas = 0;
let overflowHtmlAnterior = "";
let overflowBodyAnterior = "";
let overflowMainAnterior = "";
let mainTravado: HTMLElement | null = null;

/**
 * Valor a restaurar ao liberar. Se o valor guardado era uma trava
 * ("hidden"/"scroll" no html, "hidden" no body) mas nenhum modal do
 * Base UI está com a trava ativa agora, ele é resíduo da trava de um
 * modal que já fechou (ex.: o diálogo do onboarding fecha, o tour abre
 * no mesmo instante e guarda o "hidden" dele; ao fim do tour esse
 * "hidden" voltava para o body e a página não rolava mais). Nesse caso
 * limpa o estilo inline e volta ao que o CSS define.
 */
function valorParaRestaurar(anterior: string, valoresDeTrava: string[]): string {
  if (
    valoresDeTrava.includes(anterior) &&
    !document.documentElement.hasAttribute("data-base-ui-scroll-locked")
  ) {
    return "";
  }
  return anterior;
}

export function travarRolagem(): () => void {
  if (travas === 0) {
    overflowHtmlAnterior = document.documentElement.style.overflowY;
    overflowBodyAnterior = document.body.style.overflow;
    document.documentElement.style.overflowY = "hidden";
    document.body.style.overflow = "hidden";
    mainTravado = document.querySelector<HTMLElement>("[data-app-main]");
    if (mainTravado) {
      overflowMainAnterior = mainTravado.style.overflowY;
      mainTravado.style.overflowY = "hidden";
    }
  }
  travas += 1;
  let liberado = false;
  return () => {
    if (liberado) return;
    liberado = true;
    travas = Math.max(0, travas - 1);
    if (travas === 0) {
      document.documentElement.style.overflowY = valorParaRestaurar(
        overflowHtmlAnterior,
        ["hidden", "scroll"]
      );
      document.body.style.overflow = valorParaRestaurar(overflowBodyAnterior, [
        "hidden",
      ]);
      if (mainTravado) {
        mainTravado.style.overflowY = overflowMainAnterior;
        mainTravado = null;
      }
    }
  };
}
