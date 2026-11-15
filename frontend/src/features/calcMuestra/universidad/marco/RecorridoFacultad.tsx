/**
 * Piezas del recorrido de una facultad: lo que llega a cada criterio, los
 * pasos que el motor corre sin tarjeta y el cierre. Salieron de
 * `FacultadDecisionBloque.tsx`, que pasa de mil líneas y no admite componentes
 * nuevos dentro.
 */
import { fmtInt } from "../../sharedCore";
import type { PasoFacultad } from "./embudoCursosHorarioModel";

/**
 * G39 · Cuántos cursos-horario llegan a este criterio.
 *
 * Puesta antes de cada criterio, la secuencia se lee como lo que es: cuántos
 * candidatos hay cuando te toca decidir, y cuántos había al empezar.
 */
export function LleganAlCriterio({ llegan, universo }: { llegan: number | null; universo: number | null }) {
  if (llegan == null || universo == null || universo <= 0) return null;
  const pct = Math.round((llegan / universo) * 100);
  return (
    <p className="cmv2-chfp-llegan" role="note">
      <span className="cmv2-chfp-llegan-texto">
        <strong>{fmtInt(llegan)}</strong> de {fmtInt(universo)} cursos-horario llegan a este criterio
        <span className="cmv2-chfp-llegan-pct">{pct} %</span>
      </span>
      <span className="cmv2-chfp-llegan-track" aria-hidden="true">
        <span style={{ width: `${Math.max(0, Math.min(100, (llegan / universo) * 100))}%` }} />
      </span>
    </p>
  );
}

/**
 * G39 · El cierre del recorrido: qué queda cuando ya no hay más criterios. Es
 * la misma cifra del titular de la facultad, al final del camino que la
 * produjo.
 */
export function CierreDelRecorrido({ quedan, universo }: { quedan: number | null; universo: number | null }) {
  if (quedan == null || universo == null || universo <= 0) return null;
  const pct = Math.round((quedan / universo) * 100);
  return (
    <p className="cmv2-chfp-cierre" role="note">
      Con todos los criterios quedan <strong>{fmtInt(quedan)}</strong> de {fmtInt(universo)} cursos-horario
      <span className="cmv2-chfp-cierre-pct">{pct} %</span>
    </p>
  );
}

/** Dónde se decide un paso que no tiene tarjeta en el bloque de la facultad. */
const DESTINO: Record<string, { seccion: string; ancla: string }> = {
  faculty_curso: { seccion: "Punto de partida", ancla: "cmv2-chfp-partida" },
  c7: { seccion: "Reglas comunes", ancla: "cmv2-chfp-reglas-comunes" },
  c8_facultad: { seccion: "Reglas comunes", ancla: "cmv2-chfp-reglas-comunes" },
  c8: { seccion: "Reglas comunes", ancla: "cmv2-chfp-reglas-comunes" },
  manual_excluded: { seccion: "Ajuste fino", ancla: "cmv2-chfp-ajuste-fino" },
};

/** Lleva la vista y el foco a la sección donde se decide el paso. */
export function irA(ancla: string) {
  const destino = document.getElementById(ancla);
  if (!destino) return;
  const reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  // El destino es una sección, no un control: tabIndex -1 la hace enfocable
  // sin meterla en el orden de tabulación. Sin el foco, quien navega con
  // teclado o lector se queda en el botón aunque la vista se haya movido.
  if (!destino.hasAttribute("tabindex")) destino.setAttribute("tabindex", "-1");
  destino.focus({ preventScroll: true });
  destino.scrollIntoView({ behavior: reducido ? "auto" : "smooth", block: "start" });
}

/**
 * Un paso del motor que corre en esta facultad y no se decide aquí: la
 * composición (regla común), matriculados sin columna o las exclusiones
 * manuales. Va en su turno para que el recorrido cuadre de arriba abajo; sin
 * esta línea, la composición quitaba cursos-horario entre dos tarjetas sin
 * que nada lo dijera.
 */
export function PasoSinTarjeta({ paso }: { paso: PasoFacultad }) {
  const destino = DESTINO[paso.id];
  const efecto = !paso.aplicado
    ? "no se aplica"
    : paso.quita > 0
      ? `quita ${fmtInt(paso.quita)} y quedan ${fmtInt(paso.quedan)}`
      : "no quita ninguno";
  return (
    <p className="cmv2-chfp-paso-sin-tarjeta" role="note" data-aplicado={paso.aplicado || undefined}>
      <span className="cmv2-chfp-paso-sin-tarjeta-rotulo">{paso.rotulo}</span>
      <span className="cmv2-chfp-paso-sin-tarjeta-efecto" data-quita={paso.quita > 0 || undefined}>
        {efecto}
      </span>
      {destino ? (
        <button type="button" className="cmv2-chfp-paso-sin-tarjeta-ir" onClick={() => irA(destino.ancla)}>
          Se decide en {destino.seccion}
        </button>
      ) : null}
    </p>
  );
}
