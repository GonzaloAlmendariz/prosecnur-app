// Los datos del estudio para las láminas de ejemplo del formato (ejemploDelEstudio.ts): los títulos del informe y una
// pregunta categórica y otra de dos opciones con sus conteos reales. Los conteos salen de la misma memoria que la tarjeta
// del gráfico (`cargarCategorias`), así que pedirlos desde varias vistas no repite la consulta.

import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { nombreVisibleDelProyecto } from "../../../api/workspace";
import { useOptionalSession } from "../../../lib/SessionContext";
import { useOptionalProjectShell } from "../../project/ProjectShell";
import { preguntaDeLamina } from "../laminas/modeloMaqueta";
import { varCalificada } from "../laminas/ordenCategorias";
import { cargarCategorias } from "../laminas/useCategoriasGrafico";
import { useGraficosReportScope } from "../reportScope";
import { usePlanStore } from "../store";
import { useVariables } from "../useVariables";
import { barrasDesdeConteos, candidatasDeEjemplo, esDeUnaRespuesta, type EjemploLamina } from "./ejemploDelEstudio";

type Preguntas = Pick<EjemploLamina, "pregunta" | "dicotomica">;
/**
 * Lo ya elegido por sesión, base, alcance y candidatas: el efecto se vuelve a montar varias veces mientras cargan las
 * variables (y dos veces en desarrollo), y sin esta memoria cada vuelta descartaba lo leído y la lámina tardaba en llenarse.
 */
const memoria = new Map<string, Preguntas>();

const texto = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);

export function useEjemploDelEstudio(): EjemploLamina {
  const slides = usePlanStore((s) => s.plan.slides);
  const { variables } = useVariables();
  const shell = useOptionalProjectShell();
  const sesionCtx = useOptionalSession();
  const baseActiva = sesionCtx?.state?.active_base;
  const sesion = sesionCtx?.state?.session_id;
  const scope = useGraficosReportScope(useLocation().search);

  // El nombre que muestra la cabecera (el de la Ficha del estudio), no el del archivo: es el que lleva la portada.
  const nombreDelEstudio = shell ? nombreVisibleDelProyecto(shell.project.status) : null;
  const titulos = useMemo(() => {
    const portada = slides.find((s) => s.tipo === "p_slide_portada");
    const seccion = slides.find((s) => s.tipo === "p_slide_seccion");
    return {
      portada: texto((portada?.payload as Record<string, unknown> | undefined)?.titulo) ?? texto(nombreDelEstudio),
      seccion: texto((seccion?.payload as Record<string, unknown> | undefined)?.titulo),
    };
  }, [slides, nombreDelEstudio]);

  const candidatas = useMemo(() => {
    const refs = slides.map(preguntaDeLamina).filter((r): r is string => !!r);
    return candidatasDeEjemplo(refs, variables);
  }, [slides, variables]);
  const firma = candidatas.join("|");

  const clave = `${sesion ?? ""}|${baseActiva ?? ""}|${scope}|${firma}`;
  const [preguntas, setPreguntas] = useState<Preguntas>(() => memoria.get(clave) ?? {});
  useEffect(() => {
    let vivo = true;
    const yaLeidas = memoria.get(clave);
    if (yaLeidas) { setPreguntas(yaLeidas); return; }
    const tituloDe = (ref: string) => {
      // "base$pregunta" o "pregunta", como las guarda el plan.
      const corte = ref.indexOf("$");
      const fuente = corte > 0 ? ref.slice(0, corte) : null;
      const nombre = corte > 0 ? ref.slice(corte + 1) : ref;
      const v = variables.find((x) => x.name === nombre && (!fuente || !(x as { source?: string }).source || (x as { source?: string }).source === fuente));
      // Una de opción múltiple no sirve: sus conteos son menciones (esDeUnaRespuesta).
      return v && esDeUnaRespuesta(v.tipo) ? texto(v.label) ?? null : null;
    };
    // Se leen en orden y se para al tener las dos: la primera categórica de tres opciones o más y la primera de dos
    // opciones con las dos respondidas (una de 100 % y 0 % no muestra la forma de "Sí y No"). En orden y no todas juntas,
    // porque el servidor las calcula una a una y la primera que sirve suele estar entre las primeras del informe.
    void (async () => {
      const elegidas: Preguntas = {};
      for (const ref of candidatas) {
        if (elegidas.pregunta && elegidas.dicotomica) break;
        const titulo = tituloDe(ref);
        if (!titulo) continue;
        let datos = null;
        try {
          datos = await cargarCategorias(varCalificada(ref, baseActiva, scope), scope);
        } catch {
          datos = null;
        }
        const leida = barrasDesdeConteos((datos?.categorias ?? []).map((c) => ({ etiqueta: c.etiqueta, n: c.n })));
        if (!leida) continue;
        if (leida.barras.length >= 3 && !elegidas.pregunta) elegidas.pregunta = { titulo, ...leida, barras: leida.barras.slice(0, 5) };
        else if (leida.barras.length === 2 && !elegidas.dicotomica && leida.barras.every((b) => b.pct > 0)) elegidas.dicotomica = { titulo, ...leida };
        // La categórica se muestra apenas se tiene, sin esperar a la de dos opciones.
        if (vivo && elegidas.pregunta) setPreguntas({ ...elegidas });
      }
      // Lo leído se guarda aunque el efecto ya se haya desmontado: la vuelta siguiente lo toma sin volver a pedir.
      memoria.set(clave, elegidas);
      if (vivo) setPreguntas(elegidas);
    })();
    return () => { vivo = false; };
    // `variables` sólo da los títulos: la firma de candidatas ya cambia cuando cambian.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  return useMemo(() => ({ ...titulos, ...preguntas }), [titulos, preguntas]);
}
