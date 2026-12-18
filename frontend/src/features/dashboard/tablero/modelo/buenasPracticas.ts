/**
 * Revisión del guion de un recorrido con las prácticas de presentación de datos que usa el equipo. A diferencia de la
 * revisión contra la base (`revisionDeRecorridos.ts`), nada de esto impide publicar: son avisos y sugerencias que el
 * armado muestra junto a la escena y que, cuando hay un arreglo evidente, se aplican con un botón.
 *
 * Las reglas y de dónde salen:
 *
 * - Estructura: el recorrido abre con una portada y cierra con la ficha técnica (de qué base salen las cifras); pasadas
 *   20 escenas con datos conviene partirlo; una racha de más de 7 escenas con datos sin separador pierde el hilo
 *   (un separador cada 5 a 7 escenas marca cada tema).
 * - Una idea por escena: un titular de hasta 15 palabras (se lee de un vistazo), hasta 4 puntos de hasta 20 palabras,
 *   hasta 70 palabras en pantalla, hasta 3 anotaciones sobre el gráfico y menos de 4 gráficos a la vez sin uno principal.
 * - Ritmo: dos escenas seguidas con lo mismo a la vista, o con el mismo titular, se leen como una sola; una duración
 *   declarada más corta que lo que toma leer la escena (`tiempoDeLectura.ts`) no deja leerla.
 * - Accesibilidad: una imagen lleva texto alternativo (WCAG 1.1.1) y los colores propios de una lista no se confunden
 *   con una visión del color atípica (`legibilidad.ts`). Solo se revisan los colores que el analista eligió: los de la
 *   casa se revisan en sus pruebas.
 *
 * Archivo puro: lo prueba `buenasPracticas.test.ts` y lo consume el armado (`recorridos/revisionDelGuion.ts`).
 */

import { borrarEscena, editarEscena, escenaDelPaso, escenaEnBlanco, insertarEscena, ponerMovimiento } from "./operacionesDeEscenas";
import { moverLamina } from "./operacionesDeRecorridos";
import { baseDeLectura } from "./bases";
import { NOMBRE_DE_VISION, paresConfundidos } from "./legibilidad";
import { colorGuardado } from "./paletas";
import { palabras, palabrasEnPantalla, puntosALaVista, PUNTOS_A_LA_VISTA, segundosDeLectura } from "./tiempoDeLectura";
import type { ListasDePreguntas, EtiquetasDeCategorias } from "./contratoVista";
import type { Escena, Recorrido, Tablero } from "./tipos";

export const CODIGOS_DE_GUION = [
  "sin_portada",
  "sin_cierre",
  "recorrido_largo",
  "sin_separadores",
  "titular_repetido",
  "escena_repetida",
  "sin_titular",
  "titular_largo",
  "puntos_ocultos",
  "punto_largo",
  "mucho_texto",
  "tiempo_corto",
  "imagen_sin_alt",
  "muchas_anotaciones",
  "muchos_graficos",
  "colores_confundidos",
] as const;
export type CodigoDeGuion = (typeof CODIGOS_DE_GUION)[number];

/** `aviso`: algo que el público no va a poder leer o que falta. `sugerencia`: una práctica que mejora el recorrido. */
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

export const LIMITES = {
  escenasConDatos: 20,
  seguidasSinSeparador: 7,
  palabrasDelTitular: 15,
  palabrasDelPunto: 20,
  palabrasEnPantalla: 70,
  anotaciones: 3,
  graficos: 4,
} as const;

const DE_APERTURA: ReadonlySet<string> = new Set(["portada", "separador", "cierre", "metodologia"]);
const conDatos = (e: Escena): boolean => e.clase === null && e.encuadre.bloques.length > 0;
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que la escena tiene a la vista, para saber si repite la anterior: también la forma y los grupos de "Ver como". */
const huella = (e: Escena): string => JSON.stringify([e.composicion, e.encuadre.bloques.map((b) => [b.bloque, b.lado, b.filtro, b.forma, b.item, b.tramo, b.comparar_forma ?? null, b.comparar_grupos ?? null]), e.estado]);

function conEscena(t: Tablero, recorrido: string, paso: string, cambiar: (e: Escena) => Escena): Tablero {
  return editarEscena(t, recorrido, paso, cambiar).documento;
}

