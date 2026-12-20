/**
 * Revisión del guion de un recorrido con las prácticas de presentación de datos que usa el equipo. A diferencia de la
 * revisión contra la base (`revisionDeRecorridos.ts`), nada de esto impide publicar: son avisos y sugerencias que el
 * armado muestra junto a la escena y que, cuando hay un arreglo evidente, se aplican con un botón.
 *
 * Solo avisan defectos: lo que el público no va a poder leer o lo que está mal (decisión R8 del 19-12). La herramienta
 * no dicta cómo armar el recorrido: abrir con portada, cerrar con la ficha técnica, poner separadores, escribir un
 * título o no pasar de cierto número de escenas, palabras o gráficos es decisión del analista.
 *
 * - Repetidos: dos escenas seguidas con lo mismo a la vista, o dos escenas con el mismo título, se leen como una sola.
 * - Lo que no se ve: puntos que la escena no alcanza a mostrar; una duración declarada más corta que lo que toma leer la
 *   escena (`tiempoDeLectura.ts`) en la reproducción automática.
 * - Accesibilidad: una imagen lleva texto alternativo (WCAG 1.1.1) y los colores propios de una lista no se confunden
 *   con una visión del color atípica (`legibilidad.ts`). Solo se revisan los colores que el analista eligió: los de la
 *   casa se revisan en sus pruebas.
 *
 * Archivo puro: lo prueba `buenasPracticas.test.ts` y lo consume el armado (`recorridos/revisionDelGuion.ts`).
 */

import { borrarEscena, editarEscena, escenaDelPaso, ponerMovimiento } from "./operacionesDeEscenas";
import { baseDeLectura, paletasDeLectura } from "./bases";
import { NOMBRE_DE_VISION, paresConfundidos } from "./legibilidad";
import { colorGuardado } from "./paletas";
import { puntosALaVista, PUNTOS_A_LA_VISTA, segundosDeLectura } from "./tiempoDeLectura";
import type { ListasDePreguntas, EtiquetasDeCategorias } from "./contratoVista";
import type { Escena, Recorrido, Tablero } from "./tipos";

export const CODIGOS_DE_GUION = ["titular_repetido", "escena_repetida", "puntos_ocultos", "tiempo_corto", "imagen_sin_alt", "colores_confundidos"] as const;
export type CodigoDeGuion = (typeof CODIGOS_DE_GUION)[number];

/** `aviso`: algo que el público no va a poder leer. `sugerencia`: un defecto que se lee, pero confunde (un repetido, un color). */
export type GravedadDeGuion = "aviso" | "sugerencia";

/** Arreglo de un clic: devuelve el documento cambiado; el armado lo aplica con `editarDocumento` (deshacer y guardado). */
export type ArregloDeGuion = { rotulo: string; aplicar: (t: Tablero) => Tablero };

export type AvisoDeGuion = {
  /** Único en la revisión: código y escena (y un detalle cuando una escena puede tener dos del mismo código). */
  id: string;
  codigo: CodigoDeGuion;
  gravedad: GravedadDeGuion;
  /** Escena del aviso; `null` cuando es del recorrido entero. */
  escena: string | null;
  texto: string;
  arreglo: ArregloDeGuion | null;
};

/** Lo que la revisión necesita de la base para revisar los colores; sin esto, esa regla no corre. */
export type DatosDelGuion = {
  listas?: ListasDePreguntas;
  categorias?: EtiquetasDeCategorias;
};

const conDatos = (e: Escena): boolean => e.clase === null && e.encuadre.bloques.length > 0;
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que la escena tiene a la vista, para saber si repite la anterior: también la forma y los grupos de "Ver como". */
const huella = (e: Escena): string => JSON.stringify([e.composicion, e.encuadre.bloques.map((b) => [b.bloque, b.lado, b.filtro, b.forma, b.item, b.tramo, b.comparar_forma ?? null, b.comparar_grupos ?? null]), e.estado]);

function conEscena(t: Tablero, recorrido: string, paso: string, cambiar: (e: Escena) => Escena): Tablero {
  return editarEscena(t, recorrido, paso, cambiar).documento;
}

