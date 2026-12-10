import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type {
  GraficadorMetadata,
  GraficadorRef,
  SlideMetadata,
} from "../../api/client";
import { useLocation, useNavigate } from "react-router-dom";
import { searchConPanel, usePanelDireccionable } from "../../lib/navegacion/paneles";
import { conNivel } from "../../lib/navegacion/direccion";
import GraficadorPicker from "./GraficadorPicker";
import {
  PANEL_AVISOS_INFORME,
  PANEL_BIBLIOTECA_GRAFICADORES,
  searchDePanelRetirado,
} from "./panelesGraficos";
import { usePlanStore } from "./store";
import { useGraficosRegistry } from "./useGraficosRegistry";
import { MODO_LAMINA_POR_DEFECTO, useSelectoresUi } from "./laminas/selectores/selectoresStore";
// Destino de los avisos del plan al abrirlo (migración de la población antigua) y su toast mientras Gráficos está abierto.
import { useAnuncioAvisosPlan } from "./avisosPlan";

export type GraficadorLibraryTarget = {
  slideId: string;
  slotName: string;
  slotLabel: string;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
};

type GraficosLibrariesContextValue = {
  openGraficadoresLibrary: (target: GraficadorLibraryTarget) => void;
};

const GraficosLibrariesContext = createContext<GraficosLibrariesContextValue | null>(null);

export function useGraficosLibraries(): GraficosLibrariesContextValue {
  const context = useContext(GraficosLibrariesContext);
  if (!context) {
    throw new Error("useGraficosLibraries debe usarse dentro de GraficosLibrariesHost");
  }
  return context;
}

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
  // G10 (2026-11-14): la Biblioteca de modelos se retiró. Su enlace viejo abre el selector de Tipo de lámina para
  // insertar; mientras se reescribe la dirección no se montan las pestañas, que leerían el panel viejo.
  const location = useLocation();
  const navigate = useNavigate();
  // R22: el recordatorio de los avisos del plan lleva a Láminas con el panel de Avisos abierto.
  useAnuncioAvisosPlan(() => {
    navigate({ pathname: "/graficos", search: searchConPanel(conNivel(location.search, "pestana", "laminas"), PANEL_AVISOS_INFORME) });
  });
  const searchReemplazo = searchDePanelRetirado(location.search);
  useEffect(() => {
    if (searchReemplazo === null) return;
    useSelectoresUi.getState().prepararLamina(MODO_LAMINA_POR_DEFECTO);
    navigate({ pathname: location.pathname, search: searchReemplazo, hash: location.hash }, { replace: true });
  }, [searchReemplazo, location.pathname, location.hash, navigate]);
  const graficadoresPanel = usePanelDireccionable(PANEL_BIBLIOTECA_GRAFICADORES);
  const [graficadorTarget, setGraficadorTarget] = useState<GraficadorLibraryTarget | null>(null);
  const { slidesById } = useGraficosRegistry();
  const hostFocusAnchorRef = useRef<HTMLSpanElement>(null);

  const openGraficadoresLibrary = useCallback((target: GraficadorLibraryTarget) => {
    setGraficadorTarget(target);
    graficadoresPanel.abrir();
  }, [graficadoresPanel.abrir]);

  const closeGraficadoresLibrary = useCallback(() => {
    setGraficadorTarget(null);
    graficadoresPanel.cerrar();
  }, [graficadoresPanel.cerrar]);

  useEffect(() => {
    if (!graficadoresPanel.abierto) setGraficadorTarget(null);
  }, [graficadoresPanel.abierto]);

  const commitGraficador = useCallback((meta: GraficadorMetadata) => {
    const target = graficadorTarget;
    if (!target) return;

    const state = usePlanStore.getState();
    const slide = state.plan.slides.find((item) => item.id === target.slideId);
    const validSlot = slideAcceptsGraphSlot(
      slide ? slidesById[slide.tipo] : undefined,
      target.slotName,
    );
    if (!slide || !validSlot) {
      closeGraficadoresLibrary();
      return;
    }

    const previous = slide.payload[target.slotName] as GraficadorRef | undefined;
    state.setSlot(
      target.slideId,
      target.slotName,
      compatibleGraficadorRef(meta, previous ?? null),
    );
    closeGraficadoresLibrary();
  }, [closeGraficadoresLibrary, graficadorTarget, slidesById]);

  const context = useMemo<GraficosLibrariesContextValue>(() => ({
    openGraficadoresLibrary,
  }), [openGraficadoresLibrary]);

  return (
    <GraficosLibrariesContext.Provider value={context}>
      {searchReemplazo === null ? children : null}
      <span
        ref={hostFocusAnchorRef}
        className="pulso-sr-only"
        tabIndex={-1}
      >
        Editor de gráficos
      </span>
      <GraficadorPicker
        open={graficadoresPanel.abierto}
        onPick={graficadorTarget ? commitGraficador : undefined}
        onCancel={closeGraficadoresLibrary}
        panel={graficadoresPanel}
        returnFocusRef={graficadorTarget?.returnFocusRef}
        fallbackFocusRef={hostFocusAnchorRef}
      />
    </GraficosLibrariesContext.Provider>
  );
}
