import { TriangleAlert } from "lucide-react";
import type { MuestraEnviada } from "../../../../../api/monitoreoMuestraEnviada";

/** Lo que dice el aviso cuando el backend no trae su propio texto. */
export const TEXTO_SIN_ENVIO = "Mide contra la muestra viva de Hojas de ruta: todavía no se envió.";

export type AvisoDeMuestra = { titulo: string; texto: string; accion: string };

/**
 * Qué aviso corresponde, o ninguno (modelo puro, para el test).
 *
 * - `distinta`: Hojas de ruta volvió a sortear después del envío (I4, ADR 0118
 *   §3, enmienda 2026-11-01). El remedio es reenviar.
 * - `sin_envio` con muestra viva (Z14): Monitoreo mide contra la muestra de
 *   Hojas de ruta tal como está, que puede cambiar si se vuelve a sortear. El
 *   remedio es enviarla.
 */
export function avisoDeMuestra(muestra: MuestraEnviada | null): AvisoDeMuestra | null {
  if (!muestra) return null;
  if (muestra.estado === "distinta" && muestra.texto) {
    return { titulo: "Hojas de ruta tiene otra muestra", texto: muestra.texto, accion: "Reenviar desde Hojas de ruta" };
  }
  if (muestra.estado === "sin_envio" && (muestra.umpVivas > 0 || muestra.texto)) {
    return { titulo: "Muestra sin enviar", texto: muestra.texto || TEXTO_SIN_ENVIO, accion: "Enviar desde Hojas de ruta" };
  }
  return null;
}

/** El matiz de la tarjeta: de dónde viene la muestra contra la que se mide. */
export function origenDeLaMuestra(muestra: MuestraEnviada | null): string {
  if (muestra?.estado === "sin_envio" && muestra.fuente === "viva") return "Muestra viva de Hojas de ruta, todavía sin enviar.";
  return "Viene de Hojas de ruta.";
}

/**
 * Monitoreo y Material miden contra la muestra enviada. Si la de Hojas de ruta
 * ya es otra, o si todavía no se envió y se mide contra la viva, Monitoreo lo
 * dice al lado de la muestra de campo, con la causa y la acción en Hojas de
 * ruta. No corrige nada.
 */
export function AvisoDeMuestraEnviada({ muestra, onAbrirHojas }: { muestra: MuestraEnviada | null; onAbrirHojas: () => void }) {
  const aviso = avisoDeMuestra(muestra);
  if (!aviso) return null;
  return (
    <div className="mon-ins-aviso-muestra" role="status">
      <strong><TriangleAlert size={14} aria-hidden="true" />{aviso.titulo}</strong>
      <p>{aviso.texto}</p>
      <button data-estilo-propio type="button" className="mon-ins-boton is-primario" onClick={onAbrirHojas}>{aviso.accion}</button>
    </div>
  );
}
