import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { diaYMes, fmt } from "../rotulos";
import { construirResumen } from "./resumenModel";

/**
 * Avance › Resumen › Ritmo diario (16 nov 2026). La serie diaria del corte con
 * su acumulado contra la meta. Puro.
 *
 * La serie es `advance.daily`, la misma que lee Resumen (cuentan = efectivas,
 * con las de observación dentro). `reports.daily` del tablero trae la lectura
 * anterior (válidas = sólo "validada", observación aparte) y sólo se usa si el
 * corte no trae la del avance: en el corte guardado de ACNURCG la primera suma
 * 1,028 y la segunda 1,283, la cifra de Resumen.
 *
 * El motor agrupa en una fila "sin_fecha" las encuestas sin fecha de avance.
 * Esa fila no es un día: no entra al gráfico ni a la matriz, y su conteo es el
 * que se avisa como "fuera de esta serie". Nunca se calcula por diferencia.
 */

export type DiaDelRitmoDiario = {
  fecha: string;
  /** "13/06". */
  rotulo: string;
  cuentan: number;
  observacion: number;
  noCuentan: number;
  enCorte: number;
  acumulado: number;
  /** Lo que falta para la meta después de este día, según la serie. */
  faltan: number;
  umpCompletadas: number;
  umpAcumuladas: number;
};

export type ModeloRitmoDiario = {
  dias: DiaDelRitmoDiario[];
  meta: number;
  /** Suma de las que cuentan en los días con fecha. */
  acumulado: number;
  /** `max(0, meta − cuentan del corte)`: la misma cifra que "Faltan para la meta" de Resumen. */
  faltan: number;
  /** Las que cuentan de la fila "sin_fecha" del motor; 0 si no hay esa fila. */
  sinFecha: number;
  /** Con envío por cuotas: las que cuentan sin cuota (no suman a la meta). `null` sin cabecera de cuotas. */
  sinCuota: number | null;
  mejorDia: { rotulo: string; cuentan: number } | null;
  ump: {
    /**
     * `null` cuando la serie no trae UMP completadas y el corte sí declara
     * completas: un cero que sale de un campo ausente no es "ninguna".
     */
    deLaSerie: number | null;
    delCorte: number;
    total: number;
  };
  /** Si alguna fila de la matriz por día trae UMP completadas. */
  conUmpPorDia: boolean;
};

export type EscalaDelEje = { tope: number; marcas: number[] };

function numero(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor === "string" && valor.trim() !== "") {
    const convertido = Number(valor);
    return Number.isFinite(convertido) ? convertido : null;
  }
  return null;
}

const entero = (valor: unknown) => Math.max(0, Math.round(numero(valor) ?? 0));
const ES_FECHA = /^\d{4}-\d{2}-\d{2}/;

/**
 * La meta de la serie: la de Resumen; sin ella, la del corte o lo que cuentan
 * más lo que falta (la que usaba el tablero de avance).
 */
export function metaDelRitmo(reports: MonitoreoTerritorialDashboard | null | undefined): number {
  const deResumen = construirResumen(reports).meta;
  if (deResumen > 0) return deResumen;
  const explicita = numero(reports?.advance?.meta ?? reports?.kpis?.meta);
  if (explicita != null && explicita > 0) return Math.round(explicita);
  const cuentan = entero(reports?.advance?.validas ?? reports?.kpis?.validas);
  return Math.max(cuentan + entero(reports?.advance?.brecha), cuentan, 0);
}

/** La serie del avance (la de Resumen); la del tablero sólo si el corte no trae la del avance. */
export function serieDelCorte(reports: MonitoreoTerritorialDashboard | null | undefined) {
  return reports?.advance?.daily?.length ? reports.advance.daily : reports?.daily ?? [];
}

