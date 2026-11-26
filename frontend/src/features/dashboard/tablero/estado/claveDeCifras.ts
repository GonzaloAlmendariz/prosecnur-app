/**
 * Lo que decide las cifras de un bloque, para la clave de la caché de resultados (`useResultados`).
 *
 * La clave junta solo lo que lee el motor al calcular, igual que la de su caché (`.tablero_cache_claves`,
 * `api/R/dashboard_tablero_cache.R`). Mover un bloque, cambiarle el tamaño, el título o el aspecto, y cambiar el tema,
 * los logos o un recorrido dejan la clave igual: no se vuelve a pedir nada. Un campo que cambia cifras y no entra en la
 * clave serviría cifras viejas, así que la lista se arma por exclusión: lo que no está en `DOCUMENTO_FUERA` ni en
 * `BLOQUE_FUERA` entra, y un campo nuevo del documento cambia la clave hasta que se decida aquí.
 *
 * Qué entra y dónde lo lee el motor:
 * - del documento: `bases`, `cortes`, `minimo_casos`, `proteccion`, `mostrar_casos`, `agrupaciones`, `escalas`,
 *   `territorio`, `rotulos` y `excluidas` (`.tablero_cache_parte_documento`);
 * - de la página guardada del bloque: `filtro` y `base_datos` (`.tablero_filtro_pagina_de`);
 * - del bloque guardado: `id`, `consulta` entera, del `tipo` solo si es la ficha técnica o un mapa y cuál
 *   (`.tablero_es_ficha`, `.tablero_geo_es_mapa`) y, de `aspecto`, `codigo` (la opción que ubica un mapa de resultado,
 *   `.tablero_geo_cifra`) y `todas_las_bases` (la ficha con todas las bases, `.tablero_resolver_grupo`);
 * - del pedido: la base con que se ve el bloque, la base activa y el corte del lector;
 * - de los demás bloques, solo con protección "estricta": las preguntas que el documento cruza
 *   (`fuente$segmentos`, la red entre estados). Con "aviso" un bloque no depende de los otros;
 * - de la ficha técnica con todas las bases: las bases que nombra el documento (`.tablero_ficha_bases`).
 *
 * Archivo puro: lo prueba `useResultados.clavePorBloque.test.tsx`, un caso por campo.
 */

import { TIPOS_MAPA } from "../modelo/composiciones";
import type { Bloque, Consulta, Pagina, Tablero } from "../modelo/tipos";

/** Del documento, lo que el motor no lee al calcular (`.TABLERO_CLAVE_DOCUMENTO_FUERA`). */
export const DOCUMENTO_FUERA: readonly (keyof Tablero)[] = ["schema", "revision", "identidad", "tema", "paletas", "paginas", "vistas", "recorridos"];
/** Del bloque, lo que el motor no lee (`.TABLERO_CLAVE_BLOQUE_FUERA`); de `aspecto`, lo único que sí. */
export const BLOQUE_FUERA: readonly (keyof Bloque)[] = ["posicion", "aspecto", "interaccion", "animacion"];
export const ASPECTO_DENTRO: readonly string[] = ["codigo", "todas_las_bases"];

const esMapa = (tipo: string): boolean => (TIPOS_MAPA as readonly string[]).includes(tipo);
const esFichaTecnica = (tipo: string): boolean => tipo === "ficha_tecnica";

/** Texto estable de un valor: las claves de cada objeto en orden, para que dos documentos iguales firmen igual. */
export function estable(valor: unknown): string {
  return JSON.stringify(valor, (_clave, v: unknown) => {
    if (v === null || typeof v !== "object" || Array.isArray(v)) return v;
    const ordenado: Record<string, unknown> = {};
    for (const k of Object.keys(v).sort()) ordenado[k] = (v as Record<string, unknown>)[k];
    return ordenado;
  });
}

