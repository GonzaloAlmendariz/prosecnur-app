// Analítica › Comparativos (D6, ADR 0142): una sola pestaña para comparar bases, con tres vistas. La serie de
// mediciones armonizada en Carga › Equivalencias, las tablas multibase (una hoja por valor de la llave de origen) y la
// base panel (las mismas personas entre mediciones). Las dos últimas eran pestañas propias hasta el 2026-12-09; sus
// claves se leen como alias en `pestanaAnalitica.ts`. La vista va en `?panel=`, como las de Indicadores.

import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { CabeceraDeAnalitica } from "../cabecera/CabeceraDeAnalitica";
import { SegmentadoDeIndicadores, type OpcionSegmentada } from "../indicadores/SegmentadoDeIndicadores";
import { ComparativosPane } from "../panes/ComparativosPane";
import { MultibaseTablasPane } from "../panes/MultibaseTablasPane";
import { PanelBasePane } from "../panes/PanelBasePane";
import { InterruptorBasePanel } from "./InterruptorBasePanel";
import { conNivel } from "../../../lib/navegacion/direccion";
import { searchConPanel, searchSinPanel, usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { PANEL_BASE_PANEL, PANEL_TABLAS_MULTIBASE } from "../panelesAnalitica";
import { GitBranch, GitCompare, GitMerge, TrendingUp } from "../../../vendor/lucide-react";
import {
  ROTULO_VISTA_COMPARATIVOS,
  vistaPedida,
  vistasDisponibles,
  type VistaDeComparativos,
} from "./vistasDeComparativos";
import "../indicadores/indicadores.css";
import "./comparativos.css";

const ICONO: Record<VistaDeComparativos, typeof GitCompare> = { serie: TrendingUp, tablas: GitBranch, panel: GitMerge };

export function PestanaComparativos({ serie, tablasMultibase, fuente }: {
  /** El estudio tiene dos o más bases: vista de la serie y base panel. */
  serie: boolean;
  /** Base integrada con llave de origen: tablas multibase. */
  tablasMultibase: boolean;
  /** La barra de fuente del módulo, para las vistas que usan la cabecera común. */
  fuente: ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const tablas = usePanelDireccionable(PANEL_TABLAS_MULTIBASE);
  const panel = usePanelDireccionable(PANEL_BASE_PANEL);
  const disponibles = vistasDisponibles({ serie, tablasMultibase });
  const vista = vistaPedida(tablas.abierto ? PANEL_TABLAS_MULTIBASE.id : panel.abierto ? PANEL_BASE_PANEL.id : null, disponibles);
  if (!vista) return null;

  const elegir = (v: VistaDeComparativos) => {
    const sinFoco = conNivel(location.search, "foco", null);
    const search = v === "tablas"
      ? searchConPanel(sinFoco, PANEL_TABLAS_MULTIBASE)
      : v === "panel"
        ? searchConPanel(sinFoco, PANEL_BASE_PANEL)
        : searchSinPanel(sinFoco, tablas.abierto ? PANEL_TABLAS_MULTIBASE : PANEL_BASE_PANEL);
    navigate({ pathname: location.pathname, search }, { replace: true });
  };
  const opciones: OpcionSegmentada<VistaDeComparativos>[] = disponibles.map((v) => ({ valor: v, rotulo: ROTULO_VISTA_COMPARATIVOS[v], icono: ICONO[v] }));
  const segmentado = disponibles.length > 1
    ? <SegmentadoDeIndicadores etiqueta="Vista" valor={vista} opciones={opciones} onCambio={elegir} className="ind-segmentado--vista" />
    : null;

  if (vista === "serie") return <ComparativosPane vistas={segmentado} />;
  return (
    <div className="comparativos-vista" data-audit-ready="analitica-comparativos" data-vista-comparativos={vista}>
      <CabeceraDeAnalitica titulo="Comparativos" icono={GitCompare} fuente={<>{segmentado}{fuente}</>} />
      {vista === "tablas" ? <MultibaseTablasPane /> : <><InterruptorBasePanel /><PanelBasePane /></>}
    </div>
  );
}
