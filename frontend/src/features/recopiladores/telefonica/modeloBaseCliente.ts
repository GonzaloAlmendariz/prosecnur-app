// Telefónica › Origen › Casos (ADR 0156): los textos que salen de la base del cliente y de las rondas.
// Lógica pura; la vista la pinta BaseDelCliente y RondasTelefonicas.

import type { BaseDelCliente, ColumnaDelExcel, ColumnasDelExcel, ConfigTelefonica, RondaTelefonica, UsoDeColumna } from "../../../api/materialTelefonica";

const fmt = (n: number) => n.toLocaleString("es-PE");

/** Cuántas filas afectadas se listan antes de resumir el resto. */
export const FILAS_LISTADAS = 10;

/** "1,401: 1,001 de muestra y 400 de respaldo". Sin respaldo, solo el total. */
export function textoDeCasos(base: Pick<BaseDelCliente, "filas" | "muestra" | "respaldo">): string {
  return base.respaldo > 0 ? `${fmt(base.filas)}: ${fmt(base.muestra)} de muestra y ${fmt(base.respaldo)} de respaldo` : fmt(base.filas);
}

/** El nombre de cada problema que revisa R al leer el Excel; un tipo desconocido no tiene rótulo propio. */
export const ROTULO_DE_PROBLEMA: Readonly<Record<string, string>> = {
  llave_vacia: "Código vacío",
  llave_repetida: "Código repetido",
  origen_desconocido: "Origen no reconocido",
  sin_telefono: "Fila sin teléfono",
  telefono_no_numerico: "Teléfono con caracteres que no son dígitos",
  telefono_incompleto: "Teléfono con dígitos de menos o de más",
  telefono_repetido: "Teléfono en más de un caso",
  estrato_faltante: "Columna de estrato faltante",
};

export function rotuloDeProblema(tipo: string): string {
  return ROTULO_DE_PROBLEMA[tipo] ?? "Problema de lectura";
}

/** "Fila 4", "Filas 4 y 9", "Filas 2, 4, 6 y 35 más". Sin filas (una columna que falta), vacío. */
export function textoDeFilas(filas: readonly number[]): string {
  if (!filas.length) return "";
  if (filas.length === 1) return `Fila ${fmt(filas[0])}`;
  const listadas = filas.slice(0, FILAS_LISTADAS).map(fmt);
  const resto = filas.length - listadas.length;
  if (resto > 0) return `Filas ${listadas.join(", ")} y ${fmt(resto)} más`;
  const ultima = listadas.pop();
  return `Filas ${listadas.join(", ")} y ${ultima}`;
}

/** "Mostrando 4 de 1,401 filas del Excel, tal como entran al libro de barrido." */
export function textoDeVistaPrevia(mostradas: number, total: number): string {
  const sustantivo = total === 1 ? "fila" : "filas";
  return `Mostrando ${fmt(mostradas)} de ${fmt(total)} ${sustantivo} del Excel, tal como entran al libro de barrido.`;
}

export function textoDeProblemas(n: number): string {
  return n === 1 ? "1 problema" : `${fmt(n)} problemas`;
}

export function estadoDeRonda(r: RondaTelefonica): string {
  return r.estado === "cerrada" ? "Cerrada" : "En curso";
}

/** Solo la ronda en curso recibe o pierde su base; una cerrada se consulta. */
export function rondaEditable(rondas: readonly RondaTelefonica[], numero: number): boolean {
  return rondas.find((r) => r.numero === numero)?.estado === "en_curso";
}

// ---- El uso de cada columna del Excel -----------------------------------------------------------------

export type Usos = Readonly<Record<string, UsoDeColumna>>;

export const USOS_DE_COLUMNA: ReadonlyArray<readonly [UsoDeColumna, string]> = [
  ["llave", "Código del caso"],
  ["nombre", "Nombre"],
  ["telefono", "Teléfono"],
  ["origen", "Muestra o respaldo"],
  ["estrato", "Estrato"],
  ["ninguno", "Sin uso"],
];

export function usosPropuestos(columnas: readonly ColumnaDelExcel[]): Usos {
  return Object.fromEntries(columnas.map((c) => [c.columna, c.uso]));
}

const conUso = (usos: Usos, uso: UsoDeColumna): string[] => Object.keys(usos).filter((c) => usos[c] === uso);

/** Lo que falta para leer la base, o vacío. Es la misma regla que `.mtbc_usos_entrada` en R. */
export function faltaEnLosUsos(usos: Usos, telefonosMax: number): string {
  const llaves = conUso(usos, "llave").length;
  const telefonos = conUso(usos, "telefono").length;
  if (llaves === 0) return "Falta elegir la columna con el código del caso.";
  if (llaves > 1) return "Solo una columna puede ser el código del caso.";
  if (telefonos === 0) return "Falta elegir al menos una columna de teléfono.";
  if (telefonos > telefonosMax) return `El libro admite hasta ${telefonosMax} ${telefonosMax === 1 ? "teléfono" : "teléfonos"} por caso.`;
  if (conUso(usos, "origen").length > 1) return "Solo una columna puede decir si el caso es de muestra o de respaldo.";
  return "";
}

/** Un uso que admite una sola columna se quita de la que lo tenía al elegirlo en otra. */
export function elegirUso(usos: Usos, columna: string, uso: UsoDeColumna): Usos {
  const libre = uso === "llave" || uso === "origen" ? Object.fromEntries(Object.entries(usos).map(([c, u]) => [c, u === uso ? "ninguno" : u] as const)) : usos;
  return { ...libre, [columna]: uso };
}

/** Los teléfonos que tendrá cada caso: dos números en una celda son dos teléfonos, hasta los que admite el libro. */
export function telefonosPorCaso(usos: Usos, excel: Pick<ColumnasDelExcel, "columnas" | "telefonosMax">): number {
  const suma = excel.columnas.reduce((n, c) => n + (usos[c.columna] === "telefono" ? c.numeros : 0), 0);
  return Math.min(suma, excel.telefonosMax);
}

const comillas = (xs: readonly string[]) => xs.map((x) => `"${x}"`).join(", ");

/** Lo que estos usos cambian en una campaña que ya tenía código y estratos. Vacío si no cambia nada. */
export function cambiosEnLaCampana(config: Pick<ConfigTelefonica, "llave" | "estratos" | "telefonos" | "muestra" | "backup">, usos: Usos, telefonos = conUso(usos, "telefono").length): string[] {
  if (config.muestra + config.backup === 0 && !config.estratos.length) return [];
  const out: string[] = [];
  const llave = conUso(usos, "llave")[0];
  if (llave && llave !== config.llave) out.push(`Código del caso: "${llave}" en lugar de "${config.llave}"`);
  const estratos = conUso(usos, "estrato");
  const salen = config.estratos.filter((e) => !estratos.includes(e));
  const entran = estratos.filter((e) => !config.estratos.includes(e));
  if (salen.length) out.push(`${salen.length === 1 ? "Estrato retirado" : "Estratos retirados"}: ${comillas(salen)}`);
  if (entran.length) out.push(`${entran.length === 1 ? "Estrato nuevo" : "Estratos nuevos"}: ${comillas(entran)}`);
  if (telefonos && telefonos !== config.telefonos) out.push(`Teléfonos por caso: ${telefonos} en lugar de ${config.telefonos}`);
  return out;
}
