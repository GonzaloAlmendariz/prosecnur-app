/**
 * Modelo común de la cola de insistencia (Telefónico › Control › Insistencia;
 * Acreditación la montará en su barrido). Puro: filtros, orden, escala de
 * intentos y lista de responsables.
 *
 * Realismo operativo (procedimientos respondidos): la hoja guarda una fila por
 * caso que se sobrescribe —status, intentos acumulados, fecha del último
 * intento y una observación—. No hay historia de llamadas, próximo intento,
 * número marcado ni regla de agotado: decide el supervisor. Nada aquí los
 * deduce.
 */

import { formatoConteo } from "../../../lib/formatoNumero";
import * as formatoFecha from "../../../lib/formatoFecha";
import { notaEnLinea, type NotaDeBaja } from "./bajasDelCorreo";

export type CasoDeCola = {
  codigo: string;
  responsable: string;
  sinAsignar: boolean;
  status: string;
  intentos: number | null;
  /** Fecha del último intento, ISO (`2026-07-02`) o `null`. */
  fecha: string | null;
  observacion: string;
  variableCuota: string;
  cuota: string;
  efectivaKobo: boolean;
  diasSinRegistro: number | null;
  criterio: string;
  /** Columnas propias de algunos estudios (Medios de Vida 2026). */
  ordenTelefono: number | null;
  numTelefonos: number | null;
  telefonosIntentados: string | null;
  origen: string | null;
  /** Columnas de rellamada de la hoja, si las trae: fecha ISO y hora como se escribió. */
  fechaRellamada?: string | null;
  horaRellamada?: string | null;
};

export type ResponsableDeCola = {
  nombre: string;
  sinAsignar: boolean;
  enCola: number;
  yaEfectivas: number;
  promedio: number | null;
  sinDato: number;
  porLlamar: number;
  /** Intentos por caso frente a la mediana del equipo. */
  intensidad: IntensidadDeIntentos | null;
};

export type IntensidadDeIntentos = "sobre" | "en" | "bajo";

export type OrdenDeCola = "prioridad" | "menos-intentos" | "resultado";

/**
 * La cola existe para decidir a quién volver a llamar. Lo urgente es el caso
 * que lleva más tiempo sin intento y que menos se insistió; insistir muchas
 * veces es lo esperado, no una alerta (Gonzalo, 2026-11-16). Por eso ningún
 * orden pone primero los casos más intentados.
 */
export const ORDENES_DE_COLA: ReadonlyArray<{ id: OrdenDeCola; etiqueta: string }> = [
  { id: "prioridad", etiqueta: "Prioridad de rellamada" },
  { id: "menos-intentos", etiqueta: "Menos intentos primero" },
  { id: "resultado", etiqueta: "Por último resultado" },
];

export type FiltroDeIntentos = "todos" | "1" | "2" | "3" | "4" | "5+" | "sin-dato";

export const FILTROS_DE_INTENTOS: ReadonlyArray<{ id: FiltroDeIntentos; etiqueta: string }> = [
  { id: "todos", etiqueta: "Todos" },
  { id: "1", etiqueta: "1" },
  { id: "2", etiqueta: "2" },
  { id: "3", etiqueta: "3" },
  { id: "4", etiqueta: "4" },
  { id: "5+", etiqueta: "5 o más" },
  { id: "sin-dato", etiqueta: "Sin dato" },
];

export type FiltrosDeCola = {
  busqueda: string;
  responsable: string | null;
  resultado: string | null;
  intentos: FiltroDeIntentos;
  cuota: string | null;
  ocultarEfectivas: boolean;
  orden: OrdenDeCola;
};

export const FILTROS_INICIALES: FiltrosDeCola = {
  busqueda: "",
  responsable: null,
  resultado: null,
  intentos: "todos",
  cuota: null,
  ocultarEfectivas: false,
  orden: "prioridad",
};

