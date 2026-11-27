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

import { formatoCasos, formatoConteoYPorcentaje, formatoDecimal, formatoPorcentaje } from "../modelo/formato";
import type { AreaDelResultado, Celda, CuentasDelTerritorio, MinimoCasos, Resultado, TerritorioDelResultado } from "../modelo/tipos";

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
    // Un cero de casos o de la cobertura es un área sin casos, como dice la leyenda.
    if (v === 0 && (enCasos(medida, t, a) || t.cifra?.tipo === "cobertura")) return "Sin casos";
    if (enCasos(medida, t, a)) return formatoCasos(v);
    return t.cifra?.tipo === "promedio" ? formatoDecimal(v, 2) : formatoPorcentaje(v);
  }
  if (t.cifra === null && medida === "cifra") return "Sin cifra elegida";
  if (a.estado === "base_insuficiente") return a.n !== null ? `${formatoCasos(a.n)}, sin porcentaje` : "Sin porcentaje";
  if (a.estado === "suprimida") return `Menos de ${minimo.suprimir} casos`;
  return "Sin cifra";
}

/**
 * Lo que la lista y la ficha del mapa dicen de un área (tercera pasada, 2026-11-25): conteo y porcentaje juntos,
 * "254 (63.5 %)", cuando el área trae su conteo y su cifra se publica; en los casos, solo el conteo. Un área con base
 * pequeña (`chica`) dice sus casos ("1 caso"), nunca un "100.0 %" que se leería como resultado. Lo demás, como el mapa
 * (`textoDelArea`).
 */