/** djb2 en dos mitades de 32 bits: corta y suficiente para distinguir documentos de una misma sesión. */
function resumen(texto: string): string {
  let a = 5381;
  let b = 52711;
  for (let i = 0; i < texto.length; i += 1) {
    const c = texto.charCodeAt(i);
    a = ((a << 5) + a + c) | 0;
    b = ((b << 5) + b + (c ^ 0x5f)) | 0;
  }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${texto.length.toString(36)}`;
}

/**
 * Las preguntas que cruza cada bloque del documento. Con protección estricta el motor arma con ellas la red entre
 * estados, y la cifra de un bloque depende de los cruces de los demás. Es un conjunto más ancho que el del motor
 * (lleva la medida y el mapa de todo bloque con consulta): cambia de más, nunca de menos.
 */
function crucesDelDocumento(t: Tablero): string[] {
  const salida = new Set<string>();
  for (const p of t.paginas) {
    for (const b of p.bloques) {
      const c = b.consulta;
      if (!c) continue;
      salida.add(estable([p.base_datos, c.base_datos, esMapa(b.tipo) ? b.tipo : null, c.medida, c.variables, c.cruce, c.salto ?? null, c.comparar_bases ?? null]));
    }
  }
  return [...salida].sort();
}

/** Las bases que nombra el documento: de ellas sale la ficha técnica con todas las bases. */
function basesNombradas(t: Tablero): string[] {
  const salida = new Set<string>();
  if (t.bases.predeterminada) salida.add(t.bases.predeterminada);
  for (const p of t.paginas) {
    if (p.base_datos) salida.add(p.base_datos);
    for (const b of p.bloques) {
      if (b.consulta?.base_datos) salida.add(b.consulta.base_datos);
      for (const otra of b.consulta?.comparar_bases ?? []) salida.add(otra.base_datos);
    }
  }
  return [...salida].sort();
}

const FIRMAS = new WeakMap<Tablero, string>();

/**
 * Firma de lo que el documento guardado declara para el cálculo de cualquier bloque. No lleva páginas ni bloques: lo
 * propio de cada bloque va en su parte (`parteDeBloque`). Se calcula una vez por documento.
 */
export function firmaDeCalculo(guardado: Tablero | null): string {
  if (!guardado) return "0";
  const hecha = FIRMAS.get(guardado);
  if (hecha !== undefined) return hecha;
  const fuera = new Set<string>(DOCUMENTO_FUERA);
  const parte: Record<string, unknown> = {};
  for (const [clave, valor] of Object.entries(guardado)) if (!fuera.has(clave)) parte[clave] = valor;
  if (guardado.proteccion === "estricta") parte["~cruces"] = crucesDelDocumento(guardado);
  const firma = resumen(estable(parte));
  FIRMAS.set(guardado, firma);
  return firma;
}

/** Del bloque, lo que decide sus cifras. Entre barras, ranking o dona el cálculo es el mismo: el tipo no cuenta. */
function calculoDelBloque(b: Bloque): Record<string, unknown> {
  const fuera = new Set<string>(BLOQUE_FUERA);
  const parte: Record<string, unknown> = {};
  for (const [clave, valor] of Object.entries(b)) if (!fuera.has(clave)) parte[clave] = valor;
  parte.tipo = esMapa(b.tipo) || esFichaTecnica(b.tipo) ? b.tipo : "otro";
  const aspecto: Record<string, unknown> = {};
  for (const k of ASPECTO_DENTRO) if (b.aspecto[k] !== undefined) aspecto[k] = b.aspecto[k];
  parte.aspecto = aspecto;
  return parte;
}

/**
 * Un bloque guardado que el motor calcula igual por su id que como consulta suelta: ni mapa ni ficha (los resuelve
 * otro camino con el documento) y en una página sin filtro fijo (el motor lo suma por su cuenta y lo pone antes que
 * el del bloque). Su clave es la de la consulta suelta, así el resultado pedido antes de guardar sirve después.
 */
export function calculaIgualSuelto(b: Pick<Bloque, "tipo" | "consulta">, paginaGuardada: Pick<Pagina, "filtro">): boolean {
  return b.consulta !== null && !esMapa(b.tipo) && !esFichaTecnica(b.tipo) && paginaGuardada.filtro === null;
}

/** La consulta como viaja suelta, con la base que hereda escrita: el motor no conoce la página de una consulta suelta. */
export function consultaSuelta(consulta: Consulta, base: string | null): Consulta {
  return base && !consulta.base_datos && !(consulta.comparar_bases ?? []).length ? { ...consulta, base_datos: base } : consulta;
}

/**
 * La parte de la clave de un bloque guardado que se pide por su id: su página guardada, lo que decide sus cifras y la
 * base con que se ve. La ficha técnica suma las bases que nombra el documento.
 */
export function parteDeBloque(guardado: Tablero, paginaGuardada: Pagina, bloqueGuardado: Bloque, base: string | null): string {
  return estable([
    paginaGuardada.filtro,
    paginaGuardada.base_datos,
    calculoDelBloque(bloqueGuardado),
    base,
    esFichaTecnica(bloqueGuardado.tipo) ? basesNombradas(guardado) : null,
  ]);
}