/** Pares de colores propios que se confunden, en las listas de las preguntas que la escena muestra. */
function coloresDeLaEscena(t: Tablero, e: Escena, datos: DatosDelGuion): string[] {
  if (!datos.listas) return [];
  const textos: string[] = [];
  const vistos = new Set<string>();
  for (const entrada of e.encuadre.bloques) {
    const pagina = t.paginas.find((p) => p.bloques.some((b) => b.id === entrada.bloque));
    const bloque = pagina?.bloques.find((b) => b.id === entrada.bloque);
    if (!pagina || !bloque) continue;
    const base = baseDeLectura(t, pagina, bloque);
    const paletas = paletasDeLectura(t, base);
    for (const variable of bloque.consulta?.variables ?? []) {
      const lista = datos.listas[variable];
      if (!lista || vistos.has(`${base}:${lista.lista}`)) continue;
      vistos.add(`${base}:${lista.lista}`);
      const guardados = paletas[lista.lista] ?? {};
      // Solo los colores que eligió el analista, en el orden de la lista. Dos opciones vecinas en una lista ordenada
      // pueden parecerse: su orden las distingue.
      const elegidos = lista.opciones.map((codigo, i) => ({ codigo, i, hex: colorGuardado(guardados[codigo])?.hex ?? null })).filter((x): x is { codigo: string; i: number; hex: string } => x.hex !== null);
      if (elegidos.length < 2) continue;
      const etiqueta = (codigo: string) => datos.categorias?.[variable]?.[codigo] ?? codigo;
      for (const par of paresConfundidos(elegidos.map((x) => x.hex))) {
        const a = elegidos.filter((x) => x.hex.toLowerCase() === par.a);
        const b = elegidos.filter((x) => x.hex.toLowerCase() === par.b);
        const lejos = a.some((x) => b.some((y) => Math.abs(x.i - y.i) > 1 || !(lista.escala || lista.ordinal)));
        if (!a.length || !b.length || !lejos) continue;
        textos.push(`Los colores de "${etiqueta(a[0].codigo)}" y "${etiqueta(b[0].codigo)}" se confunden con ${NOMBRE_DE_VISION[par.vision]}: quien la tiene no los distingue en el gráfico.`);
      }
    }
  }
  return textos;
}

/** Avisos del guion de un recorrido, en el orden de las escenas; los del recorrido entero van primero. */
export function revisarGuion(t: Tablero, r: Recorrido, datos: DatosDelGuion = {}): AvisoDeGuion[] {
  const escenas = r.pasos.map((p) => escenaDelPaso(t, r, p));
  const avisos: AvisoDeGuion[] = [];
  const del = (codigo: CodigoDeGuion, gravedad: GravedadDeGuion, escena: string | null, texto: string, arreglo: ArregloDeGuion | null = null, detalle = "") =>
    avisos.push({ id: [codigo, escena ?? "recorrido", detalle].filter(Boolean).join(":"), codigo, gravedad, escena, texto, arreglo });

  // --- Escena por escena -------------------------------------------------------------------------------------------
  const titulares = new Map<string, number>();
  escenas.forEach((e, i) => {
    const titular = e.titular.trim();
    const previa = escenas[i - 1];
    if (e.clase === null && titular) {
      const igual = titulares.get(titular.toLocaleLowerCase("es"));
      if (igual !== undefined) del("titular_repetido", "sugerencia", e.id, `El título repite el de la escena ${igual + 1}: dos escenas con el mismo título parecen la misma.`);
      else titulares.set(titular.toLocaleLowerCase("es"), i);
    }
    if (previa && conDatos(e) && conDatos(previa) && huella(e) === huella(previa)) {
      del("escena_repetida", "sugerencia", e.id, `La escena muestra lo mismo que la escena ${i}: el mismo gráfico con los mismos filtros.`, {
        rotulo: "Borrar esta escena",
        aplicar: (doc) => borrarEscena(doc, r.id, e.id).documento,
      });
    }
    const puntos = puntosALaVista(e);
    const ocultos = e.puntos.filter((p) => p.trim()).length - puntos.length;
    if (puntos.length && ocultos > 0) {
      del("puntos_ocultos", "aviso", e.id, `La escena tiene ${e.puntos.filter((p) => p.trim()).length} puntos y muestra solo ${PUNTOS_A_LA_VISTA}: ${plural(ocultos, "punto no se ve", "puntos no se ven")}.`);
    }
    const lectura = segundosDeLectura(e);
    const declarados = e.movimiento.segundos;
    // Un segundo de diferencia no se nota: se avisa desde dos.
    if (declarados !== null && lectura - declarados >= 2) {
      const pedidos = Math.min(120, lectura);
      del("tiempo_corto", "sugerencia", e.id, `En la reproducción automática la escena dura ${declarados} s y leerla toma unos ${lectura} s.`, {
        rotulo: `Dejar ${pedidos} s`,
        aplicar: (doc) => conEscena(doc, r.id, e.id, (x) => ponerMovimiento(x, { segundos: pedidos })),
      });
    }
    e.elementos.forEach((el) => {
      if (el.tipo === "imagen" && !el.alt.trim()) {
        del("imagen_sin_alt", "aviso", e.id, "Una imagen no tiene texto alternativo: quien usa un lector de pantalla no sabe qué muestra.", null, el.id);
      }
    });
    coloresDeLaEscena(t, e, datos).forEach((texto, k) => del("colores_confundidos", "sugerencia", e.id, texto, null, String(k + 1)));
  });
  return avisos;
}

/** Avisos de una escena. */
export const avisosDeLaEscena = (avisos: readonly AvisoDeGuion[], escena: string): AvisoDeGuion[] => avisos.filter((a) => a.escena === escena);

/** "2 avisos y 5 sugerencias", "1 sugerencia", "" sin nada. */
export function cuentaDelGuion(avisos: readonly AvisoDeGuion[]): string {
  const a = avisos.filter((x) => x.gravedad === "aviso").length;
  const s = avisos.length - a;
  return [a ? plural(a, "aviso", "avisos") : null, s ? plural(s, "sugerencia", "sugerencias") : null].filter(Boolean).join(" y ");
}