export function construirRitmoDiario(
  reports: MonitoreoTerritorialDashboard | null | undefined,
  corte: { umpTotal: number; umpCompletasDelCorte: number },
): ModeloRitmoDiario {
  const resumen = construirResumen(reports);
  const meta = metaDelRitmo(reports);
  const serie = serieDelCorte(reports);
  const sinFecha = serie
    .filter((fila) => String(fila.date ?? "").trim() === "sin_fecha")
    .reduce((total, fila) => total + entero(fila.validas), 0);
  let acumulado = 0;
  let umpAcumuladas = 0;
  const dias = serie
    .filter((fila) => ES_FECHA.test(String(fila.date ?? "")))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .map((fila): DiaDelRitmoDiario => {
      const extra = fila as typeof fila & Partial<Record<"no_validas" | "cumulative_valid" | "cumulative_gap" | "new_complete_ump" | "cumulative_complete_ump", unknown>>;
      const cuentan = entero(fila.validas);
      const enCorte = entero(fila.total);
      acumulado = numero(extra.cumulative_valid) == null ? acumulado + cuentan : entero(extra.cumulative_valid);
      const umpCompletadas = entero(extra.new_complete_ump);
      umpAcumuladas = numero(extra.cumulative_complete_ump) == null ? umpAcumuladas + umpCompletadas : entero(extra.cumulative_complete_ump);
      return {
        fecha: String(fila.date),
        rotulo: diaYMes(fila.date) || String(fila.date_label ?? fila.date),
        cuentan,
        observacion: entero(fila.revision),
        // Las que no cuentan son el resto del día: en observación es parte de las que cuentan (motor: `no_validas`
        // es `!efectiva`), así que no se resta otra vez.
        noCuentan: numero(extra.no_validas) == null ? Math.max(0, enCorte - cuentan) : entero(extra.no_validas),
        enCorte,
        acumulado,
        faltan: numero(extra.cumulative_gap) == null ? Math.max(0, meta - acumulado) : entero(extra.cumulative_gap),
        umpCompletadas,
        umpAcumuladas,
      };
    });
  const ultimo = dias.at(-1);
  const mejor = dias.reduce<DiaDelRitmoDiario | null>((actual, dia) => (!actual || dia.cuentan > actual.cuentan ? dia : actual), null);
  const umpDeLaSerie = ultimo?.umpAcumuladas ?? 0;
  return {
    dias,
    meta,
    acumulado: ultimo?.acumulado ?? 0,
    faltan: Math.max(0, resumen.meta - resumen.cuentan),
    sinFecha,
    sinCuota: resumen.cabecera ? resumen.cabecera.sinCuota : null,
    // Sin ningún día con encuestas que cuentan no hay mejor día que mostrar.
    mejorDia: mejor && mejor.cuentan > 0 ? { rotulo: mejor.rotulo, cuentan: mejor.cuentan } : null,
    ump: {
      deLaSerie: umpDeLaSerie === 0 && corte.umpCompletasDelCorte > 0 ? null : umpDeLaSerie,
      delCorte: corte.umpCompletasDelCorte,
      total: corte.umpTotal,
    },
    conUmpPorDia: dias.some((dia) => dia.umpCompletadas > 0),
  };
}

/**
 * Cuatro tramos iguales de 0 al tope, con paso redondo (1, 2, 2.5, 5… por su
 * potencia de diez). Las dos escalas del gráfico (por día y acumulado) usan
 * cuatro tramos para que sus marcas caigan en las mismas líneas.
 */
export function escalaDeCuatroTramos(maximo: number): EscalaDelEje {
  if (!(maximo > 0)) return { tope: 4, marcas: [0, 1, 2, 3, 4] };
  const crudo = maximo / 4;
  const potencia = 10 ** Math.floor(Math.log10(crudo));
  const factores = potencia >= 1 ? [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10] : [1, 2, 2.5, 5, 10];
  let paso = (factores.map((factor) => factor * potencia).find((valor) => valor >= crudo) ?? crudo);
  // Marcas enteras: son conteos de encuestas.
  paso = Math.max(1, Math.ceil(paso));
  return { tope: paso * 4, marcas: [0, 1, 2, 3, 4].map((tramo) => paso * tramo) };
}

/**
 * "UMP completas" de Ritmo diario: la cifra y de dónde sale (W16, 16 nov 2026). Antes, si la serie no traía las
 * UMP, decía "Sin dato. La serie diaria no las trae; el corte declara 145": la cifra estaba y no se mostraba. Ahora
 * se muestra la del corte con su fuente; la de la serie, cuando la trae, sobre las UMP de la hoja de ruta.
 */
export function umpCompletasDelRitmo(ump: ModeloRitmoDiario["ump"]): { cifra: number; detalle: string } {
  if (ump.deLaSerie != null) return { cifra: ump.deLaSerie, detalle: `de ${fmt(ump.total)} en la hoja de ruta` };
  return { cifra: ump.delCorte, detalle: ump.total > 0 ? `de ${fmt(ump.total)}, según el corte` : "Según el corte" };
}
