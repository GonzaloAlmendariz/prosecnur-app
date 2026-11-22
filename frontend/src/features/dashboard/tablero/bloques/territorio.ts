/**
 * Lecturas puras de los mapas y las áreas ordenadas (etapa E6, contrato 12.3).
 *
 * El resultado de un bloque de mapa trae `territorio.areas`: por categoría
 * territorial, su área (ubigeo), su cifra (`valor`), su base y su estado. Aquí
 * solo se elige qué cifra se muestra (el resultado o los casos del área, que
 * son su base), se ordena y se escribe; nada se calcula.
 *
 * Archivo puro: sin React.
 */

import { formatoCasos, formatoDecimal, formatoPorcentaje } from "../modelo/formato";
import type { AreaDelResultado, Celda, MinimoCasos, Resultado, TerritorioDelResultado } from "../modelo/tipos";

/** Qué muestra el mapa: la cifra del bloque o los casos de cada área. */
export type MedidaDelMapa = "cifra" | "casos";

/** Cifra que se dibuja en un área con la medida elegida, o `null` si no tiene. */
export function valorDelArea(a: AreaDelResultado, medida: MedidaDelMapa, t: TerritorioDelResultado): number | null {
  if (a.estado === "sin_casos") return null;
  if (medida === "casos") return t.cifra?.tipo === "cobertura" ? (a.n ?? null) : a.base !== null && a.base > 0 ? a.base : null;
  if (t.cifra?.tipo === "cobertura") return a.n ?? (a.estado === "publicable" ? a.valor : null);
  return a.estado === "publicable" ? a.valor : null;
}

/** ¿La cifra del área se escribe como casos? Los casos del área, o la cobertura cuando R manda los casos. */
export function enCasos(medida: MedidaDelMapa, t: TerritorioDelResultado, a?: AreaDelResultado): boolean {
  if (medida === "casos") return true;
  return t.cifra?.tipo === "cobertura" && (a ? a.n !== null : t.areas.some((x) => x.n !== null));
}

/** La cifra de un área en palabras: "21.6 %", "210 casos", "2.85" o su causa ("Sin casos", "Menos de 5 casos"). */
export function textoDelArea(a: AreaDelResultado, medida: MedidaDelMapa, t: TerritorioDelResultado, minimo: MinimoCasos): string {
  if (a.estado === "sin_casos") return "Sin casos";
  const v = valorDelArea(a, medida, t);
  if (v !== null) {
    if (enCasos(medida, t, a)) return formatoCasos(v);
    return t.cifra?.tipo === "promedio" ? formatoDecimal(v, 2) : formatoPorcentaje(v);
  }
  if (t.cifra === null && medida === "cifra") return "Sin cifra elegida";
  if (a.estado === "base_insuficiente") return a.n !== null ? `${formatoCasos(a.n)}, sin porcentaje` : "Sin porcentaje";
  if (a.estado === "suprimida") return `Menos de ${minimo.suprimir} casos`;
  return "Sin cifra";
}

/** Áreas de mayor a menor cifra; las que no tienen van al final, en su orden. */
export function ordenarAreas(areas: readonly AreaDelResultado[], medida: MedidaDelMapa, t: TerritorioDelResultado): AreaDelResultado[] {
  return areas
    .map((a, i) => ({ a, i, v: valorDelArea(a, medida, t) }))
    .sort((x, y) => (x.v === null ? (y.v === null ? x.i - y.i : 1) : y.v === null ? -1 : y.v - x.v || x.i - y.i))
    .map((x) => x.a);
}

/** Nombre de un área: el rótulo de su categoría, o su código si no lo tiene. */
export const nombreDelArea = (a: AreaDelResultado) => a.etiqueta?.trim() || a.codigo;

/**
 * El área como celda, para el detalle del puntero: con los casos, el valor es la base del área y la escala es
 * de conteo; con la cifra, la de R. Un área sin casos llega publicable y sin valor ("Sin casos").
 */
export function celdaDelArea(a: AreaDelResultado, medida: MedidaDelMapa, t: TerritorioDelResultado, r: Resultado): { celda: Celda; resultado: Resultado } {
  const casos = enCasos(medida, t, a);
  const valor = valorDelArea(a, medida, t);
  const estado = a.estado === "sin_casos" || a.estado === null ? "publicable" : a.estado;
  const celda: Celda = {
    codigo: a.codigo,
    etiqueta: nombreDelArea(a),
    segmento_codigo: null,
    segmento_etiqueta: null,
    valor: estado === "publicable" ? valor : null,
    n: casos ? null : a.n,
    denominador: a.base,
    estado,
    estado_crudo: null,
    valor_total: null,
    diferencia: null,
  };
  return { celda, resultado: { ...r, base: a.base, escala: casos ? "conteo" : t.cifra?.tipo === "promedio" ? "media" : "proporcion", corte: r.corte } };
}

/** Las áreas con base pequeña (modo aviso), para una sola nota al pie. */
export function notaDeBasePequena(areas: readonly AreaDelResultado[], umbral: number): string | null {
  const chicas = areas.filter((a) => a.base_pequena).map(nombreDelArea);
  if (!chicas.length) return null;
  // Con muchas áreas, cuántas: la lista entera no cabe en el pie y cada área lo dice en su detalle.
  if (chicas.length > 3) return `Base pequeña en ${chicas.length} áreas (menos de ${umbral})`;
  const lista = chicas.length === 1 ? chicas[0] : `${chicas.slice(0, -1).join(", ")} y ${chicas[chicas.length - 1]}`;
  return `Base pequeña en ${lista} (menos de ${umbral})`;
}

