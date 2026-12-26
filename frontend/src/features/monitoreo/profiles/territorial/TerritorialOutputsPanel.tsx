import type { MonitoreoConfig, MonitoreoLastSheetsPublication, MonitoreoTerritorialDashboard } from "../../../../api/client";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { decimalDelAvance } from "../../../../lib/porcentajeDelAvance";
import { avanceContraMetas } from "../../core/avanceContraMetas";
import { NotaDelModo } from "../../core/NotaDelModo";
import type { MonitoreoCorte } from "../../corte/corteContract";
import { bajadaDeSalida, pestanasPublicadas, type VistaDeSalida } from "../../salidas/estandar/filasDeSalidas";
import { HojaDelCliente, type TablaDelCliente } from "../../salidas/estandar/HojaDelCliente";
import { SalidasDeMonitoreo } from "../../salidas/estandar/SalidasDeMonitoreo";
import { construirResumen } from "./avance/resumenModel";
import { partesDelAplicador } from "./control/bandejaModel";
import { construirEquipo } from "./control/equipoModel";
import { RotuloDePestana } from "./navegacion/RotuloDePestana";
import { corteDeLaHoja } from "../../core/barraComun";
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
  // Con cuotas, "Faltan" es lo que falta en las celdas (también si la cuota se mide en una sede de varios distritos):
  // el total es el de la barra y el de Resumen.
  const total = resumen.cabecera
    ? { meta: resumen.cabecera.meta, efectivas: resumen.cabecera.cuentanParaLaMeta, faltan: resumen.cabecera.faltan, avancePct: resumen.cabecera.meta > 0 ? (100 * resumen.cabecera.cuentanParaLaMeta) / resumen.cabecera.meta : null }
    : avance;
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
    total: ["Total", conteo(total.meta), formatoConteo(total.efectivas), conteo(total.faltan), pctDeAvance(total.avancePct)],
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
    cabecera: ["Código", "Encuestador", "Recibidas", "Efectivas", "UMP asignadas", "UMP con entrevistas"],
    numericas: [false, false, true, true, true, true],
    filas: filas.map((fila) => {
      const { codigo, nombre } = partesDelAplicador(fila.aplicador);
      return {
        clave: fila.clave,
        celdas: [fila.codigo || codigo || "—", nombre || fila.aplicador, formatoConteo(fila.recibidas), fila.cuentan == null ? "—" : formatoConteo(fila.cuentan), formatoConteo(fila.umps), fila.umpsConEntrevistas == null ? "—" : formatoConteo(fila.umpsConEntrevistas)],
      };
    }),
  };
}

/** Las piezas del paquete para Procesamiento, como las arma el motor. */
export const ARCHIVOS_DEL_PAQUETE = ["Data filtrada", "XLSForm", "Auditoría", "Manifest"] as const;

export { bajadaDeSalida, pestanasPublicadas };

/** El avance entero con su espacio, sin techo: "107 %". */
function pctDeAvance(avancePct: number | null): string {
  return avancePct == null ? "—" : decimalDelAvance(Math.round(avancePct * 10) / 10);
}

/**
 * Avance › Salidas del territorial sobre el estándar de Salidas (4 nov 2026): la lista de salidas y, a la derecha,
 * el panel de la salida elegida (la fila entera la elige, `foco=<salida>`) con su acción y su vista previa.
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
  const fechaDelCorte = corteDeLaHoja(syncedAt);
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
