import { TabHeading, type TabHeadingEstado } from "../../../../components/TabHeading";
import { PasosDeSeccion } from "../../general/PasosDeSeccion";
import type { PasoDeSeccion } from "../../general/modeloPestanas";
import type { GuideStatus } from "../../sharedCore";
import type { CalcMuestraSidebarTab } from "../universidadTabs";

// La cabecera de pestaña de Cálculo de muestra es el TabHeading del kit (L14),
// la misma de Carga, Validación y Analítica. «Pendiente» no se declara: una
// pestaña sin empezar no tiene estado que decir todavía.
const ESTADO: Record<GuideStatus, TabHeadingEstado | undefined> = {
  ready: "listo",
  working: "parcial",
  pending: undefined,
};

/**
 * El antetítulo dice dónde estás —la sección y la posición de la pestaña—, como
 * en Carga y Validación. Decía «Cálculo de muestra» en todas: repetía el
 * módulo que ya nombra el chip de arriba (P9, cada cosa en un solo sitio).
 *
 * Debajo, el indicador de pasos de la sección (5.5, D17) cuando la pestaña
 * pertenece a uno y la sección tiene más de un paso.
 */
export function UniversityTabHeader({
  tab,
  seccion,
  pestanaN,
  pestanaDe,
  pasos = [],
  onElegirPaso,
}: {
  tab: CalcMuestraSidebarTab;
  seccion?: string;
  pestanaN?: number;
  pestanaDe?: number;
  pasos?: readonly PasoDeSeccion[];
  /** Abre la pestaña del paso: la barra de pasos se lee como pestañas (09-12-2026). */
  onElegirPaso?: (pasoId: string) => void;
}) {
  const titulo = seccion ?? "Cálculo de muestra";
  return (
    <>
      <TabHeading
        eyebrow={titulo}
        pestanaN={pestanaN}
        pestanaDe={pestanaDe}
        titulo={tab.label}
        icono={tab.icon}
        estado={ESTADO[tab.status]}
        detalle={tab.detail}
      />
      {pasos.length > 1 && <PasosDeSeccion titulo={titulo} pasos={pasos} onElegir={onElegirPaso} />}
    </>
  );
}
