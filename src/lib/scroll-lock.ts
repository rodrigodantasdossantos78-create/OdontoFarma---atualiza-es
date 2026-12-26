"use client";

/**
 * Trava de rolagem compartilhada com contador.
 * Tour, onboarding e outros modais podem se sobrepor: a rolagem só
 * volta quando o último deles fechar. Sem isso, um modal restaurava
 * o "hidden" do outro e a página ficava sem rolar.
 */
let travas = 0;
let overflowAnterior = "";

export function travarRolagem(): () => void {
  if (travas === 0) {
    overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  travas += 1;
  let liberado = false;
  return () => {
    if (liberado) return;
    liberado = true;
    travas = Math.max(0, travas - 1);
    if (travas === 0) {
      document.body.style.overflow = overflowAnterior;
    }
  };
}
