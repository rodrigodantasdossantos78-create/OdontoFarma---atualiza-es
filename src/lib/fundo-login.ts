/**
 * Regra do fundo animado do login: um único loop, e só quando a aba
 * está visível e a pessoa não pediu movimento reduzido.
 */
export function fundoLoginDeveAnimar(estado: {
  abaOculta: boolean;
  movimentoReduzido: boolean;
}): boolean {
  return !estado.abaOculta && !estado.movimentoReduzido;
}