function normal(valor: string) {
  return valor.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function pasaIntentos(caso: CasoDeCola, filtro: FiltroDeIntentos) {
  if (filtro === "todos") return true;
  if (filtro === "sin-dato") return caso.intentos == null;
  if (caso.intentos == null) return false;
  if (filtro === "5+") return caso.intentos >= 5;
  return caso.intentos === Number(filtro);
}

export function filtrarCola(casos: readonly CasoDeCola[], filtros: FiltrosDeCola): CasoDeCola[] {
  const busqueda = normal(filtros.busqueda);
  const filtrados = casos.filter((caso) => (
    (!busqueda || normal(caso.codigo).includes(busqueda))
    && (filtros.responsable == null || caso.responsable === filtros.responsable)
    && (filtros.resultado == null || caso.status === filtros.resultado)
    && (filtros.cuota == null || caso.cuota === filtros.cuota)
    && (!filtros.ocultarEfectivas || !caso.efectivaKobo)
    && pasaIntentos(caso, filtros.intentos)
  ));
  return ordenarCola(filtrados, filtros.orden);
}

export function ordenarCola(casos: readonly CasoDeCola[], orden: OrdenDeCola): CasoDeCola[] {
  // Sin dato de intentos se lee como cero: no consta que se haya insistido.
  const intentos = (caso: CasoDeCola) => caso.intentos ?? 0;
  const porCodigo = (a: CasoDeCola, b: CasoDeCola) => a.codigo.localeCompare(b.codigo, "es", { numeric: true });
  // Sin fecha va al final: no se sabe cuándo fue, no que sea lo más viejo.
  const porFecha = (a: CasoDeCola, b: CasoDeCola) => {
    if (a.fecha === b.fecha) return 0;
    if (!a.fecha) return 1;
    if (!b.fecha) return -1;
    return a.fecha.localeCompare(b.fecha);
  };
  return [...casos].sort((a, b) => {
    if (orden === "resultado") {
      return a.status.localeCompare(b.status, "es") || porFecha(a, b) || intentos(a) - intentos(b) || porCodigo(a, b);
    }
    if (orden === "menos-intentos") {
      return intentos(a) - intentos(b) || porFecha(a, b) || porCodigo(a, b);
    }
    // "prioridad": el último intento más antiguo primero y, el mismo día, el menos intentado.
    return porFecha(a, b) || intentos(a) - intentos(b) || porCodigo(a, b);
  });
}

function plural(n: number, uno: string, varios: string) {
  return `${formatoConteo(n)} ${n === 1 ? uno : varios}`;
}

function enumerar(partes: string[]) {
  if (partes.length <= 1) return partes.join("");
  return `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}`;
}

/**
 * La escala de intentos de una cola, en una frase: «36 casos: 6 con 3
 * intentos, 17 con 2, 12 con 1 y 1 sin dato». Con colas de muchos intentos
 * (hasta 18 en Medios de Vida) se agrupa en 10 o más, 5 a 9 y 1 a 4.
 */
export function escalaDeIntentos(casos: readonly CasoDeCola[]): string {
  const total = plural(casos.length, "caso", "casos");
  if (!casos.length) return total;
  const conDato = casos.filter((caso) => caso.intentos != null).map((caso) => caso.intentos as number);
  const sinDato = casos.length - conDato.length;
  const maximo = conDato.length ? Math.max(...conDato) : 0;
  const partes: string[] = [];
  if (maximo >= 5) {
    const tramos: Array<[string, (n: number) => boolean]> = [
      ["10 intentos o más", (n) => n >= 10],
      ["5 a 9", (n) => n >= 5 && n <= 9],
      ["1 a 4", (n) => n >= 1 && n <= 4],
      ["0 intentos", (n) => n === 0],
    ];
    for (const [rotulo, cumple] of tramos) {
      const n = conDato.filter(cumple).length;
      if (n) partes.push(`${formatoConteo(n)} con ${rotulo}`);
    }
  } else {
    const valores = [...new Set(conDato)].sort((a, b) => b - a);
    valores.forEach((valor, i) => {
      const n = conDato.filter((x) => x === valor).length;
      partes.push(`${formatoConteo(n)} con ${formatoConteo(valor)}${i === 0 ? ` ${valor === 1 ? "intento" : "intentos"}` : ""}`);
    });
  }
  if (sinDato) partes.push(`${formatoConteo(sinDato)} sin dato`);
  return `${total}: ${enumerar(partes)}`;
}

function mediana(valores: number[]) {
  const orden = [...valores].sort((a, b) => a - b);
  if (!orden.length) return null;
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio] : (orden[medio - 1] + orden[medio]) / 2;
}

/**
 * Intensidad frente a la mediana del equipo, con los mismos umbrales que la
 * vista anterior (25 % por encima o por debajo): la insistencia se califica
 * contra el propio equipo, no contra un umbral absoluto.
 */
