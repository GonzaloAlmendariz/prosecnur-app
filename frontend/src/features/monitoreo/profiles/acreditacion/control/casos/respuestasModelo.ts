/**
 * Control › Respuestas (ficha Ctl9): qué llegó de cada plataforma, una fila
 * por respuesta (`internal_queries.cases` sin las personas sin respuesta).
 * Facetas con su conteo —estado de la respuesta, canal, cruce y si cuenta en
 * el avance—, la tabla más reciente primero y su exportación. Grano
 * respuesta; las personas van en Control › Personas.
 */

import type { MonitoreoInternalQueryCase } from "../../../../../../api/client";
import { internalCaseResponseStateLabel, internalCaseResponseStateValue } from "../../../../internalQueries";
import { comoCruzo } from "./personasModelo";

export type Respuesta = {
  clave: string;
  id: string;
  recibida: string;
  publico: string;
  canal: string;
  encuesta: string;
  estado: string;
  cruce: string;
  cuenta: boolean;
};

export type Faceta = "estado" | "canal" | "cruce" | "cuenta";

export const FACETAS: ReadonlyArray<{ id: Faceta; rotulo: string }> = [
  { id: "estado", rotulo: "Respuesta" },
  { id: "canal", rotulo: "Canal" },
  { id: "cruce", rotulo: "Cruce" },
  { id: "cuenta", rotulo: "Cuenta en el avance" },
];

function texto(valor: unknown) {
  return String(valor ?? "").trim();
}

/**
 * El rótulo de la fuente llega del motor con puntos medios entre la plataforma, el público y el canal.
 * En pantalla se separa con coma: el punto medio no se usa como separador.
 */
export function rotuloDeEncuesta(valor: unknown): string {
  return texto(valor).split(/\s*[\u00B7\u2022]\s*/).filter(Boolean).join(", ");
}

function cuentaEnAvance(caso: MonitoreoInternalQueryCase) {
  const declarado = caso.counts_in_advance;
  if (typeof declarado === "boolean") return declarado;
  if (typeof declarado === "string" && declarado) return ["true", "1", "si", "sí"].includes(declarado.toLowerCase());
  return String(caso.advancement) === "effective";
}

export function respuestasDe(casos: readonly MonitoreoInternalQueryCase[]): Respuesta[] {
  return casos
    .filter((caso) => internalCaseResponseStateValue(caso) !== "pending" && (caso.response_id || caso.response_datetime))
    .map((caso, indice) => ({
      clave: `${texto(caso.response_id) || indice}-${indice}`,
      id: texto(caso.response_id) || "Sin identificador",
      recibida: texto(caso.response_datetime || caso.date).slice(0, 10),
      publico: texto(caso.actor) || "Sin público",
      canal: texto(caso.channel) || "Sin canal",
      encuesta: rotuloDeEncuesta(caso.source_label),
      estado: internalCaseResponseStateLabel(internalCaseResponseStateValue(caso)),
      cruce: comoCruzo(caso),
      cuenta: cuentaEnAvance(caso),
    }))
    .sort((a, b) => b.recibida.localeCompare(a.recibida) || a.id.localeCompare(b.id));
}

export function valorDeFaceta(respuesta: Respuesta, faceta: Faceta): string {
  if (faceta === "cuenta") return respuesta.cuenta ? "Cuenta" : "No cuenta";
  return respuesta[faceta];
}

export type Seleccion = Partial<Record<Faceta, string>>;

export function filtrarRespuestas(respuestas: readonly Respuesta[], seleccion: Seleccion, busqueda = ""): Respuesta[] {
  const tokens = busqueda.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/\s+/).filter(Boolean);
  return respuestas.filter((respuesta) => (
    FACETAS.every(({ id }) => !seleccion[id] || valorDeFaceta(respuesta, id) === seleccion[id])
    && tokens.every((token) => `${respuesta.id} ${respuesta.publico} ${respuesta.encuesta}`.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(token))
  ));
}

/** Conteo de cada valor de una faceta con las demás facetas aplicadas. */
export function conteoDeFaceta(respuestas: readonly Respuesta[], faceta: Faceta, seleccion: Seleccion): Array<{ valor: string; casos: number }> {
  const sinEsta = { ...seleccion, [faceta]: undefined };
  const cuenta = new Map<string, number>();
  filtrarRespuestas(respuestas, sinEsta).forEach((respuesta) => {
    const valor = valorDeFaceta(respuesta, faceta);
    cuenta.set(valor, (cuenta.get(valor) ?? 0) + 1);
  });
  return [...cuenta].map(([valor, casos]) => ({ valor, casos })).sort((a, b) => b.casos - a.casos || a.valor.localeCompare(b.valor, "es"));
}

export function csvDeRespuestas(respuestas: readonly Respuesta[]): string {
  const celda = (valor: string) => `"${valor.replace(/"/g, "\"\"")}"`;
  return [
    ["Respuesta", "Recibida", "Público", "Canal", "Encuesta", "Estado", "Cruce", "Cuenta en el avance"].map(celda).join(","),
    ...respuestas.map((r) => [r.id, r.recibida, r.publico, r.canal, r.encuesta, r.estado, r.cruce, r.cuenta ? "Sí" : "No"].map(celda).join(",")),
  ].join("\n");
}

/** El embudo del corte contado por respuestas (aprobado por Gonzalo, 29/10/2026). */
export type EmbudoDeRespuestas = {
  /** Respuestas que llegaron de las plataformas. */
  recibidas: number;
  /** De ellas, las que cruzan con las bases (por llave, correo o a mano). */
  cruzan: number;
  /** De ellas, las que cuentan en el avance. */
  efectivas: number;
  /** Llegaron sin llave: pruebas o enlaces sin `id`. */
  sinLlave: number;
  /** Traen llave pero no está en ninguna base. */
  sinCruce: number;
  /** Cruzan pero no cuentan: parciales, rechazos, duplicados. */
  noCuentan: number;
};

/**
 * La misma cuenta de Control › Respuestas, dicha como embudo: el embudo de
 * Avance sumaba filas del padrón y respuestas («45 956 recibidas», «−836
 * fuera del universo»), dos granos en una cifra.
 */
export function embudoDeRespuestas(respuestas: readonly Respuesta[]): EmbudoDeRespuestas {
  const cruza = (respuesta: Respuesta) => /^cruz[oó]/i.test(respuesta.cruce);
  const recibidas = respuestas.length;
  const cruzan = respuestas.filter(cruza).length;
  const efectivas = respuestas.filter((respuesta) => cruza(respuesta) && respuesta.cuenta).length;
  const sinLlave = respuestas.filter((respuesta) => respuesta.cruce === "Sin llave").length;
  return {
    recibidas,
    cruzan,
    efectivas,
    sinLlave,
    sinCruce: recibidas - cruzan - sinLlave,
    noCuentan: cruzan - efectivas,
  };
}
