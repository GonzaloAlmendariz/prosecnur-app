// Telefónica › Origen › Casos (ADR 0156): los textos que salen de la base del cliente y de las rondas.
// Lógica pura; la vista la pinta BaseDelCliente y RondasTelefonicas.

import type { BaseDelCliente, ColumnaPedida, ConfigTelefonica, RolDeColumna, RondaTelefonica } from "../../../api/materialTelefonica";

const fmt = (n: number) => n.toLocaleString("es-PE");

/** Cuántas filas afectadas se listan antes de resumir el resto. */
export const FILAS_LISTADAS = 10;

/** "Excel con las columnas que pide el barrido: Código, Origen, nombre, teléfono 1 a 3 y estratos". */
export function detalleDelFormato(config: Pick<ConfigTelefonica, "llave" | "telefonos" | "estratos" | "reemplazo">): string {
  const telefonos = config.telefonos === 1 ? "teléfono" : `teléfono 1 a ${config.telefonos}`;
  const partes = [config.llave, ...(config.reemplazo ? ["Origen"] : []), "nombre", telefonos];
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

type ColumnaDeLaCampana = Omit<ColumnaPedida, "encontrada" | "sugerida">;

/**
 * Las columnas que pide la campaña, en el orden del formato. Es la misma regla que
 * `.mtbc_columnas_pedidas` (collection_telefonica_base_cliente_columnas.R): Origen solo con respaldo, el primer
 * teléfono obligatorio y los estratos opcionales (si faltan, se listan como problema de lectura).
 */
export function columnasPedidas(config: Pick<ConfigTelefonica, "llave" | "telefonos" | "estratos" | "reemplazo">): ColumnaDeLaCampana[] {
  const telefonos = Math.max(1, config.telefonos || 1);
  return [
    { columna: config.llave, rol: "llave", obligatoria: true, para: "Identifica cada caso; no se repite." },
    ...(config.reemplazo
      ? [{ columna: "Origen", rol: "origen" as RolDeColumna, obligatoria: true, para: "Dice si el caso es de muestra o de respaldo." }]
      : []),
    { columna: "Nombre", rol: "nombre", obligatoria: false, para: "El nombre que ve el operador al llamar." },
    ...Array.from({ length: telefonos }, (_, i) => ({
      columna: `Teléfono ${i + 1}`,
      rol: "telefono" as RolDeColumna,
      obligatoria: i === 0,
      para: i === 0 ? "El número al que se llama primero." : "Otro número del caso.",
    })),
    ...config.estratos.map((e) => ({ columna: e, rol: "estrato" as RolDeColumna, obligatoria: false, para: "Estrato de la campaña." })),
  ];
}

/**
 * Lo que se pregunta al subir: falta una obligatoria, hay una columna parecida para una que falta, o falta un
 * estrato y el Excel trae columnas sin usar (los estratos no tienen sugerencia por nombre y el barrido los exige).
 */
export function hayQuePreguntar(pedidas: readonly ColumnaPedida[], columnasDelExcel: readonly string[] = []): boolean {
  const usadas = new Set(pedidas.flatMap((p) => [p.encontrada, p.sugerida]).filter((c): c is string => Boolean(c)));
  const hayLibres = columnasDelExcel.some((c) => !usadas.has(c));
  return pedidas.some((p) => !p.encontrada && (p.obligatoria || Boolean(p.sugerida) || (p.rol === "estrato" && hayLibres)));
}

/** La elección de partida: la columna con el mismo nombre o la parecida; vacío si no hay ninguna. */
export function eleccionInicial(pedidas: readonly ColumnaPedida[]): Record<string, string> {
  return Object.fromEntries(pedidas.map((p) => [p.columna, p.encontrada ?? p.sugerida ?? ""]));
}

/** Las obligatorias que siguen sin columna del Excel. */
export function obligatoriasSinElegir(pedidas: readonly ColumnaPedida[], eleccion: Readonly<Record<string, string>>): string[] {
  return pedidas.filter((p) => p.obligatoria && !eleccion[p.columna]).map((p) => p.columna);
}

/** Una columna del Excel elegida para dos columnas de la campaña. */
export function columnaRepetida(eleccion: Readonly<Record<string, string>>): string | null {
  const vistas = new Set<string>();
  for (const v of Object.values(eleccion)) {
    if (!v) continue;
    if (vistas.has(v)) return v;
    vistas.add(v);
  }
  return null;
}

/** Lo que viaja a R: solo las elegidas con otro nombre (las que ya se llaman igual se leen solas). */
export function columnasAEnviar(pedidas: readonly ColumnaPedida[], eleccion: Readonly<Record<string, string>>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of pedidas) {
    const elegida = eleccion[p.columna];
    if (elegida && elegida !== p.encontrada) out[p.columna] = elegida;
  }
  return out;
}
