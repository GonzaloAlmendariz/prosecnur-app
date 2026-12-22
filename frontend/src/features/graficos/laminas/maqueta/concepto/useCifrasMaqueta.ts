// Las cifras de los gráficos de la lámina abierta, del motor (`/api/graficos/maqueta-cifras`): sin PowerPoint ni imagen.
// Se piden al quedarse un momento en la lámina, de a tres gráficos para no ocupar el motor de corrido, y quedan en memoria.

import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { getSession } from "../../../../../api/core";
import { apiGraficosMaquetaCifras, type DibujoMaqueta } from "../../../../../api/graficosMaqueta";
import type { Slide } from "../../../../../api/graficos";
import { buildGraficosConfigFromStore } from "../../../configSnapshot";
import { useGraficosReportScope } from "../../../reportScope";
import { usePlanStore } from "../../../store";
import { useDatosInformeUi } from "../../datosInforme/store";
import { clavesDeCifras, guardarCifras, laminaConSlots, leerCifras, leerUltimo, olvidarCifras } from "./cacheCifras";

/** Pausa antes de pedir: pasar láminas con las flechas o arrastrar un ajuste no lanza un cálculo por paso. */
const PAUSA_MS = 220;
const POR_PEDIDO = 3;
/** Un cálculo que falló se vuelve a pedir al volver a la lámina. */
const FALLO: DibujoMaqueta = { forma: "error" };

const EVENTOS = ["pulso:session-changed", "pulso:session-lost", "pulso:project-closed", "pulso:active-base-changed", "pulso:analitica-source-changed", "pulso:codif-source-changed"];
let generacion = 0;
const oyentes = new Set<() => void>();
if (typeof window !== "undefined") {
  for (const ev of EVENTOS) window.addEventListener(ev, () => { generacion += 1; olvidarCifras(); oyentes.forEach((f) => f()); });
}

export type CifraDeRanura = { dibujo: DibujoMaqueta | null; estado: "lista" | "esperando" | "recalculando" };

export function useCifrasMaqueta(slide: Slide, habilitada: boolean): ReadonlyMap<string, CifraDeRanura> {
  const scope = useGraficosReportScope(useLocation().search);
  const plan = usePlanStore((s) => s.plan);
  const presets = usePlanStore((s) => s.presets);
  const paletas = usePlanStore((s) => s.paletas);
  const vinculos = usePlanStore((s) => s.paletasVinculos);
  const estilo = usePlanStore((s) => s.estiloCliente);
  const overrides = usePlanStore((s) => s.overridesReusables);
  const reglas = usePlanStore((s) => s.scopeRules);
  const informe = useDatosInformeUi((s) => s.version);
  const [, redibujar] = useState(0);
  useEffect(() => {
    const oir = () => redibujar((n) => n + 1);
    oyentes.add(oir);
    return () => { oyentes.delete(oir); };
  }, []);
  // Las demás láminas no entran a la clave: editar otra no recalcula ésta.
  const planSinLaminas = useMemo(() => { const { slides: _s, ...resto } = plan; return JSON.stringify(resto); }, [plan]);
  const contexto = useMemo(() => JSON.stringify([getSession(), generacion, scope, presets, paletas, vinculos, estilo, overrides, reglas, informe]) + planSinLaminas,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scope, presets, paletas, vinculos, estilo, overrides, reglas, informe, planSinLaminas, generacion]);
  const claves = useMemo(() => clavesDeCifras(slide, contexto), [slide, contexto]);
  const firma = useMemo(() => [...claves.values()].join("\n"), [claves]);

  useEffect(() => {
    if (!habilitada) return;
    const faltan = [...claves].filter(([, clave]) => (leerCifras(clave) ?? FALLO).forma === "error").map(([slot]) => slot);
    if (!faltan.length) return;
    const corte = new AbortController();
    const espera = window.setTimeout(async () => {
      for (let i = 0; i < faltan.length && !corte.signal.aborted; i += POR_PEDIDO) {
        const tanda = faltan.slice(i, i + POR_PEDIDO);
        let cifras: Readonly<Record<string, DibujoMaqueta>> = {};
        try {
          cifras = await apiGraficosMaquetaCifras({
            slide: laminaConSlots(slide, tanda), config: buildGraficosConfigFromStore(), signal: corte.signal,
            ...(scope === "consolidated" ? { scope: "consolidated" as const } : {}),
          });
        } catch { /* Sin cifras la maqueta muestra la ficha del tipo; la vista previa dice el error del motor. */ }
        if (corte.signal.aborted) return;
        for (const slot of tanda) guardarCifras(claves.get(slot) as string, `${slide.id}|${slot}`, cifras[slot] ?? FALLO);
        redibujar((n) => n + 1);
      }
    }, PAUSA_MS);
    return () => { window.clearTimeout(espera); corte.abort(); };
    // `slide` y `claves` entran por la firma: un render sin cambios no reinicia la espera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma, habilitada, scope]);

  return new Map([...claves].map(([slot, clave]): [string, CifraDeRanura] => {
    const dibujo = leerCifras(clave);
    if (dibujo) return [slot, { dibujo, estado: "lista" }];
    const antes = leerUltimo(`${slide.id}|${slot}`);
    return [slot, antes ? { dibujo: antes, estado: "recalculando" } : { dibujo: null, estado: "esperando" }];
  }));
}
