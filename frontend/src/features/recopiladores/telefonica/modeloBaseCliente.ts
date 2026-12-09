// Telefónica › Origen › Casos (ADR 0156): los textos que salen de la base del cliente y de las rondas.
// Lógica pura; la vista la pinta BaseDelCliente y RondasTelefonicas.

import type { BaseDelCliente, ConfigTelefonica, RondaTelefonica } from "../../../api/materialTelefonica";

const fmt = (n: number) => n.toLocaleString("es-PE");

/** Cuántas filas afectadas se listan antes de resumir el resto. */
export const FILAS_LISTADAS = 10;

/** "Excel con las columnas que pide el barrido: Código, nombre, teléfono 1 a 3 y estratos". */
export function detalleDelFormato(config: Pick<ConfigTelefonica, "llave" | "telefonos" | "estratos">): string {
  const telefonos = config.telefonos === 1 ? "teléfono" : `teléfono 1 a ${config.telefonos}`;
  const partes = [config.llave, "nombre", telefonos];
  if (config.estratos.length) partes.push("estratos");
  const ultima = partes.pop();
  return `Excel con las columnas que pide el barrido: ${partes.join(", ")} y ${ultima}`;
}

/** "Base_clientes.xlsx: 1,401 filas leídas, 1,001 de muestra y 400 de respaldo". */
export function resumenDeLectura(base: Pick<BaseDelCliente, "archivo" | "filas" | "muestra" | "respaldo">): string {
  const filas = base.filas === 1 ? "1 fila leída" : `${fmt(base.filas)} filas leídas`;
  const reparto = base.respaldo > 0
    ? `, ${fmt(base.muestra)} de muestra y ${fmt(base.respaldo)} de respaldo`
    : ` y ${fmt(base.muestra)} de muestra`;
  return `${base.archivo ? `${base.archivo}: ` : ""}${filas}${reparto}`;
}

/** Cuántas columnas de teléfono trae el Excel. */
export function textoDeTelefonos(n: number): string {
  if (n <= 0) return "Sin columnas de teléfono";
  return n === 1 ? "1" : `Hasta ${fmt(n)}`;
}

/** El nombre de cada problema que revisa R al leer el Excel; un tipo desconocido no tiene rótulo propio. */
export const ROTULO_DE_PROBLEMA: Readonly<Record<string, string>> = {
  llave_vacia: "Llave vacía",
  llave_repetida: "Llave repetida",
  origen_desconocido: "Origen no reconocido",
  sin_telefono: "Fila sin teléfono",
  telefono_no_numerico: "Teléfono con caracteres que no son dígitos",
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
