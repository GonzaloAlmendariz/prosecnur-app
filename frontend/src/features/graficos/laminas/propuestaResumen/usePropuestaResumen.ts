// Pide la propuesta del motor de una lámina de resumen como job (POST /api/graficos/resumenes/propuesta/job y poll de
// /api/jobs/<id>, propuestaPorJob.ts; sin la ruta del job, el síncrono). Se pide al mostrarla y a demanda, nunca por tecla. Si después cambian los ajustes que la deciden
// (cruces, topes, modo), queda marcada como desactualizada hasta que el analista la vuelva a pedir. Lo traído se guarda
// por sesión, alcance y firma de la lámina: volver a la lámina sin cambios no la recalcula.

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, getSession } from "../../../../api/core";
import type { Slide } from "../../../../api/graficos";
import { apiGraficosPropuestaResumen, apiGraficosPropuestaResumenJob, type PropuestaResumen } from "../../../../api/graficosPropuesta";
import { apiJobCancel } from "../../../../api/jobs";
import { iniciarJobPoll } from "../../../../hooks/useJob";
import { crearCargaPropuestaPorJob } from "./propuestaPorJob";
import { buildGraficosConfigFromStore } from "../../configSnapshot";
import { usePlanStore } from "../../store";
import { leerPreguntasClave } from "../preguntasClave/modeloPreguntasClave";
import { firmaClaves, firmaLamina } from "./modeloPropuesta";

export type EstadoPropuesta =
  | { fase: "inactiva" }
  | { fase: "cargando" }
  | { fase: "lista"; datos: PropuestaResumen; firma: string; claves: string }
  | { fase: "error"; mensaje: string };

const guardadas = new Map<string, PropuestaResumen>();

/** Una sola instancia por app: recuerda si el backend tiene la ruta del job. */
const cargarPropuesta = crearCargaPropuestaPorJob({
  lanzar: apiGraficosPropuestaResumenJob,
  sincrono: apiGraficosPropuestaResumen,
  poll: (jobId, onUpdate) => iniciarJobPoll(jobId, onUpdate),
  cancelar: apiJobCancel,
});
const TOPE = 24;

if (typeof window !== "undefined") {
  for (const ev of ["pulso:session-changed", "pulso:session-lost", "pulso:project-closed", "pulso:active-base-changed",
    "pulso:analitica-source-changed", "pulso:codif-source-changed"]) window.addEventListener(ev, () => guardadas.clear());
}

/** La sesión, o vacío donde no hay almacenamiento (render en servidor, pruebas). */
const sesion = (): string => { try { return getSession() ?? ""; } catch { return ""; } };
const claveDe = (scope: string, firma: string, claves: string) => `${sesion()}|${scope}|${firma}|${claves}`;

/** Por qué la propuesta mostrada puede no ser la de ahora: cambió la lámina o cambiaron las preguntas clave (H14). */
export type DesfasePropuesta = "lamina" | "claves" | null;

/** El error del motor dicho para el analista. */
export function mensajeError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === "E_PROPUESTA_TIPO") return "El motor sólo propone el resumen ejecutivo y el resumen de diferencias.";
    if (e.code === "E_PROPUESTA_LAMINA_INVALIDA") return "El motor no pudo leer esta lámina. Falta revisar la pregunta y los cruces.";
    if (e.code === "E_PROPUESTA_SIN_LAMINA") return "Esta lámina ya no está en el informe.";
  }
  return "El motor no pudo armar la propuesta. Se puede intentar de nuevo en un momento.";
}

export function usePropuestaResumen(slide: Slide, scope: "active" | "consolidated", autoCargar: boolean) {
  const firma = firmaLamina(slide);
  // Las preguntas clave del estudio deciden la propuesta tanto como la lámina (H14): van en la firma.
  const clavesGuardadas = usePlanStore((s) => s.plan.preguntas_clave);
  const claves = firmaClaves(leerPreguntasClave({ preguntas_clave: clavesGuardadas }));
  const [estado, setEstado] = useState<EstadoPropuesta>(() => {
    const ya = guardadas.get(claveDe(scope, firma, claves));
    if (ya) return { fase: "lista", datos: ya, firma, claves };
    return autoCargar ? { fase: "cargando" } : { fase: "inactiva" };
  });
  const pedido = useRef<AbortController | null>(null);
  const fase = useRef(estado.fase);
  fase.current = estado.fase;
  const slideId = slide.id;

  const cargar = useCallback(() => {
    pedido.current?.abort();
    // Se lee la lámina vigente al disparar, no la de un render: es la que se está editando, sin guardar.
    const plan = usePlanStore.getState().plan;
    const vigente = plan.slides.find((s) => s.id === slideId);
    if (!vigente) { setEstado({ fase: "error", mensaje: "Esta lámina ya no está en el informe." }); return; }
    const f = firmaLamina(vigente);
    const c = firmaClaves(leerPreguntasClave(plan));
    const k = claveDe(scope, f, c);
    const ya = guardadas.get(k);
    if (ya) { setEstado({ fase: "lista", datos: ya, firma: f, claves: c }); return; }
    const ctl = new AbortController();
    pedido.current = ctl;
    setEstado({ fase: "cargando" });
    cargarPropuesta({ slide: vigente, config: buildGraficosConfigFromStore(), scope, signal: ctl.signal })
      .then((datos) => {
        if (ctl.signal.aborted) return;
        if (pedido.current === ctl) pedido.current = null;
        guardadas.set(k, datos);
        if (guardadas.size > TOPE) { const primera = guardadas.keys().next().value; if (primera !== undefined) guardadas.delete(primera); }
        setEstado({ fase: "lista", datos, firma: f, claves: c });
      })
      .catch((e: unknown) => {
        if (ctl.signal.aborted) return;
        if (pedido.current === ctl) pedido.current = null;
        setEstado({ fase: "error", mensaje: mensajeError(e) });
      });
  }, [slideId, scope]);

  // Se pide sola al mostrarse con «Los propone el motor»; en «Los escribo yo», sólo cuando el analista la trae.
  useEffect(() => {
    // Un pedido ya en curso (el clic de «Traer la propuesta» abre la propuesta y la pide) no se relanza: con el job, el
    // segundo pedido cancelaba el primero y calculaba dos veces.
    if (autoCargar && fase.current !== "lista" && fase.current !== "error" && !(pedido.current && !pedido.current.signal.aborted)) cargar();
  }, [autoCargar, cargar]);

  useEffect(() => () => pedido.current?.abort(), []);

  const desfase: DesfasePropuesta = estado.fase !== "lista" ? null
    : estado.firma !== firma ? "lamina" : estado.claves !== claves ? "claves" : null;
  return { estado, cargar, desfase };
}