export function textoDeLaLista(a: AreaDelResultado, medida: MedidaDelMapa, t: TerritorioDelResultado, minimo: MinimoCasos, chica: boolean): string {
  if (a.estado === "sin_casos") return "Sin casos";
  if (chica && a.base !== null) return formatoCasos(a.base);
  if (medida === "cifra" && t.cifra?.tipo !== "promedio" && a.estado === "publicable" && a.n !== null && a.valor !== null) {
    // En la cobertura con casos la cifra que se ve son los casos: el porcentaje es su parte de la muestra.
    return a.n === 0 ? "Sin casos" : formatoConteoYPorcentaje(a.n, a.valor);
  }
  return textoDelArea(a, medida, t, minimo);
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
 * Códigos de las opciones que el área reúne: el suyo y, si el motor junta varias en un área (enmienda P20), los de
 * todas. El marcado y el resaltado de un área miran todos: un filtro sobre la segunda opción también la marca.
 */
export function codigosDelArea(a: AreaDelResultado): string[] {
  return [...new Set([a.codigo, ...(a.opciones ?? []).map((o) => o.codigo)])];
}

/** ¿El área reúne la opción `codigo`? */
export const areaTieneCodigo = (a: AreaDelResultado, codigo: string | null | undefined): boolean => !!codigo && codigosDelArea(a).includes(codigo);

/** Puesto del área en la lista: el `orden` del motor o, en un resultado anterior, su lugar en la lista ordenada aquí. */
export const puestoDelArea = (a: AreaDelResultado, i: number): number => (typeof a.orden === "number" && a.orden > 0 ? a.orden : i + 1);

/**
 * Cuentas del territorio: las del motor (las mismas en el mapa de cobertura, el de resultado y las áreas ordenadas de
 * una variable) o, en un resultado anterior, las que se deducen de lo que llega.
 */
export function cuentasDelTerritorio(t: TerritorioDelResultado): CuentasDelTerritorio {
  if (t.cuentas) return t.cuentas;
  const opciones = t.areas.reduce((s, a) => s + Math.max(1, a.opciones?.length ?? 1), 0);
  return {
    opciones: opciones + t.sin_area.length,
    opciones_en_mapa: opciones,
    opciones_fuera: t.sin_area.length,
    areas_territorio: t.areas.length,
    areas_dibujadas: t.areas.length,
    areas_con_casos: t.areas.filter((a) => a.estado !== "sin_casos").length,
    areas_con_cifra: t.areas.filter((a) => a.estado === "publicable" && a.valor !== null).length,
    areas_base_pequena: t.areas.filter((a) => a.base_pequena).length,
  };
}

/** "1 área", "36 áreas". */
export const textoDeAreas = (n: number): string => `${n} ${n === 1 ? "área" : "áreas"}`;

/**
 * El área como celda, para el detalle del puntero: con los casos, el valor es la base del área y la escala es
 * de conteo; con la cifra, la de R. Un área sin casos llega publicable y sin valor ("Sin casos").
 */
export function celdaDelArea(a: AreaDelResultado, medida: MedidaDelMapa, t: TerritorioDelResultado, r: Resultado): { celda: Celda; resultado: Resultado } {
  const casos = enCasos(medida, t, a);
  const valor = valorDelArea(a, medida, t);
  // Un área excluida de los cruces (M4) no tiene cifra: estado desconocido, con su causa en `estado_crudo`.
  const estado = a.estado === "sin_casos" || a.estado === null ? "publicable" : a.estado === "excluida" ? "error" : a.estado;
  const celda: Celda = {
    codigo: a.codigo,
    etiqueta: nombreDelArea(a),
    segmento_codigo: null,
    segmento_etiqueta: null,
    valor: estado === "publicable" ? valor : null,
    n: casos ? null : a.n,
    denominador: a.base,
    estado,
    estado_crudo: a.estado === "excluida" ? "excluida" : null,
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
  if (chicas.length > 3) return `Base reducida en ${chicas.length} áreas (menos de ${umbral} casos)`;
  const lista = chicas.length === 1 ? chicas[0] : `${chicas.slice(0, -1).join(", ")} y ${chicas[chicas.length - 1]}`;
  return `Base reducida en ${lista} (menos de ${umbral} casos)`;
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

/**
 * Caja de un rótulo del mapa en unidades del lienzo (`anchoDelLienzo` de ancho). El rótulo es HTML
 * de tamaño fijo en píxeles sobre un dibujo que se escala: en un bloque angosto ocupa más lienzo.
 * Medidas de la hoja (`.tb-mapa-rot`): nombre en letra de pie (11.5 px, unos 6.3 px por carácter),
 * cifra en letra mínima (10 px, unos 5.5 px), alto de línea 1.2 y ancho máximo del 30 % del mapa sin pasar de
 * `ROTULO_TOPE_PX`, con el nombre en varias líneas si no cabe, sin partir una palabra ("Lima Metropolitana" en dos). `anchoEnPantalla` es el ancho del mapa dibujado, en px.
 */
/** Ancho máximo de un rótulo del mapa, en px (`.tb-mapa-rot`): un nombre largo va en dos líneas y deja ver el mapa. */
export const ROTULO_TOPE_PX = 96;

export function cajaDeRotulo(nombre: string, texto: string, anchoEnPantalla: number, anchoDelLienzo: number): { ancho: number; alto: number } {
  const px = anchoEnPantalla > 0 ? anchoEnPantalla : anchoDelLienzo;
  const escala = anchoDelLienzo / px;
  const tope = Math.min(0.3 * px, ROTULO_TOPE_PX);
  const palabras = nombre.split(/\s+/).filter(Boolean).map((w) => w.length * 6.3);
  const anchoNombre = nombre.length * 6.3;
  const anchoTexto = texto.length * 5.5;
  // Una palabra no se parte: la más larga fija el ancho mínimo (`min-width: min-content` en la hoja).
  const ancho = Math.max(Math.min(Math.max(anchoNombre, anchoTexto), tope), ...palabras, anchoTexto);
  // Líneas del nombre, llenando cada una palabra por palabra hasta el ancho del rótulo.
  let lineas = 1;
  let enLinea = 0;
  for (const w of palabras) {
    if (enLinea > 0 && enLinea + 6.3 + w > ancho) {
      lineas += 1;
      enLinea = w;
    } else enLinea += (enLinea > 0 ? 6.3 : 0) + w;
  }
  const alto = lineas * 13.8 + (texto ? 12 : 0) + 4;
  return { ancho: (ancho + 6) * escala, alto: alto * escala };
}

/** Caja en unidades del lienzo. */
export type CajaDelLienzo = { x0: number; y0: number; x1: number; y1: number };

/**
 * Un área por rotular: su centro y su caja en el lienzo (con el zoom), su puesto en el orden y sus dos líneas. Con
 * `marco`, el rótulo va dentro de ese marco (el del recuadro de ampliación) y no en el resto del lienzo; con `obligado`
 * (la primera de la lista), busca lugar más lejos de su área, con su guía; nunca encima de otra área.
 */
export type AnclaDeRotulo = { clave: string; numero: number; centro: { x: number; y: number }; caja: CajaDelLienzo; nombre: string; texto: string; marco?: CajaDelLienzo; obligado?: boolean };

/** Dónde va cada área: su rótulo escrito (`numero: null`) o su número, con el centro de lo que se dibuja. */
export type RotuloUbicado = { numero: number | null; x: number; y: number };

/**
 * Formas de las áreas del estudio en el lienzo (anillos `[x, y, x, y, ...]` con el zoom ya aplicado), por clave. Con
 * ellas los rótulos se ubican contra el contorno de cada área y no contra su caja, que con contornos reales (un
 * departamento costero, un distrito alargado) tapa medio mapa.
 */
export type FormasDelLienzo = ReadonlyMap<string, readonly (readonly number[])[]>;

/** ¿El punto cae dentro de los anillos (regla par e impar)? */
export function puntoEnAnillos(x: number, y: number, anillos: readonly (readonly number[])[]): boolean {
  let dentro = false;
  for (const r of anillos) {
    const n = r.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
      const xi = r[2 * i];
      const yi = r[2 * i + 1];
      const xj = r[2 * j];
      const yj = r[2 * j + 1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
    }
  }
  return dentro;
}

/** Puntos de muestra de una caja: esquinas, medios de cada lado y centro. */
const muestrasDe = (c: CajaDelLienzo): [number, number][] => {
  const xs = [c.x0, (c.x0 + c.x1) / 2, c.x1];
  const ys = [c.y0, (c.y0 + c.y1) / 2, c.y1];
  return xs.flatMap((x) => ys.map((y): [number, number] => [x, y]));
};

/** ¿La caja pisa la forma? Algún punto de la caja cae en la forma o algún vértice de la forma cae en la caja. */
export function cajaPisaForma(c: CajaDelLienzo, anillos: readonly (readonly number[])[]): boolean {
  if (muestrasDe(c).some(([x, y]) => puntoEnAnillos(x, y, anillos))) return true;
  return anillos.some((r) => {
    for (let i = 0; i + 1 < r.length; i += 2) if (r[i] > c.x0 && r[i] < c.x1 && r[i + 1] > c.y0 && r[i + 1] < c.y1) return true;
    return false;
  });
}

/** ¿La caja queda dentro de la forma? Todos sus puntos de muestra dentro y ningún vértice de la forma en la caja. */
export function cajaDentroDeForma(c: CajaDelLienzo, anillos: readonly (readonly number[])[]): boolean {
  if (!muestrasDe(c).every(([x, y]) => puntoEnAnillos(x, y, anillos))) return false;
  return !anillos.some((r) => {
    for (let i = 0; i + 1 < r.length; i += 2) if (r[i] > c.x0 && r[i] < c.x1 && r[i + 1] > c.y0 && r[i + 1] < c.y1) return true;
    return false;
  });
}

/** Punto de la caja más cercano a `p`: donde termina la guía de un rótulo que va fuera de su área. */
export type RotuloConGuia = { clave: string; centro: { x: number; y: number }; caja: CajaDelLienzo };

/** ¿Se cruzan los segmentos p1-p2 y q1-q2? Sin contar los que solo se tocan en un extremo. */
function segmentosSeCruzan(p1: { x: number; y: number }, p2: { x: number; y: number }, q1: { x: number; y: number }, q2: { x: number; y: number }): boolean {
  const o = (a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const d1 = o(q1, q2, p1);
  const d2 = o(q1, q2, p2);
  const d3 = o(p1, p2, q1);
  const d4 = o(p1, p2, q2);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/**
 * Rótulos fuera de su área, unidos a ella por una guía: si dos del mismo costado (los dos a la derecha o los dos a la
 * izquierda de su área) tienen guías que se cruzan, intercambian el alto. Así cada costado queda en el orden de sus
 * áreas de norte a sur. Un intercambio que haría que un rótulo salga del lienzo o pise otro rótulo no se hace.
 * Devuelve solo los rótulos que cambiaron de lugar.
 */
export function desenredarGuias(rotulos: readonly RotuloConGuia[], lienzo: CajaDelLienzo): RotuloConGuia[] {
  const cruzan = (a: CajaDelLienzo, b: CajaDelLienzo) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  const dentro = (c: CajaDelLienzo) => c.x0 >= lienzo.x0 && c.x1 <= lienzo.x1 && c.y0 >= lienzo.y0 && c.y1 <= lienzo.y1;
  const lado = (r: RotuloConGuia) => ((r.caja.x0 + r.caja.x1) / 2 >= r.centro.x ? 1 : -1);
  const guia = (r: RotuloConGuia) => [r.centro, bordeMasCercano(r.caja, r.centro)] as const;
  const conAlto = (c: CajaDelLienzo, y: number): CajaDelLienzo => ({ x0: c.x0, x1: c.x1, y0: y - (c.y1 - c.y0) / 2, y1: y + (c.y1 - c.y0) / 2 });
  const lista = rotulos.map((r) => ({ ...r }));
  const movidos = new Set<string>();
  for (let vuelta = 0; vuelta < lista.length * lista.length; vuelta += 1) {
    let cambio = false;
    for (let i = 0; i < lista.length; i += 1) {
      for (let j = i + 1; j < lista.length; j += 1) {
        const a = lista[i];
        const b = lista[j];
        if (lado(a) !== lado(b)) continue;
        const [a1, a2] = guia(a);
        const [b1, b2] = guia(b);
        if (!segmentosSeCruzan(a1, a2, b1, b2)) continue;
        const ya = (a.caja.y0 + a.caja.y1) / 2;
        const yb = (b.caja.y0 + b.caja.y1) / 2;
        const na = conAlto(a.caja, yb);
        const nb = conAlto(b.caja, ya);
        const otros = lista.filter((o) => o !== a && o !== b).map((o) => o.caja);
        if (!dentro(na) || !dentro(nb) || cruzan(na, nb) || otros.some((o) => cruzan(o, na) || cruzan(o, nb))) continue;
        a.caja = na;
        b.caja = nb;
        movidos.add(a.clave);
        movidos.add(b.clave);
        cambio = true;
      }
    }
    if (!cambio) break;
  }
  return lista.filter((r) => movidos.has(r.clave));
}

export function bordeMasCercano(c: CajaDelLienzo, p: { x: number; y: number }): { x: number; y: number } {
  return { x: Math.min(c.x1, Math.max(c.x0, p.x)), y: Math.min(c.y1, Math.max(c.y0, p.y)) };
}

/**
 * Dónde va el rótulo de cada área del mapa, con criterio de cartografía sobria (prototipo, "Números del mapa"):
 *
 * - En el orden recibido (de mayor a menor cifra), el rótulo va dentro de su área si cabe en ella dejando a la
 *   vista al menos la mitad del área; si no, a un
 *   lado de su área (derecha, izquierda, arriba o abajo; con burbujas, primero arriba y abajo).
 * - Un rótulo solo se escribe si en ese lugar no pisa otro rótulo, el número de otra área, otra área del estudio,
 *   un control del mapa (`reservadas`) ni el borde del lienzo. Si no cabe en ningún lado, el área queda con su
 *   número, que remite a la lista de áreas debajo del mapa: en su centro o, si ahí tapa un rótulo u otro número,
 *   justo al lado.
 *
 * Con `formas` (contornos reales), el rótulo va dentro de su área si cabe en su contorno, y si no, alrededor de ella
 * a distancias crecientes (con una guía hasta el área, que dibuja el mapa) sin pisar el contorno de otra área del
 * estudio: el mar o las áreas de alrededor sirven para rotular.
 *
 * Todo en unidades del lienzo (`ancho` por `alto`); `anchoEnPantalla` es el ancho del mapa dibujado, en px.
 */
export function ubicarRotulos(
  anclas: readonly AnclaDeRotulo[],
  anchoEnPantalla: number,
  ancho = 600,
  alto = 450,
  reservadas: readonly CajaDelLienzo[] = [],
  burbujas = false,
  formas?: FormasDelLienzo,
): Map<string, RotuloUbicado> {
  const px = anchoEnPantalla > 0 ? anchoEnPantalla : ancho;
  const u = ancho / px;
  const radio = 11 * u;
  const hueco = 3 * u;
  const cruzan = (a: CajaDelLienzo, b: CajaDelLienzo) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  const contiene = (a: CajaDelLienzo, b: CajaDelLienzo) => b.x0 >= a.x0 && b.x1 <= a.x1 && b.y0 >= a.y0 && b.y1 <= a.y1;
  const lienzo = { x0: 0, y0: 0, x1: ancho, y1: alto };
  const numeroDe = (a: AnclaDeRotulo) => ({ x0: a.centro.x - radio, y0: a.centro.y - radio, x1: a.centro.x + radio, y1: a.centro.y + radio });
  const escritos: CajaDelLienzo[] = [];
  const conRotulo = new Set<string>();
  const out = new Map<string, RotuloUbicado>();
  const conGuia: RotuloConGuia[] = [];
  for (const a of anclas) {
    const { ancho: w, alto: h } = cajaDeRotulo(a.nombre, a.texto, anchoEnPantalla, ancho);
    const en = (x: number, y: number) => ({ x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 });
    const { caja, centro } = a;
    // Dentro de su área solo si cabe y deja a la vista al menos la mitad de ella: el rótulo lleva fondo y taparía el color.
    const cabeHolgado = (c: CajaDelLienzo) => contiene(caja, c) && (c.x1 - c.x0) * (c.y1 - c.y0) <= 0.5 * (caja.x1 - caja.x0) * (caja.y1 - caja.y0);
    const propia = formas?.get(a.clave);
    // Con su contorno: dentro si el rótulo cabe en él y deja a la vista al menos la mitad de la caja del área.
    const dentro = burbujas
      ? []
      : propia
        ? [en(centro.x, centro.y)].filter((c) => cajaDentroDeForma(c, propia) && (c.x1 - c.x0) * (c.y1 - c.y0) <= 0.5 * (caja.x1 - caja.x0) * (caja.y1 - caja.y0))
        : [en(centro.x, centro.y)].filter(cabeHolgado);
    const derecha = en(caja.x1 + hueco + w / 2, centro.y);
    const izquierda = en(caja.x0 - hueco - w / 2, centro.y);
    const arriba = en(centro.x, caja.y0 - hueco - h / 2);
    const abajo = en(centro.x, caja.y1 + hueco + h / 2);
    // Con contornos, además, alrededor del centro a distancias crecientes: primero a los lados, luego en diagonal.
    const alrededor = formas
      ? [0.6, 1, 1.6, 2.4, ...(a.obligado ? [3.4, 4.6, 6] : [])].flatMap((k) => {
          const dx = w / 2 + hueco + k * 14 * u;
          const dy = h / 2 + hueco + k * 10 * u;
          return [
            en(centro.x + dx, centro.y),
            en(centro.x - dx, centro.y),
            en(centro.x, centro.y - dy),
            en(centro.x, centro.y + dy),
            en(centro.x + dx, centro.y - dy),
            en(centro.x - dx, centro.y - dy),
            en(centro.x + dx, centro.y + dy),
            en(centro.x - dx, centro.y + dy),
          ];
        })
      : [];
    // Dentro del recuadro de ampliación, además, cualquier lugar del marco, del más cercano al más lejano: el mar que el
    // recuadro deja ver suele quedar lejos de la vuelta del área.
    const m = a.marco;
    const lejania = (c: CajaDelLienzo) => Math.hypot((c.x0 + c.x1) / 2 - centro.x, (c.y0 + c.y1) / 2 - centro.y);
    const enElMarco =
      m && formas
        ? Array.from({ length: 13 * 13 }, (_, i) =>
            en(
              m.x0 + w / 2 + 2 * hueco + ((i % 13) / 12) * Math.max(0, m.x1 - m.x0 - w - 4 * hueco),
              m.y0 + h / 2 + 2 * hueco + (Math.floor(i / 13) / 12) * Math.max(0, m.y1 - m.y0 - h - 4 * hueco),
            ),
          ).sort((p, q) => lejania(p) - lejania(q))
        : [];
    const fuera = burbujas ? [arriba, abajo, derecha, izquierda] : [derecha, izquierda, arriba, abajo, ...alrededor, ...enElMarco];
    // La guía va del centro del área al borde más cercano del rótulo; se prueba en puntos a lo largo de ella.
    const guiaCruza = (c: CajaDelLienzo, f: readonly (readonly number[])[]) => {
      const fin = bordeMasCercano(c, centro);
      for (let k = 1; k < 10; k += 1) {
        const x = centro.x + ((fin.x - centro.x) * k) / 10;
        const y = centro.y + ((fin.y - centro.y) * k) / 10;
        // Dentro de su propia área la guía no cruza a otra, aunque se superpongan.
        if (puntoEnAnillos(x, y, f) && !(propia && puntoEnAnillos(x, y, propia))) return true;
      }
      return false;
    };
    const marco = a.marco ?? lienzo;
    // El marco propio (el del recuadro) no cuenta como reservado para quien se rotula dentro de él.
    const sinControl = (c: CajaDelLienzo) => !reservadas.some((r) => r !== a.marco && cruzan(c, r));
    const libre = (c: CajaDelLienzo, enSuArea: boolean) =>
      contiene(marco, c) &&
      !escritos.some((e) => cruzan(c, e)) &&
      sinControl(c) &&
      (formas
        ? // Contra los contornos: no pisa otra área del estudio (la suya, solo si cabe dentro) ni el número de otra, y
          // la guía que lo une a su área tampoco cruza otra área: un rótulo de la sierra no se lee en el mar.
          // En el recuadro de ampliación (`a.marco`) la guía sí puede cruzar una vecina: Lima Metropolitana tiene el Callao
          // entre ella y el mar, y sin eso quedaba sin rótulo.
          [...formas].every(([clave, f]) => (clave === a.clave ? enSuArea || !cajaPisaForma(c, f) : !cajaPisaForma(c, f) && (enSuArea || !!a.marco || !guiaCruza(c, f)))) &&
          anclas.every((o) => o === a || conRotulo.has(o.clave) || !cruzan(c, numeroDe(o)))
        : // Dentro de su área el rótulo tapa su propio número, que ya no se dibuja.
          anclas.every((o) => (o === a ? enSuArea || !cruzan(c, o.caja) : !cruzan(c, o.caja) && (conRotulo.has(o.clave) || !cruzan(c, numeroDe(o))))));
    // La primera de la lista busca lugar más lejos de su área. Si aun así no hay uno que no pise otra área, queda con su
    // número como las demás: un rótulo con fondo encima del mapa tapaba el color de las vecinas (ítem 23 del tablero).
    // En el recuadro, un lugar del marco dentro de su propia área también vale (el resto de Lima, ancho y cóncavo).
    const dentroDelMarco = propia ? enElMarco.filter((c) => cajaDentroDeForma(c, propia) && (c.x1 - c.x0) * (c.y1 - c.y0) <= 0.5 * (caja.x1 - caja.x0) * (caja.y1 - caja.y0)) : [];
    const elegido = [...dentro, ...dentroDelMarco].find((c) => libre(c, true)) ?? fuera.find((c) => libre(c, false));
    if (elegido) {
      if (!dentro.includes(elegido) && !dentroDelMarco.includes(elegido)) conGuia.push({ clave: a.clave, centro, caja: elegido });
      escritos.push(elegido);
      conRotulo.add(a.clave);
      out.set(a.clave, { numero: null, x: (elegido.x0 + elegido.x1) / 2, y: (elegido.y0 + elegido.y1) / 2 });
    }
  }
  // Las guías de un mismo costado no se cruzan: los rótulos de cada costado quedan en el orden de sus áreas de norte a sur.
  for (const g of desenredarGuias(conGuia, lienzo)) {
    const previo = out.get(g.clave);
    const i = escritos.findIndex((e) => e === conGuia.find((c) => c.clave === g.clave)?.caja);
    if (i >= 0) escritos[i] = g.caja;
    if (previo) out.set(g.clave, { ...previo, x: (g.caja.x0 + g.caja.x1) / 2, y: (g.caja.y0 + g.caja.y1) / 2 });
  }
  // Los números van en el centro de su área; si ahí tapan un rótulo, otro número o un control, al primer lugar libre de al
  // lado (abajo, arriba, derecha, izquierda y en diagonal), sin salir del lienzo.
  const puestos: CajaDelLienzo[] = [];
  const paso = 2 * radio + hueco;
  const desplazamientos = [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [0, -2], [2, 0], [-2, 0]];
  for (const a of anclas) {
    if (conRotulo.has(a.clave)) continue;
    const libre = (c: CajaDelLienzo) => contiene(lienzo, c) && !escritos.some((e) => cruzan(c, e)) && !puestos.some((e) => cruzan(c, e));
    // Un número tampoco tapa un control del mapa ni la barra de escala, mientras quede otro lugar libre al lado.
    const sinControl = (c: CajaDelLienzo) => libre(c) && !reservadas.some((r) => cruzan(c, r));
    const caja = (x: number, y: number) => ({ x0: x - radio, y0: y - radio, x1: x + radio, y1: y + radio });
    const lugares = desplazamientos.map(([dx, dy]) => caja(a.centro.x + dx * paso, a.centro.y + dy * paso));
    const lugar = lugares.find(sinControl) ?? lugares.find(libre) ?? caja(a.centro.x, a.centro.y);
    puestos.push(lugar);
    out.set(a.clave, { numero: a.numero, x: (lugar.x0 + lugar.x1) / 2, y: (lugar.y0 + lugar.y1) / 2 });
  }
  return out;
}