function insertarAlInicio(t: Tablero, recorrido: string, e: Escena): Tablero {
  const r = insertarEscena(t, recorrido, e);
  return moverLamina(r.documento, recorrido, r.id, 0);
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
    const paletas = t.paletas[base] ?? {};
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

  // --- Estructura del recorrido ----------------------------------------------------------------------------------
  const contenido = escenas.filter((e) => !DE_APERTURA.has(e.clase ?? ""));
  if (escenas.length >= 3 && escenas[0].clase !== "portada") {
    del("sin_portada", "sugerencia", null, "El recorrido no abre con una portada: el público ve el primer dato sin saber de qué estudio se trata.", {
      rotulo: "Agregar una portada",
      aplicar: (doc) => insertarAlInicio(doc, r.id, escenaEnBlanco("", { clase: "portada", titular: doc.identidad.titulo })),
    });
  }
  const ultima = escenas[escenas.length - 1];
  if (escenas.length >= 3 && ultima && ultima.clase !== "cierre" && ultima.clase !== "metodologia") {
    del("sin_cierre", "sugerencia", null, "El recorrido no termina con la ficha técnica: quien lo ve no sabe de qué muestra salen las cifras.", {
      rotulo: "Agregar la ficha técnica al final",
      aplicar: (doc) => insertarEscena(doc, r.id, escenaEnBlanco("", { clase: "cierre", titular: "Ficha técnica" })).documento,
    });
  }
  const conDatosTotal = escenas.filter(conDatos).length;
  if (conDatosTotal > LIMITES.escenasConDatos) {
    del("recorrido_largo", "sugerencia", null, `El recorrido tiene ${conDatosTotal} escenas con datos. Pasadas ${LIMITES.escenasConDatos}, el público pierde el hilo: conviene partirlo en dos recorridos.`);
  }
  // Rachas de escenas con datos sin un separador entre ellas.
  let desde = -1;
  const cerrarRacha = (hasta: number) => {
    const largo = hasta - desde;
    if (desde >= 0 && largo > LIMITES.seguidasSinSeparador) {
      const medio = desde + Math.floor(largo / 2);
      const antes = escenas[medio - 1]?.id ?? null;
      const pagina = t.paginas.find((p) => p.id === escenas[medio].encuadre.pagina);
      const inicio = desde;
      del("sin_separadores", "sugerencia", null, `Las escenas ${desde + 1} a ${hasta} van seguidas sin separador. Uno cada 5 a 7 escenas marca dónde empieza cada tema.`, {
        rotulo: `Agregar un separador antes de la escena ${medio + 1}`,
        aplicar: (doc) => insertarEscena(doc, r.id, escenaEnBlanco("", { clase: "separador", titular: pagina?.nombre.trim() || "Sección" }), antes).documento,
      }, String(inicio + 1));
    }
    desde = -1;
  };
  escenas.forEach((e, i) => {
    if (e.clase === null) {
      if (desde < 0) desde = i;
    } else {
      cerrarRacha(i);
    }
  });
  cerrarRacha(escenas.length);

  // --- Escena por escena -------------------------------------------------------------------------------------------
  const titulares = new Map<string, number>();
  escenas.forEach((e, i) => {
    const titular = e.titular.trim();
    const previa = escenas[i - 1];
    if (e.clase === null && titular) {
      const igual = titulares.get(titular.toLocaleLowerCase("es"));
      if (igual !== undefined) del("titular_repetido", "sugerencia", e.id, `El titular repite el de la escena ${igual + 1}: dos escenas con el mismo titular parecen la misma.`);
      else titulares.set(titular.toLocaleLowerCase("es"), i);
    }
    if (previa && conDatos(e) && conDatos(previa) && huella(e) === huella(previa)) {
      del("escena_repetida", "sugerencia", e.id, `La escena muestra lo mismo que la escena ${i}: el mismo gráfico con los mismos filtros.`, {
        rotulo: "Borrar esta escena",
        aplicar: (doc) => borrarEscena(doc, r.id, e.id).documento,
      });
    }
    if (conDatos(e) && !titular) {
      del("sin_titular", "aviso", e.id, "La escena no tiene titular: el público no sabe qué mirar en el gráfico.");
    }
    const enTitular = palabras(titular);
    if (enTitular > LIMITES.palabrasDelTitular) {
      del("titular_largo", "sugerencia", e.id, `El titular tiene ${enTitular} palabras. Se lee de un vistazo hasta unas ${LIMITES.palabrasDelTitular}: el resto puede ir en el apoyo.`);
    }
    const puntos = puntosALaVista(e);
    const ocultos = e.puntos.filter((p) => p.trim()).length - puntos.length;
    if (puntos.length && ocultos > 0) {
      del("puntos_ocultos", "aviso", e.id, `La escena tiene ${e.puntos.filter((p) => p.trim()).length} puntos y muestra solo ${PUNTOS_A_LA_VISTA}: ${plural(ocultos, "punto no se ve", "puntos no se ven")}.`);
    }
    puntos.forEach((p, k) => {
      const n = palabras(p);
      if (n > LIMITES.palabrasDelPunto) del("punto_largo", "sugerencia", e.id, `El punto ${k + 1} tiene ${n} palabras: un punto se lee mejor en una o dos líneas.`, null, String(k + 1));
    });
    const enPantalla = palabrasEnPantalla(e);
    if (enPantalla > LIMITES.palabrasEnPantalla) {
      del("mucho_texto", "sugerencia", e.id, `La escena pone ${enPantalla} palabras en pantalla. Pasadas ${LIMITES.palabrasEnPantalla}, el público lee en vez de mirar el gráfico: el resto puede ir a la nota del expositor y decirse en voz alta.`);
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
    const anotaciones = e.elementos.filter((el) => el.tipo === "anotacion").length;
    if (anotaciones > LIMITES.anotaciones) {
      del("muchas_anotaciones", "sugerencia", e.id, `La escena tiene ${anotaciones} anotaciones sobre el gráfico. Más de ${LIMITES.anotaciones} compiten entre sí: deja las que llevan la idea.`);
    }
    const graficos = new Set(e.encuadre.bloques.map((b) => b.bloque)).size;
    // Una composición con principal ya dice qué mirar; la rejilla y la página entera, no.
    if (graficos >= LIMITES.graficos && (e.composicion === "cuatro-rejilla" || e.composicion === "pagina")) {
      del("muchos_graficos", "sugerencia", e.id, `La escena muestra ${plural(graficos, "gráfico", "gráficos")} a la vez. El público mira uno por vez: conviene partirla o dejar uno como principal.`);
    }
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
