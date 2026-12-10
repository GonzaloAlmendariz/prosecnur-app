import { formatoConteo } from "../../../../lib/formatoNumero";
import { porcentajeDelAvance } from "../../../../lib/porcentajeDelAvance";
import type { BarraDelModo } from "../../shell/BarraDelModo";
import { corteCorto, estadoDelModo } from "../../core/barraComun";
import type { MetricaDeSeccion } from "../../shell/metricaDeSeccion";
import type { MonitoreoAulasDashboard } from "../../../../api/monitoreo";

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
}: {
  /** `null` mientras no llega el estado: la barra dice «—», no «0». */
  registros: number | null;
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
}): BarraDelModo {
  return {
    indicadores: [{ etiqueta: "Registros", valor: formatoConteo(registros) }],
    corte: corteCorto(syncedAt),
    estado: estadoDelModo({ actualizando, cargando, hayEstado, generationStatus, pendienteDeRecalcular, error }),
    actualizar: {
      etiqueta: "Actualizar",
      titulo: tituloActualizar,
      disabled: ocupado || !importado,
      onElegir: onActualizar,
    },
    otrasActualizaciones: [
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
  const total = dashboard.avance_cuota?.total as { respuestas_validas?: unknown; cuota?: unknown } | undefined;
  const cuentan = numero(total?.respuestas_validas);
  const muestra = numero(total?.cuota);
  if (cuentan != null && muestra != null && muestra > 0) {
    insignias.avance = {
      valor: porcentajeDelAvance(cuentan, muestra) ?? "",
      base: `${formatoConteo(cuentan)}/${formatoConteo(muestra)}`,
      lectura: `${formatoConteo(cuentan)} efectivas que cuentan de una muestra de ${formatoConteo(muestra)}`,
    };
  }
  return insignias;
}
