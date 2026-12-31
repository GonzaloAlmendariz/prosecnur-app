import { formatoConteo } from "../../../../lib/formatoNumero";
import { porcentajeDelAvance } from "../../../../lib/porcentajeDelAvance";
import type { BarraDelModo } from "../../shell/BarraDelModo";
import { corteCorto, estadoDelModo, type CorteDelEstado } from "../../core/barraComun";
import type { MetricaDeSeccion } from "../../shell/metricaDeSeccion";
import type { MonitoreoAulasDashboard } from "../../../../api/monitoreo";
import { avanceCuota } from "./avanceCuota";
import * as formatoFecha from "../../../../lib/formatoFecha";

/**
 * L38 · Cursos-horario entra a la barra común con un solo «Actualizar ▾», como
 * Telefónico, Acreditación y Territorial. El cuerpo abre el panel de P1 (qué
 * hará, en qué paso va, recibo): trae lo nuevo de la plataforma y recalcula. El
 * menú lleva lo que antes eran botones sueltos: recalcular sin pedir nada
 * («Recalcular sin traer») y el viejo «Avance», que nunca trajo datos: abre la
 * sección y la vuelve a leer con lo que el proyecto ya tiene.
 */
export function construirBarraDeAulas({
  registros,
  dashboard = null,
  syncedAt,
  generationStatus,
  pendienteDeRecalcular,
  hayEstado,
  cargando,
  actualizando,
  error,
  ocupado,
  importado,
  tituloActualizar,
  onActualizar,
  onRecalcular,
  onReleerAvance,
  onTraerTodo,
  lectura = null,
}: {
  /** `null` mientras no llega el estado: la barra dice «—», no «0». */
  registros: number | null;
  /** El tablero del corte: de él salen el eje de cuota y lo que falta, como en los otros modos (A5). */
  dashboard?: MonitoreoAulasDashboard | null;
  syncedAt: string;
  generationStatus: string;
  pendienteDeRecalcular: boolean;
  hayEstado: boolean;
  cargando: boolean;
  actualizando: boolean;
  error: string;
  ocupado: boolean;
  importado: boolean;
  tituloActualizar: string;
  onActualizar: () => void;
  onRecalcular: () => void;
  onReleerAvance: () => void;
  /** Vuelve a leer todas las respuestas desde cero; sin fuentes activas no se ofrece. */
  onTraerTodo?: () => void;
  /** El estado leído del motor, para la píldora y su detalle. */
  lectura?: CorteDelEstado | null;
}): BarraDelModo {
  return {
    indicadores: indicadoresDeAulas(dashboard, registros),
    corte: corteCorto(syncedAt),
    corteCompleto: formatoFecha.fechaCompleta(formatoFecha.enLima(syncedAt)),
    estado: estadoDelModo({ actualizando, cargando, hayEstado, generationStatus, pendienteDeRecalcular, error, corte: lectura }),
    lectura,
    actualizar: {
      etiqueta: "Actualizar",
      titulo: tituloActualizar,
      disabled: ocupado || !importado,
      onElegir: onActualizar,
    },
    otrasActualizaciones: [
      ...(onTraerTodo ? [{
        clave: "todo",
        etiqueta: "Traer todo de nuevo",
        detalle: "Vuelve a leer todas las respuestas de la plataforma",
        titulo: "Lee desde cero e incluye las correcciones hechas en bloque en la plataforma",
        disabled: ocupado || !importado,
        onElegir: onTraerTodo,
      }] : []),
      {
        clave: "recalcular",
        etiqueta: "Recalcular sin traer",
        detalle: "Rehace el corte, la agenda y el avance con lo que ya está",
        disabled: ocupado || !importado,
        onElegir: onRecalcular,
      },
      {
        clave: "releer-avance",
        etiqueta: "Releer el avance",
        detalle: "Abre Avance y lo vuelve a leer, sin pedir nada a la plataforma",
        disabled: ocupado,
        onElegir: onReleerAvance,
      },
    ],
  };
}

/**
 * Los indicadores de la barra, los mismos que en Telefónico y Territorial (A5 del mapa de Monitoreo): el eje de
 * cuota y lo que falta contra la muestra. Sin tablero todavía, la barra dice los registros leídos.
 */
