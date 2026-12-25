// Aviso de un cambio con "Deshacer", en el mismo sitio que los demás avisos (toaster).
//
//   avisarConDeshacer("Entrevista 1042 anulada", () => apiRevertir(id).then(aplicar))
//
// Ctrl+Z (Cmd+Z en macOS) deshace el último cambio del módulo abierto, y otra vez el anterior, aunque el aviso ya se haya
// cerrado. No actúa mientras se escribe en un campo, con un diálogo abierto, ni en otro proyecto.

import { conModificador } from "../lib/teclado";
import { toast } from "./toasterStore";

type Cambio = { mensaje: string; modulo: string; deshacer: () => Promise<unknown>; aviso: string };

const DURACION_MS = 10_000;
const MAX_CAMBIOS = 20;
/** Si la vuelta tarda más que esto, se dice que está en curso. */
const ESPERA_SIN_AVISO_MS = 600;

let cambios: Cambio[] = [];
let escuchando = false;

/** Primer tramo de la dirección: el módulo abierto. */
const moduloAbierto = () => window.location.pathname.split("/").filter(Boolean)[0] ?? "";

function seEscribe(destino: EventTarget | null): boolean {
  const el = destino as { tagName?: unknown; type?: unknown; isContentEditable?: unknown } | null;
  const tag = String(el?.tagName ?? "").toLowerCase();
  if (tag === "input") return el?.type !== "checkbox" && el?.type !== "radio";
  return tag === "textarea" || tag === "select" || el?.isContentEditable === true;
}

async function deshacer(cambio: Cambio): Promise<void> {
  if (!cambios.includes(cambio)) return;
  cambios = cambios.filter((c) => c !== cambio);
  toast.cerrar(cambio.aviso);
  let enCurso = "";
  const espera = setTimeout(() => {
    enCurso = toast.info("Deshaciendo el cambio", { detalle: cambio.mensaje, duracion: 0 });
  }, ESPERA_SIN_AVISO_MS);
  const terminar = () => {
    clearTimeout(espera);
    if (enCurso) toast.cerrar(enCurso);
  };
  try {
    await cambio.deshacer();
    terminar();
    toast.info("Cambio deshecho", { detalle: cambio.mensaje });
  } catch (e) {
    terminar();
    toast.error("No se pudo deshacer", { detalle: e instanceof Error && e.message ? e.message : cambio.mensaje });
  }
}

function alPulsar(evento: KeyboardEvent): void {
  if (evento.defaultPrevented || evento.shiftKey || evento.altKey || evento.key.toLowerCase() !== "z" || !conModificador(evento)) return;
  if (seEscribe(evento.target) || document.querySelector('[role="dialog"][data-state="open"], dialog[open]')) return;
  const ultimo = cambios[cambios.length - 1];
  if (!ultimo || ultimo.modulo !== moduloAbierto()) return;
  evento.preventDefault();
  void deshacer(ultimo);
}

function olvidarCambios(): void {
  cambios.forEach((c) => toast.cerrar(c.aviso));
  cambios = [];
}

/** Dice el cambio que se acaba de guardar y ofrece deshacerlo. `detalle` es una consecuencia que no se ve en la pantalla. `revertir` devuelve el dato a como estaba y actualiza la vista. */
export function avisarConDeshacer(mensaje: string, revertir: () => Promise<unknown>, detalle?: string): void {
  if (!escuchando) {
    escuchando = true;
    window.addEventListener("keydown", alPulsar);
    window.addEventListener("pulso:session-changed", olvidarCambios);
  }
  // Un solo aviso a la vez: el botón es del último cambio; los anteriores se recuperan con el atajo.
  const previo = cambios[cambios.length - 1];
  if (previo) toast.cerrar(previo.aviso);
  const cambio: Cambio = { mensaje, modulo: moduloAbierto(), deshacer: revertir, aviso: "" };
  cambio.aviso = toast.exito(mensaje, { detalle, duracion: DURACION_MS, accion: { label: "Deshacer", onSelect: () => void deshacer(cambio) } });
  cambios = [...cambios, cambio].slice(-MAX_CAMBIOS);
}
