import type { MonitoreoConfig, MonitoreoLastSheetsPublication, MonitoreoTerritorialDashboard } from "../../../../api/client";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { avanceContraMetas } from "../../core/avanceContraMetas";
import type { MonitoreoCorte } from "../../corte/corteContract";
import { HojaDelCliente, type TablaDelCliente } from "../../salidas/estandar/HojaDelCliente";
import { SalidasDeMonitoreo } from "../../salidas/estandar/SalidasDeMonitoreo";
import { construirResumen } from "./avance/resumenModel";
import { RotuloDePestana } from "./navegacion/RotuloDePestana";
import { fechaYHoraDeLima, pctEntero } from "./rotulos";

export type TerritorialOutputsPanelProps = {
  config?: Partial<MonitoreoConfig>;
  clientSheets?: MonitoreoLastSheetsPublication | null;
  internalSheets?: MonitoreoLastSheetsPublication | null;
  corte: MonitoreoCorte;
  syncedAt?: string;
  /** El corte, para la hoja del cliente (avance por distrito). */
  reports?: MonitoreoTerritorialDashboard | null;
  onPublished?: () => void;
};

/**
 * La tabla de la hoja del cliente: lo que cuenta contra la meta en cada distrito. Una sola fórmula en filas y total
 * (`avanceContraMetas`, D4 del checklist de zonas de 2026-11-15): Avance = cuentan / meta, sin techo, y el total es
 * el mismo avance de la cabecera del modo (1283 de 1200 es 107 %). "Faltan" del total suma lo que falta en cada
 * distrito: lo que sobra en uno no cubre lo que falta en otro, y es la cifra que avisa de un distrito bajo su meta.
 */
export function tablaTerritorialDelCliente(reports: MonitoreoTerritorialDashboard | null | undefined): TablaDelCliente | null {
  const resumen = construirResumen(reports);
  if (!resumen.distritos.length) return null;
  const avance = avanceContraMetas(resumen.distritos.map((fila) => ({ efectivas: fila.cuentan, meta: fila.meta })));
  const conteo = (valor: number | null) => (valor == null ? "—" : formatoConteo(valor));
  return {
    cabecera: ["Distrito", "Meta", "Cuentan para la meta", "Faltan", "Avance"],
    numericas: [false, true, true, true, true],
    filas: resumen.distritos.map((fila, indice) => {
      const calculo = avance.filas[indice];
      return {
        clave: fila.distrito,
        celdas: [fila.distrito, conteo(calculo.meta), <b key="c">{formatoConteo(fila.cuentan)}</b>, conteo(calculo.faltan), pctDeAvance(calculo.avancePct)],
      };
    }),
    total: ["Total", conteo(avance.meta), formatoConteo(avance.efectivas), conteo(avance.faltan), pctDeAvance(avance.avancePct)],
  };
}

/** El avance entero con su espacio, sin techo: "107 %". */
function pctDeAvance(avancePct: number | null): string {
  return avancePct == null ? "—" : pctEntero(avancePct, 100);
}

/**
 * Avance › Salidas del territorial sobre el estándar de Salidas (4 nov 2026): la lista de salidas y la hoja del
 * cliente (avance por distrito). El motor completo, en «PDF y cliente».
 */
export function TerritorialOutputsPanel({
  config,
  clientSheets,
  internalSheets,
  corte,
  syncedAt,
  reports,
  onPublished,
}: TerritorialOutputsPanelProps) {
  return (
    <SalidasDeMonitoreo
      family="territorial"
      routeLabel="Territorial"
      defaultTitle="reporte-territorial"
      config={config}
      clientSheets={clientSheets}
      internalSheets={internalSheets}
      corte={corte}
      syncedAt={syncedAt}
      onPublished={onPublished}
      rotulo={<RotuloDePestana />}
      vistaPrevia={(
        <HojaDelCliente
          encabezado="Monitoreo territorial"
          corte={fechaYHoraDeLima(syncedAt)}
          titulo="Avance por distrito"
          tabla={tablaTerritorialDelCliente(reports)}
          vacio="El corte no trae el avance por distrito."
        />
      )}
    />
  );
}
