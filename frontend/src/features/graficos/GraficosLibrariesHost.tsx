// Anfitrión de Gráficos: reescribe los enlaces a paneles retirados y anuncia los avisos del plan al abrirlo. G15
// (19-12): la Biblioteca de graficadores (`panel=biblioteca-graficadores`) salió; el catálogo único es "Tipo de gráfico"
// y su enlace viejo abre ese selector en Láminas (panelesGraficos.ts). Quedan aquí las dos utilidades que lo usaban.
import { useEffect, type ReactNode } from "react";
import type { GraficadorMetadata, GraficadorRef, SlideMetadata } from "../../api/client";
import { useLocation, useNavigate } from "react-router-dom";
import { panelAbiertoEn, searchConPanel } from "../../lib/navegacion/paneles";
import { conNivel } from "../../lib/navegacion/direccion";
import { esSoloDeIndicadores } from "./indicadoresEnLamina";
import { esRefIndicador } from "./refIndicador";
import { PANEL_AVISOS_INFORME, searchDePanelRetirado } from "./panelesGraficos";
import { PANEL_TIPO_GRAFICO } from "./laminas/selectores/panelesSelectores";
import { MODO_LAMINA_POR_DEFECTO, useSelectoresUi } from "./laminas/selectores/selectoresStore";
// Destino de los avisos del plan al abrirlo (migración de la población antigua) y su toast mientras Gráficos está abierto.
import { useAnuncioAvisosPlan } from "./avisosPlan";

export function compatibleGraficadorRef(
  meta: GraficadorMetadata,
  previous: GraficadorRef | null,
): GraficadorRef {
  const args: Record<string, unknown> = {};
  const previousArgs = previous?.args ?? {};
  for (const arg of meta.args) {
    if (previousArgs[arg.name] !== undefined) {
      args[arg.name] = previousArgs[arg.name];
    }
  }
  // Una lista de preguntas no pasa a un gráfico que solo lee indicadores: dejaría el gráfico vacío.
  if (esSoloDeIndicadores(meta.name) && args.vars !== undefined) {
    const indicadores = Array.isArray(args.vars) ? args.vars.filter(esRefIndicador) : [];
    if (indicadores.length) args.vars = indicadores;
    else delete args.vars;
  }
  return { graficador: meta.name, args };
}

export function slideAcceptsGraphSlot(
  metadata: SlideMetadata | undefined,
  slotName: string,
): boolean {
  if (!metadata) return false;
  if (metadata.slot_specs !== undefined) {
    return metadata.slot_specs.some(
      (slot) => slot.name === slotName && slot.role === "chart",
    );
  }
  return metadata.slots.includes(slotName);
}

export function GraficosLibrariesHost({ children }: { children: ReactNode }) {
  // G10 (2026-11-14) y G15 (19-12): las bibliotecas de modelos y de graficadores se retiraron. Su enlace viejo abre el
  // selector de Tipo de lámina o de Tipo de gráfico; mientras se reescribe la dirección no se montan las pestañas, que
  // leerían el panel viejo.
  const location = useLocation();
  const navigate = useNavigate();
  // R22: el recordatorio de los avisos del plan lleva a Láminas con el panel de Avisos abierto.
  useAnuncioAvisosPlan(() => {
    navigate({ pathname: "/graficos", search: searchConPanel(conNivel(location.search, "pestana", "laminas"), PANEL_AVISOS_INFORME) });
  });
  const searchReemplazo = searchDePanelRetirado(location.search);
  useEffect(() => {
    if (searchReemplazo === null) return;
    if (panelAbiertoEn(searchReemplazo, PANEL_TIPO_GRAFICO)) useSelectoresUi.getState().prepararGrafico();
    else useSelectoresUi.getState().prepararLamina(MODO_LAMINA_POR_DEFECTO);
    navigate({ pathname: location.pathname, search: searchReemplazo, hash: location.hash }, { replace: true });
  }, [searchReemplazo, location.pathname, location.hash, navigate]);

  return <>{searchReemplazo === null ? children : null}</>;
}