export function conIntensidad(responsables: ReadonlyArray<Omit<ResponsableDeCola, "intensidad">>): ResponsableDeCola[] {
  const referencia = medianaDe(responsables.filter((item) => !item.sinAsignar).map((item) => item.promedio));
  return responsables.map((item) => ({ ...item, intensidad: item.sinAsignar ? null : intensidadDeIntentos(item.promedio, referencia) }));
}

/** Mediana de los valores con dato; `null` si ninguno lo tiene. */
export function medianaDe(valores: ReadonlyArray<number | null>): number | null {
  return mediana(valores.filter((valor): valor is number => valor != null));
}

/**
 * Intentos por caso de una persona frente a la mediana del equipo: 25 % por
 * debajo es "bajo" (la alerta: cierra casos sin insistir), 25 % por encima es
 * "sobre" (lo esperado, no una alerta).
 */
export function intensidadDeIntentos(promedio: number | null, referencia: number | null): IntensidadDeIntentos | null {
  if (promedio == null || referencia == null || referencia <= 0) return null;
  const razon = promedio / referencia;
  return razon >= 1.25 ? "sobre" : razon <= 0.75 ? "bajo" : "en";
}

/**
 * Por qué un responsable sube en la lista. "No barre": sus casos sin llamar
 * son el doble o más de la mediana del equipo (y al menos 10 más). "Insiste
 * poco": sus intentos por caso quedan 25 % o más por debajo de la mediana.
 */
export type CausaDeAlerta = "no-barre" | "insiste-poco";

export const ROTULO_DE_CAUSA: Record<CausaDeAlerta, string> = {
  "no-barre": "No barre",
  "insiste-poco": "Insiste poco",
};

export type ResponsableConCausa = ResponsableDeCola & { causa: CausaDeAlerta | null };

/** La mediana de casos sin llamar del equipo, sin "Sin asignar". */
export function medianaPorLlamar(responsables: readonly ResponsableDeCola[]): number {
  return mediana(responsables.filter((item) => !item.sinAsignar).map((item) => item.porLlamar)) ?? 0;
}

export function causaDeAlerta(item: ResponsableDeCola, medianaSinLlamar: number): CausaDeAlerta | null {
  if (item.sinAsignar) return null;
  if (item.porLlamar > 0 && item.porLlamar >= Math.max(2 * medianaSinLlamar, medianaSinLlamar + 10)) return "no-barre";
  return item.intensidad === "bajo" ? "insiste-poco" : null;
}

/**
 * Orden de la lista de responsables, por lo que el supervisor tiene que hacer
 * primero: quien no barre su lista, después quien insiste poco y, dentro de
 * cada grupo, quien tiene más casos en cola. Cada uno lleva su causa, que la
 * fila muestra: el orden no se explica solo. "Sin asignar" no entra: va aparte.
 */
export function responsablesPorAlerta(responsables: readonly ResponsableDeCola[]): ResponsableConCausa[] {
  const referencia = medianaPorLlamar(responsables);
  const rango = (causa: CausaDeAlerta | null) => (causa === "no-barre" ? 0 : causa === "insiste-poco" ? 1 : 2);
  return responsables
    .map((item) => ({ ...item, causa: causaDeAlerta(item, referencia) }))
    .sort((a, b) => rango(a.causa) - rango(b.causa) || b.enCola - a.enCola || a.nombre.localeCompare(b.nombre, "es"));
}

export function medianaDeIntentos(responsables: readonly ResponsableDeCola[]): number | null {
  return mediana(responsables
    .filter((item) => !item.sinAsignar && item.promedio != null)
    .map((item) => item.promedio as number));
}

/** «hace 25 días»; el mismo día del corte o después, dicho sin restar mal. */
export function diasDesde(dias: number | null): string {
  if (dias == null) return "";
  if (dias < 0) return "después del corte";
  if (dias === 0) return "el día del corte";
  return dias === 1 ? "hace 1 día" : `hace ${formatoConteo(dias)} días`;
}

/** «2026-07-02» a «02/07». */
export function fechaDeCola(fecha: string | null): string {
  return fecha ? formatoFecha.fechaCorta(fecha.slice(0, 10)) || fecha : "";
}

