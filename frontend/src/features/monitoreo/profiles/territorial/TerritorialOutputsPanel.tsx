import type { MonitoreoConfig, MonitoreoLastSheetsPublication, MonitoreoTerritorialDashboard } from "../../../../api/client";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { avanceContraMetas } from "../../core/avanceContraMetas";
import { NotaDelModo } from "../../core/NotaDelModo";
import type { MonitoreoCorte } from "../../corte/corteContract";
import type { VistaDeSalida } from "../../salidas/estandar/filasDeSalidas";
import { HojaDelCliente, type TablaDelCliente } from "../../salidas/estandar/HojaDelCliente";
import { SalidasDeMonitoreo } from "../../salidas/estandar/SalidasDeMonitoreo";
import { construirResumen } from "./avance/resumenModel";
import { partesDelAplicador } from "./control/bandejaModel";
import { construirEquipo } from "./control/equipoModel";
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

/**
 * La hoja del equipo: lo que recibe y lo que cuenta cada encuestador en el corte, de la misma fuente que Control ›
 * Equipo (`production_annulments$responsibles`), que el corte de Avance trae. Sin fila de total: la suma de UMP por
 * encuestador cuenta dos veces una UMP compartida.
 */
export function tablaTerritorialDeProduccion(reports: MonitoreoTerritorialDashboard | null | undefined): TablaDelCliente | null {
  const { filas } = construirEquipo(reports, reports);
  if (!filas.length) return null;
  return {
    cabecera: ["Código", "Encuestador", "Recibidas", "Cuentan", "UMP"],
    numericas: [false, false, true, true, true],
    filas: filas.map((fila) => {
      const { codigo, nombre } = partesDelAplicador(fila.aplicador);
      return {
        clave: fila.clave,
        celdas: [fila.codigo || codigo || "—", nombre || fila.aplicador, formatoConteo(fila.recibidas), fila.cuentan == null ? "—" : formatoConteo(fila.cuentan), formatoConteo(fila.umps)],
      };
    }),
  };
}

/** Las piezas del paquete para Procesamiento, como las nombra su tarjeta en "PDF y cliente". */
export const ARCHIVOS_DEL_PAQUETE = ["Data filtrada", "XLSForm", "Auditoría", "Manifest"] as const;

/** Las pestañas que escribió la última publicación del Sheets, sin repetir. */
export function pestanasPublicadas(publicacion: MonitoreoLastSheetsPublication | null | undefined): string[] {
  if (!publicacion?.spreadsheet_id) return [];
  return [...new Set([...(publicacion.tabs ?? []), ...(publicacion.controlled_tabs ?? [])].map((t) => String(t).trim()).filter(Boolean))];
}

/** A quién llega cada salida, para la bajada de "Así se verá". */
export function bajadaDeSalida(clave: string): string {
  if (clave === "pdf-cliente" || clave === "sheets-cliente") return "lo que recibe el cliente";
  if (clave === "base-final") return "lo que recibe Procesamiento";
  return "lo que recibe el equipo";
}

/** El avance entero con su espacio, sin techo: "107 %". */
function pctDeAvance(avancePct: number | null): string {
  return avancePct == null ? "—" : pctEntero(avancePct, 100);
}

/**
 * Avance › Salidas del territorial sobre el estándar de Salidas (4 nov 2026): la lista de salidas y, a la derecha,
 * la vista de la salida elegida (la fila entera la elige, `foco=<salida>`). El motor completo, en "PDF y cliente".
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
  const fechaDelCorte = fechaYHoraDeLima(syncedAt);
  const hojaDelCliente = (
    <HojaDelCliente
      encabezado="Monitoreo territorial"
      corte={fechaDelCorte}
      titulo="Avance por distrito"
      tabla={tablaTerritorialDelCliente(reports)}
      vacio="El corte no trae el avance por distrito."
    />
  );
  // La vista de cada salida (estándar de Salidas, M15): la del cliente lleva su hoja; la del equipo, la producción
  // por encuestador; los Sheets, además, las pestañas que escribió su última publicación.
  const vistaPorFila = (clave: string): VistaDeSalida => {
    const bajada = bajadaDeSalida(clave);
    if (clave === "pdf-cliente") return { bajada, contenido: hojaDelCliente };
    if (clave === "sheets-cliente" || clave === "sheets-interno") {
      const cliente = clave === "sheets-cliente";
      const pestanas = pestanasPublicadas(cliente ? clientSheets : internalSheets);
      return {
        bajada,
        contenido: (
          <HojaDelCliente
            encabezado={cliente ? "Sheets del cliente" : "Sheets interno"}
            corte={fechaDelCorte}
            titulo={cliente ? "Avance por distrito" : "Producción por encuestador"}
            tabla={cliente ? tablaTerritorialDelCliente(reports) : tablaTerritorialDeProduccion(reports)}
            vacio={cliente ? "El corte no trae el avance por distrito." : "El corte no trae la producción por encuestador."}
          >
            <h4>Pestañas publicadas</h4>
            {pestanas.length
              ? <ul className="mon-sal-hoja-pestanas">{pestanas.map((pestana) => <li key={pestana}>{pestana}</li>)}</ul>
              : <NotaDelModo tono="neutro">Todavía no se publica.</NotaDelModo>}
          </HojaDelCliente>
        ),
      };
    }
    if (clave === "pdf-produccion") {
      return {
        bajada,
        contenido: (
          <HojaDelCliente
            encabezado="Monitoreo territorial"
            corte={fechaDelCorte}
            titulo="Producción por encuestador"
            tabla={tablaTerritorialDeProduccion(reports)}
            vacio="El corte no trae la producción por encuestador."
          />
        ),
      };
    }
    return {
      bajada,
      contenido: (
        <HojaDelCliente
          encabezado="Monitoreo territorial"
          corte={fechaDelCorte}
          titulo="Paquete para Procesamiento"
          tabla={{
            cabecera: ["Archivo"],
            numericas: [false],
            filas: ARCHIVOS_DEL_PAQUETE.map((archivo) => ({ clave: archivo, celdas: [archivo] })),
          }}
          vacio=""
        />
      ),
    };
  };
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
      vistaPrevia={hojaDelCliente}
      vistaPorFila={vistaPorFila}
    />
  );
}