export function indicadoresDeAulas(dashboard: MonitoreoAulasDashboard | null, registros: number | null): BarraDelModo["indicadores"] {
  if (!dashboard) return [{ etiqueta: "Registros", valor: formatoConteo(registros) }];
  const eje = dashboard.avance_cuota?.eje as { etiqueta?: unknown } | null | undefined;
  const etiqueta = typeof eje?.etiqueta === "string" && eje.etiqueta.trim() ? eje.etiqueta.trim() : "Facultad";
  const total = dashboard.avance_cuota?.total as { respuestas_validas?: unknown; cuota?: unknown; cubierto?: unknown } | undefined;
  const cuentan = numero(total?.respuestas_validas);
  const muestra = numero(total?.cuota);
  if (cuentan == null || muestra == null || !(muestra > 0)) {
    return [{ etiqueta: "Eje de cuota", valor: etiqueta }, { etiqueta: "Faltan", valor: "Sin muestra" }];
  }
  // Lo que falta se suma celda por celda, sin compensar el excedente de una facultad con el faltante de otra,
  // como en Telefónico (`avanceContraMetas`) y en las chapas de Por facultad.
  const faltan = avanceCuota(dashboard.avance_cuota)
    .filas.filter((f) => f.cuota != null && f.estado !== "fuera_del_diseno" && f.estado !== "sin_cuota")
    .reduce((suma, f) => suma + Math.max(0, f.brecha ?? 0), 0);
  return [
    { etiqueta: "Eje de cuota", valor: etiqueta },
    {
      etiqueta: "Faltan",
      valor: `${formatoConteo(faltan)} de ${formatoConteo(muestra)}`,
      tono: faltan > 0 ? "falta" : "cumple",
      detalle: detalleDeLaMuestra(cuentan, numero(total?.cubierto), muestra),
    },
  ];
}

/**
 * La frase bajo "Faltan": con lo cubierto de la cuota dice cuántas efectivas
 * caben dentro de ella, que es lo que el faltante y el porcentaje cuentan; sin
 * ese dato (un corte anterior) queda el conteo de efectivas de siempre.
 */
function detalleDeLaMuestra(cuentan: number, cubierto: number | null, muestra: number): string {
  return cubierto == null
    ? `${formatoConteo(cuentan)} efectivas que cuentan de una muestra de ${formatoConteo(muestra)}`
    : `${formatoConteo(cubierto)} efectivas dentro de la cuota, de una muestra de ${formatoConteo(muestra)}`;
}

type InsigniasDeAulas = Partial<Record<"control" | "avance", MetricaDeSeccion>>;

function numero(v: unknown): number | null {
  const x = typeof v === "number" ? v : Number(v);
  return v == null || v === "" || !Number.isFinite(x) ? null : x;
}

/**
 * Insignias de las píldoras (G1 y P9 de `docs/qa/revamp-monitoreo/aulas.md`),
 * con la misma regla que Telefónico y Territorial: Control cuenta los
 * titulares por resolver (`refuerzos.diseno.sin_resolver`, la cifra de
 * Control › Brechas) y Avance publica las efectivas que cuentan contra la
 * muestra con su base, la misma cifra que el anillo de Avance › Resumen.
 * Un dato que el tablero no trae no pone insignia: nunca un 0 inventado.
 */
export function insigniasDeAulas(dashboard: MonitoreoAulasDashboard | null): InsigniasDeAulas {
  const insignias: InsigniasDeAulas = {};
  if (!dashboard) return insignias;
  const diseno = (dashboard.refuerzos as { diseno?: { sin_resolver?: unknown } } | null | undefined)?.diseno;
  const porResolver = numero(diseno?.sin_resolver);
  if (porResolver != null && porResolver > 0) {
    insignias.control = {
      valor: formatoConteo(porResolver),
      lectura: porResolver === 1 ? "1 titular por resolver" : `${formatoConteo(porResolver)} titulares por resolver`,
    };
  }
  const total = dashboard.avance_cuota?.total as { respuestas_validas?: unknown; cuota?: unknown; cubierto?: unknown } | undefined;
  const cuentan = numero(total?.respuestas_validas);
  const muestra = numero(total?.cuota);
  if (cuentan != null && muestra != null && muestra > 0) {
    // El numerador es lo cubierto de la cuota cuando el motor lo publica: el
    // porcentaje y el faltante de la barra cuentan lo mismo.
    const cubierto = numero(total?.cubierto);
    const numerador = cubierto ?? cuentan;
    insignias.avance = {
      valor: porcentajeDelAvance(numerador, muestra) ?? "",
      base: `${formatoConteo(numerador)}/${formatoConteo(muestra)}`,
      lectura: detalleDeLaMuestra(cuentan, cubierto, muestra),
    };
  }
  return insignias;
}