/** Distribución de los casos de la cola por cuántos teléfonos tiene el caso. */
export function telefonosPorCaso(casos: readonly CasoDeCola[]): Array<{ telefonos: number; casos: number }> {
  const cuenta = new Map<number, number>();
  for (const caso of casos) {
    if (caso.numTelefonos == null || caso.numTelefonos <= 0) continue;
    cuenta.set(caso.numTelefonos, (cuenta.get(caso.numTelefonos) ?? 0) + 1);
  }
  return [...cuenta.entries()].sort((a, b) => a[0] - b[0]).map(([telefonos, n]) => ({ telefonos, casos: n }));
}

/**
 * Días sin registro contados contra el CORTE (la fecha de la última
 * sincronización), no contra el día en que el motor armó el reporte: con un
 * proyecto abierto semanas después, la resta del motor da 113 días donde la
 * hoja lleva 25 sin tocarse. Sin fecha de corte, se deja lo que trae el bloque.
 */
export function conDiasAlCorte(casos: readonly CasoDeCola[], corteIso: string | null | undefined): CasoDeCola[] {
  const corte = corteIso ? new Date(corteIso) : null;
  if (!corte || Number.isNaN(corte.getTime())) return [...casos];
  const diaDelCorte = Date.UTC(corte.getFullYear(), corte.getMonth(), corte.getDate());
  return casos.map((caso) => {
    const partes = caso.fecha?.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!partes) return { ...caso, diasSinRegistro: null };
    const dia = Date.UTC(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
    return { ...caso, diasSinRegistro: Math.round((diaDelCorte - dia) / 86_400_000) };
  });
}

/**
 * Rótulo corto de una categoría de cuota para la columna de la cola: la sigla
 * entre paréntesis si el valor la trae («San Juan de Lurigancho (SJL)» da
 * «SJL»); si no, `null` y la celda usa el nombre en una línea. El nombre
 * completo va siempre en el `title` y en la ficha.
 */
export function siglaDeCuota(valor: string): string | null {
  const partes = valor.match(/\(([^()]{1,12})\)\s*$/);
  return partes ? partes[1].trim() || null : null;
}

/** La línea del reparto bajo «Responsables»: quién tiene casos en cola y cuántos reparte la hoja. */
export function fraseDelReparto(reparto: { porLlamarAsignados: number; repartidos: number | null; equipo: number }) {
  const n = (valor: number) => formatoConteo(valor);
  const repartidos = reparto.repartidos != null
    ? `La hoja reparte ${n(reparto.repartidos)} ${reparto.repartidos === 1 ? "caso" : "casos"}`
    : "";
  if (!reparto.equipo) return `Ningún responsable tiene casos en cola.${repartidos ? ` ${repartidos}.` : ""}`;
  const quien = `${n(reparto.equipo)} ${reparto.equipo === 1 ? "responsable" : "responsables"} con casos en cola`;
  const porLlamar = `${n(reparto.porLlamarAsignados)} por llamar, ya ${reparto.porLlamarAsignados === 1 ? "asignado" : "asignados"}`;
  return `${quien}; ${porLlamar}.${repartidos ? ` ${repartidos}.` : ""}`;
}

/**
 * Mensaje para el chat del equipo con la cola a la vista: un caso por línea,
 * con sus intentos, el último resultado y su fecha, en el orden de la tabla.
 * Con la cola filtrada por un responsable es su lista de rellamadas; la app no
 * reparte casos (se asignan en la hoja), así que esto es lo que se le manda.
 */
export function mensajeDeLaCola(titulo: string, casos: readonly CasoDeCola[], corte = "", conBaja: NotaDeBaja = () => "", notaDe: (codigo: string) => string = () => ""): string {
  const alCorte = corte ? ` al ${corte}` : "";
  const cuantos = `${formatoConteo(casos.length)} ${casos.length === 1 ? "caso" : "casos"}`;
  const lineas = casos.map((caso) => {
    const intentos = caso.intentos == null ? "" : `${formatoConteo(caso.intentos)} ${caso.intentos === 1 ? "intento" : "intentos"}`;
    const detalle = [intentos, caso.status, fechaDeCola(caso.fecha), notaDe(caso.codigo), notaEnLinea(conBaja(caso.codigo))].filter(Boolean).join(", ");
    const quien = caso.sinAsignar ? " (sin asignar)" : "";
    return `- ${caso.codigo}${quien}${detalle ? `: ${detalle}` : ""}`;
  });
  return [`${titulo}${alCorte} (${cuantos})`, ...lineas].join("\n");
}