/** Áreas del filtro sobre la propia pregunta territorial (aviso `filtro_territorial_marcado`). */
export function codigosMarcados(r: Resultado, propios: readonly { variable: string; codigo: string }[] = []): string[] {
  // El aviso del motor marca el área cuando el filtro territorial le llega. La vista no se lo manda (un mapa
  // muestra siempre todas las áreas: `corteDeBloque.ts`), así que también marca el filtro del lector sobre la
  // pregunta territorial que el bloque tiene como propio.
  const delMotor = r.avisos.filter((a) => a.codigo === "filtro_territorial_marcado").flatMap((a) => a.codigos);
  const delLector = r.territorio ? propios.filter((f) => f.variable === r.territorio?.variable).map((f) => f.codigo) : [];
  return [...new Set([...delMotor, ...delLector])];
}

/** Un rótulo candidato del mapa: su centro en unidades del lienzo y sus dos líneas de texto. */
export type RotuloCandidato = { clave: string; numero: number; x: number; y: number; nombre: string; texto: string };

/**
 * Caja de un rótulo del mapa en unidades del lienzo (`anchoDelLienzo` de ancho). El rótulo es HTML
 * de tamaño fijo en píxeles sobre un dibujo que se escala: en un bloque angosto ocupa más lienzo.
 * Medidas de la hoja (`.tb-mapa-rot`): nombre en letra de pie (11.5 px, unos 6.3 px por carácter),
 * cifra en letra mínima (10 px, unos 5.5 px), alto de línea 1.2 y ancho máximo del 30 % del mapa,
 * con el nombre en varias líneas si no cabe. `anchoEnPantalla` es el ancho del mapa dibujado, en px.
 */
export function cajaDeRotulo(nombre: string, texto: string, anchoEnPantalla: number, anchoDelLienzo: number): { ancho: number; alto: number } {
  const px = anchoEnPantalla > 0 ? anchoEnPantalla : anchoDelLienzo;
  const escala = anchoDelLienzo / px;
  const tope = 0.3 * px;
  const anchoNombre = nombre.length * 6.3;
  const anchoTexto = texto.length * 5.5;
  const lineas = Math.max(1, Math.ceil(anchoNombre / tope));
  const ancho = Math.min(Math.max(anchoNombre, anchoTexto), tope) + 6;
  const alto = lineas * 13.8 + (texto ? 12 : 0) + 4;
  return { ancho: ancho * escala, alto: alto * escala };
}

/**
 * Qué rótulos se escriben y cuáles van como su número del orden (prototipo, "Números del mapa"):
 * en el orden recibido (de mayor a menor cifra), el que pisaría a uno ya escrito va numerado.
 * Devuelve, por clave, `null` si se escribe o su `numero` (su puesto en el orden de las áreas).
 */
export function rotulosSinPisarse(
  candidatos: readonly RotuloCandidato[],
  anchoEnPantalla: number,
  anchoDelLienzo: number,
): Map<string, number | null> {
  const puestos: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const out = new Map<string, number | null>();
  candidatos.forEach((c) => {
    const { ancho, alto } = cajaDeRotulo(c.nombre, c.texto, anchoEnPantalla, anchoDelLienzo);
    const caja = { x0: c.x - ancho / 2, y0: c.y - alto / 2, x1: c.x + ancho / 2, y1: c.y + alto / 2 };
    const pisa = puestos.some((b) => caja.x0 < b.x1 && caja.x1 > b.x0 && caja.y0 < b.y1 && caja.y1 > b.y0);
    if (!pisa) puestos.push(caja);
    out.set(c.clave, pisa ? c.numero : null);
  });
  return out;
}

/**
 * Altura de cada número del mapa para que no tape un rótulo escrito: el número (un círculo de 18 px) va en el
 * centro de su área y, si cae sobre un rótulo, baja hasta debajo de él. Devuelve la `y` de cada número, por clave.
 */
export function alturasDeLosNumeros(
  candidatos: readonly RotuloCandidato[],
  numeros: ReadonlyMap<string, number | null>,
  centros: ReadonlyMap<string, { x: number; y: number }>,
  anchoEnPantalla: number,
  anchoDelLienzo: number,
): Map<string, number> {
  const px = anchoEnPantalla > 0 ? anchoEnPantalla : anchoDelLienzo;
  const r = (11 * anchoDelLienzo) / px;
  const escritos = candidatos
    .filter((c) => numeros.get(c.clave) === null)
    .map((c) => {
      const { ancho, alto } = cajaDeRotulo(c.nombre, c.texto, anchoEnPantalla, anchoDelLienzo);
      return { x0: c.x - ancho / 2, x1: c.x + ancho / 2, y0: c.y - alto / 2, y1: c.y + alto / 2 };
    });
  const out = new Map<string, number>();
  for (const c of candidatos) {
    if (numeros.get(c.clave) === null) continue;
    const centro = centros.get(c.clave) ?? { x: c.x, y: c.y };
    let y = centro.y;
    for (const b of escritos) {
      if (centro.x + r > b.x0 && centro.x - r < b.x1 && y + r > b.y0 && y - r < b.y1) y = b.y1 + r;
    }
    out.set(c.clave, y);
  }
  return out;
}
