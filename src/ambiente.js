import { INTRO } from "./config.js";

export const SECOES = ["sobre", "projetos", "stack", "contato"];
export const VEL_CMD = 30;  // ms por letra nos comandos das seções
export const VEL_NOME = 42; // ms por letra no nome

export const SEM_MOVIMENTO = (() => {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
})();
export const ANCORA = (() => {
  try { const h = decodeURIComponent(location.hash.slice(1)); return SECOES.includes(h) ? h : ""; } catch (e) { return ""; }
})();
// quem chega por um link direto para uma seção (#projetos, por exemplo) vai direto ao conteúdo
export const MOSTRAR_INTRO = INTRO.ativa && !ANCORA;
try { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; } catch (e) {}
if (MOSTRAR_INTRO) { try { window.scrollTo(0, 0); } catch (e) {} }

export const fmt = (n) => { try { return Number(n).toLocaleString("pt-BR"); } catch (e) { return String(n); } };
