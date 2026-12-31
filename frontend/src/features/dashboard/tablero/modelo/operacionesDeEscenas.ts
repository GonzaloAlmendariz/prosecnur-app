/**
 * Edición de las escenas de un recorrido (contrato de escenas, secciones 1.2 a 1.9; prototipo aprobado,
 * `tmp/revamp-recorridos/js/armar.js`). El editor de Recorridos edita la ESCENA, no la lámina:
 *
 * - `escenaDelPaso` da la escena de un paso (la que guarda el motor o, en un paso nuevo, la que se guardaría).
 * - `editarEscena` aplica un cambio a esa escena, la deja coherente (`recomponer`) y la vuelve a escribir en el
 *   paso con `pasoDeEscena`, que conserva la escena entera: nada de lo que la lámina no dibuja se pierde.
 * - Lo que el motor rechazaría no se arma: si la escena editada no pasa `validarEscena` y la de antes sí, el
 *   documento queda como estaba y se devuelve la causa.
 *
 * Las funciones de escena (`ponerComposicion`, `alternarBloque`...) son puras sobre una `Escena`; las del guion y
 * de los gráficos propios, sobre el documento. Sin React: las prueba `operacionesDeEscenas.test.ts`.
 */

import {
  ENTRADAS_POR_COMPOSICION,
  MAX_ELEMENTOS,
  MAX_ENTRADAS,
  TIPOS_SIN_DATOS,
  esComposicionConDivision,
  type ClaseDeEscena,
  type Composicion,
  type Figura,
} from "./composiciones";
import { diferenciasVigentes, escenaDePaso, indiceDeEscenas, pasoDeEscena } from "./escenas";
import { borrarLamina, idDeRecorrido, idsDeRecorridos, insertarLamina, moverLamina, type Azar } from "./operacionesDeRecorridos";
import type {
  Consulta,
  DiferenciasDeEscena,
  ElementoDeEscena,
  EntradaDeEncuadre,
  Escena,
  Filtro,
  GraficoPropio,
  MovimientoDeEscena,
  Paso,
  Recorrido,
  Tablero,
  TipoAnotacion,
  TipoBloque,
} from "./tipos";
import { validarEscena } from "./validarEscena";

// --- Escena de un paso y vuelta al documento ----------------------------------------------

/** La escena de un paso: la que guarda el motor o, en un paso nuevo o editado como lámina, la que se guardaría. */
export function escenaDelPaso(t: Pick<Tablero, "paginas" | "recorridos">, recorrido: Pick<Recorrido, "id" | "graficos">, paso: Paso): Escena {
  return escenaDePaso(paso, { indice: indiceDeEscenas(t.paginas, [recorrido]), paginas: new Set(t.paginas.map((p) => p.id)), recorrido: recorrido.id });
}

/** El paso que guarda la escena entera (y lo que la vista de láminas dibuja de ella). */
export function pasoConEscena(t: Pick<Tablero, "paginas" | "recorridos">, e: Escena): Paso {
  return pasoDeEscena(e, indiceDeEscenas(t.paginas, t.recorridos));
}

/** Escena con todas sus claves; `cambios` completa o reemplaza las de partida. */
export function escenaEnBlanco(id: string, cambios: Partial<Escena> = {}): Escena {
  return {
    id,
    clase: null,
    encuadre: { pagina: null, bloques: [], principal: null },
    composicion: null,
    division: null,
    antetitulo: "",
    titular: "",
    subtitulo: "",
    apoyo: "",
    puntos: [],
    alinear: null,
    lectura: "",
    elementos: [],
    estado: { filtro: [], resaltada: null, comparar: null, diferencias: null },
    movimiento: { llegada: null, por_partes: null, segundos: null },
    saltar_sin_cifra: false,
    nota: "",
    ...cambios,
  };
}

export const entradaDe = (bloque: string, extra: Partial<EntradaDeEncuadre> = {}): EntradaDeEncuadre => ({
  bloque,
  lado: null,
  filtro: [],
  forma: null,
  item: null,
  tramo: null,
  comparar_forma: null,
  comparar_grupos: null,
  ...extra,
});

// --- Composición según el número de bloques -------------------------------------------------

/** Reparto de partida de cada número de bloques (diseño, "Composición según cuántos gráficos"). */
export function composicionDePartida(n: number, conPagina: boolean): Composicion | null {
  if (n === 1) return "uno-texto";
  if (n === 2) return "dos-lado";
  if (n === 3) return "tres-principal";
  if (n === 4) return "cuatro-rejilla";
  return conPagina ? "pagina" : null;
}

const POR_NUMERO: Readonly<Record<number, readonly Composicion[]>> = {
  1: ["uno-texto", "uno-ancho"],
  2: ["dos-lado", "dos-sobre", "dos-principal"],
  3: ["tres-principal", "tres-fila"],
  4: ["cuatro-rejilla", "cuatro-principal"],
};

/** Bloques distintos del encuadre (una comparación del mismo bloque cuenta uno). */
export const bloquesDistintos = (e: Pick<Escena, "encuadre">): string[] => [...new Set(e.encuadre.bloques.map((x) => x.bloque))];

/**
 * Composiciones que se ofrecen a la escena: las del número de bloques distintos y la vista general si la escena tiene
 * página y ningún gráfico propio (la vista general solo dibuja bloques de la página).
 *
 * La composición "Comparación" ya no se ofrece (decisión R7 del 19-12): dos gráficos lado a lado son un reparto y
 * cada uno puede llevar su filtro (`ponerFiltroDeGrafico`). El documento la sigue guardando como `comparacion`
 * cuando los dos gráficos lado a lado llevan filtro propio o son el mismo bloque, y el panel la muestra en el lugar de
 * "Dos lado a lado", con ese nombre.
 */
export function composicionesPara(e: Pick<Escena, "encuadre" | "clase" | "composicion">, esPropio: (id: string) => boolean): Composicion[] {
  if (e.clase) return [];
  const distintos = bloquesDistintos(e);
  const conPagina = e.encuadre.pagina !== null && !distintos.some(esPropio);
  const propias = POR_NUMERO[distintos.length] ?? [];
  const delNumero = e.composicion !== "comparacion" ? propias : distintos.length === 2 ? propias.map((k) => (k === "dos-lado" ? "comparacion" : k)) : ["comparacion" as const, ...propias];
  return [...delNumero, ...(conPagina ? (["pagina"] as const) : [])];
}

/**
 * Nombre de cada composición, por la forma de su reparto (propuesta de Recorridos del 19-12): dice cuántos gráficos y
 * cómo se reparten, nunca un propósito ("Comparación") ni una jerarquía ("Principal y secundario").
 */
export const NOMBRES_DE_COMPOSICION: Readonly<Record<Composicion, string>> = {
  "uno-texto": "Uno con texto al lado",
  "uno-ancho": "Uno a todo el ancho",
  "dos-lado": "Dos lado a lado",
  "dos-sobre": "Dos en columna",
  "dos-principal": "Uno grande y uno chico",
  "tres-principal": "Uno grande y dos",
  "tres-fila": "Tres en fila",
  "cuatro-rejilla": "Dos por dos",
  "cuatro-principal": "Uno grande y tres",
  pagina: "Página completa",
  // Dos gráficos lado a lado con un filtro cada uno (o el mismo gráfico dos veces): se ve y se nombra como el reparto.
  comparacion: "Dos lado a lado",
};

/** Nombre de cada clase de escena sin bloques. */
export const NOMBRES_DE_CLASE: Readonly<Record<ClaseDeEscena, string>> = {
  portada: "Portada",
  separador: "Separador",
  texto: "Texto",
  imagen: "Imagen",
  metodologia: "Ficha técnica",
  cierre: "Cierre con ficha técnica",
};

export const nombreDeEscena = (e: Pick<Escena, "clase" | "composicion">): string =>
  e.clase ? NOMBRES_DE_CLASE[e.clase] : e.composicion ? NOMBRES_DE_COMPOSICION[e.composicion] : "Escena";

// --- Coherencia ---------------------------------------------------------------------------

const anclado = (el: ElementoDeEscena): el is Extract<ElementoDeEscena, { tipo: "cifra" | "anotacion" }> => el.tipo === "cifra" || el.tipo === "anotacion";

/**
 * Deja la escena coherente tras un cambio (prototipo, `normalizar`): una escena de clase no lleva bloques; la
 * composición corresponde al número de bloques; la comparación lleva sus dos lados y las demás ninguno ni filtro
 * por bloque; el principal está en el encuadre; ningún elemento apunta a un bloque que ya no está; la división
 * solo queda donde se usa. Lo que esto no arregla (un filtro sin declarar, más de doce elementos) lo dice
 * `validarEscena`.
 */
export function recomponer(e: Escena): Escena {
  if (e.clase !== null) {
    return {
      ...e,
      encuadre: { pagina: e.encuadre.pagina, bloques: [], principal: null },
      composicion: null,
      division: null,
      elementos: e.elementos.filter((el) => !anclado(el)),
      estado: e.estado.diferencias === null ? e.estado : { ...e.estado, diferencias: null },
    };
  }
  let bloques = e.encuadre.bloques;
  let composicion = e.composicion;
  const pagina = e.encuadre.pagina;
  const esComparacion = composicion === "comparacion" && bloques.length === 2 && bloques.some((x) => x.lado === "a") && bloques.some((x) => x.lado === "b");
  if (!esComparacion) {
    // Fuera de una comparación: sin lados, sin filtro por bloque y cada bloque una vez.
    const vistos = new Set<string>();
    bloques = bloques.filter((x) => (vistos.has(x.bloque) ? false : (vistos.add(x.bloque), true))).map((x) => (x.lado === null && !x.filtro.length ? x : { ...x, lado: null, filtro: [] }));
    if (composicion === "comparacion") composicion = null;
  }
  const n = bloques.length;
  if (composicion === "pagina" && pagina === null) composicion = null;
  if (composicion !== null && composicion !== "pagina" && ENTRADAS_POR_COMPOSICION[composicion] !== n) composicion = null;
  if (composicion === null) composicion = composicionDePartida(n, pagina !== null);
  if (composicion === null) {
    // Sin bloques ni página: una escena de texto.
    return recomponer({ ...e, clase: "texto", encuadre: { pagina: null, bloques: [], principal: null } });
  }
  const principal = e.encuadre.principal !== null && bloques.some((x) => x.bloque === e.encuadre.principal) ? e.encuadre.principal : null;
  const comparacion = composicion === "comparacion";
  const elementos = e.elementos.flatMap((el): ElementoDeEscena[] => {
    if (!anclado(el)) return [el];
    if (comparacion) {
      const lado = bloques.some((x) => x.bloque === el.bloque && x.lado === el.lado) ? el.lado : (bloques.find((x) => x.bloque === el.bloque)?.lado ?? null);
      return lado === null ? [] : [{ ...el, lado }];
    }
    return bloques.some((x) => x.bloque === el.bloque) ? [el.lado === null ? el : { ...el, lado: null }] : [];
  });
  const encuadre = { pagina, bloques, principal };
  // La tarjeta de diferencias se suelta si su bloque o su lado ya no está en el encuadre (contrato E3, 21.5).
  const diferencias = diferenciasVigentes({ clase: null, composicion, encuadre, estado: e.estado });
  return {
    ...e,
    encuadre,
    composicion,
    division: esComposicionConDivision(composicion) ? e.division : null,
    elementos,
    estado: diferencias === e.estado.diferencias ? e.estado : { ...e.estado, diferencias },
  };
}

// --- Encuadre -----------------------------------------------------------------------------

/**
 * Encender o apagar un bloque de la página en el encuadre. Fuera de la vista general, el quinto bloque no entra:
 * vuelve como `pedido` para ofrecer la vista general (prototipo, "Una escena compone hasta cuatro gráficos").
 * El último bloque no se apaga fuera de la vista general (la escena quedaría sin evidencia).
 */
export function alternarBloque(e: Escena, bloque: string): { escena: Escena; pedido: string | null } {
  const esta = e.encuadre.bloques.some((x) => x.bloque === bloque);
  const general = e.composicion === "pagina";
  if (esta) {
    if (!general && bloquesDistintos(e).length < 2) return { escena: e, pedido: null };
    return { escena: recomponer({ ...e, encuadre: { ...e.encuadre, bloques: e.encuadre.bloques.filter((x) => x.bloque !== bloque) } }), pedido: null };
  }
  if (!general && bloquesDistintos(e).length >= MAX_ENTRADAS) return { escena: e, pedido: bloque };
  const bloques = [...e.encuadre.bloques, entradaDe(bloque)];
  // Sumar un bloque a una comparación la deshace: pasa a la composición de su número.
  return { escena: recomponer({ ...e, composicion: general ? "pagina" : null, encuadre: { ...e.encuadre, bloques } }), pedido: null };
}

/** La vista general de la página con los bloques encendidos más `extra` (el quinto que se pidió). */
export function usarVistaGeneral(e: Escena, extra: string | null, esPropio: (id: string) => boolean): Escena {
  const dePagina = bloquesDistintos(e).filter((id) => !esPropio(id));
  const ids = extra && !dePagina.includes(extra) ? [...dePagina, extra] : dePagina;
  return recomponer({ ...e, composicion: "pagina", division: null, encuadre: { pagina: e.encuadre.pagina, bloques: ids.map((id) => entradaDe(id)), principal: null } });
}

/**
 * Otra página para el encuadre, o ninguna (`null`, escena de clase). Los gráficos propios siguen; los bloques de la
 * página anterior salen y entra `primero` (el primer bloque con datos de la página nueva).
 */
export function ponerPagina(e: Escena, pagina: string | null, primero: string | null, esPropio: (id: string) => boolean): Escena {
  const propios = e.encuadre.bloques.filter((x) => esPropio(x.bloque));
  if (pagina === null) {
    if (propios.length) return recomponer({ ...e, clase: null, encuadre: { pagina: null, bloques: propios, principal: e.encuadre.principal }, composicion: null });
    return recomponer({ ...e, clase: e.clase ?? "texto", encuadre: { pagina: null, bloques: [], principal: null } });
  }
  const bloques = propios.length ? propios : primero ? [entradaDe(primero)] : [];
  return recomponer({ ...e, clase: null, composicion: bloques.length ? null : "pagina", encuadre: { pagina, bloques, principal: null } });
}

export function ponerPrincipal(e: Escena, principal: string | null): Escena {
  return recomponer({ ...e, encuadre: { ...e.encuadre, principal } });
}

/** Cambia la forma, el ítem o el tramo de una entrada (por bloque y lado). */
export function cambiarEntrada(e: Escena, bloque: string, lado: "a" | "b" | null, cambios: Partial<Pick<EntradaDeEncuadre, "forma" | "item" | "tramo" | "filtro">>): Escena {
  return recomponer({
    ...e,
    encuadre: { ...e.encuadre, bloques: e.encuadre.bloques.map((x) => (x.bloque === bloque && x.lado === lado ? { ...x, ...cambios } : x)) },
  });
}

/** Quita un bloque del encuadre (todas sus entradas). */
export function quitarBloque(e: Escena, bloque: string): Escena {
  return recomponer({ ...e, encuadre: { ...e.encuadre, bloques: e.encuadre.bloques.filter((x) => x.bloque !== bloque) } });
}

// --- Composición --------------------------------------------------------------------------

/**
 * Cambia la composición. A una comparación: el mismo bloque en los dos lados (si hay uno) o los dos bloques, con
 * el filtro de cada lado (`lados`, si se dan y los lados no tenían uno). Desde una comparación: cada bloque una vez,
 * sin lados ni filtros por bloque. A una clase: la escena deja sus bloques.
 */
export function ponerComposicion(e: Escena, c: Composicion, lados: readonly [Filtro[], Filtro[]] | null = null): Escena {
  if (c === "comparacion") {
    const ids = bloquesDistintos(e);
    if (!ids.length || ids.length > 2) return e;
    const previa = e.composicion === "comparacion" ? e.encuadre.bloques : [];
    const filtroDe = (lado: "a" | "b", i: 0 | 1): Filtro[] => previa.find((x) => x.lado === lado)?.filtro ?? (lados ? [...lados[i]] : []);
    const a = e.encuadre.bloques.find((x) => x.bloque === ids[0]) ?? entradaDe(ids[0]);
    const b = e.encuadre.bloques.find((x) => x.bloque === (ids[1] ?? ids[0])) ?? entradaDe(ids[1] ?? ids[0]);
    const elementos = e.elementos.map((el) => (anclado(el) && el.lado === null ? { ...el, lado: el.bloque === ids[1] ? ("b" as const) : ("a" as const) } : el));
    return recomponer({
      ...e,
      composicion: "comparacion",
      division: null,
      encuadre: { ...e.encuadre, bloques: [{ ...a, lado: "a", filtro: filtroDe("a", 0) }, { ...b, lado: "b", filtro: filtroDe("b", 1) }] },
      elementos,
    });
  }
  return recomponer({ ...e, composicion: c });
}

/** Una escena de clase (portada, separador...) en el lugar de esta: deja sus bloques y su composición. */
export function ponerClase(e: Escena, clase: ClaseDeEscena): Escena {
  return recomponer({ ...e, clase });
}

/** Proporción del gráfico principal (0.3 a 0.75), en las composiciones que la usan. */
export function ponerDivision(e: Escena, division: number | null): Escena {
  if (!esComposicionConDivision(e.composicion)) return e;
  const d = division === null ? null : Math.min(0.75, Math.max(0.3, Math.round(division * 100) / 100));
  return { ...e, division: d };
}

/**
 * Filtro propio de un gráfico de la escena (R7). Solo dos gráficos lado a lado llevan filtro propio: el documento
 * guarda esa escena como `comparacion`, con un lado por gráfico. Sin filtro en ningún lado y con dos gráficos
 * distintos, vuelve a ser "Dos lado a lado" sin lados.
 */
export function ponerFiltroDeGrafico(e: Escena, bloque: string, lado: "a" | "b" | null, filtro: Filtro[]): Escena {
  if (e.composicion === "comparacion" && lado !== null) {
    const con = ponerFiltroDeLado(e, lado, filtro);
    const distintos = bloquesDistintos(con);
    const sinFiltros = con.encuadre.bloques.every((x) => !x.filtro.length);
    return sinFiltros && distintos.length === 2 ? ponerComposicion(con, "dos-lado") : con;
  }
  if (e.composicion !== "dos-lado" || !filtro.length) return e;
  const comoComparacion = ponerComposicion(e, "comparacion");
  const suLado = comoComparacion.encuadre.bloques.find((x) => x.bloque === bloque)?.lado ?? null;
  return suLado ? ponerFiltroDeLado(comoComparacion, suLado, filtro) : e;
}

/** Filtro propio del lado de una comparación (se suma al de la escena y lo reemplaza en la misma pregunta). */
export function ponerFiltroDeLado(e: Escena, lado: "a" | "b", filtro: Filtro[]): Escena {
  if (e.composicion !== "comparacion") return e;
  return { ...e, encuadre: { ...e.encuadre, bloques: e.encuadre.bloques.map((x) => (x.lado === lado ? { ...x, filtro: [...filtro] } : x)) } };
}

/** El bloque de un lado de una comparación (otro bloque de la página o el mismo). */
export function ponerBloqueDeLado(e: Escena, lado: "a" | "b", bloque: string): Escena {
  if (e.composicion !== "comparacion") return e;
  return recomponer({
    ...e,
    encuadre: { ...e.encuadre, bloques: e.encuadre.bloques.map((x) => (x.lado === lado ? { ...entradaDe(bloque), lado, filtro: x.filtro } : x)) },
  });
}

// --- Texto, estado, movimiento y nota ---------------------------------------------------------

export type CambiosDeTexto = Partial<Pick<Escena, "antetitulo" | "titular" | "subtitulo" | "apoyo" | "puntos" | "alinear" | "lectura" | "nota" | "saltar_sin_cifra">>;

export function ponerTexto(e: Escena, cambios: CambiosDeTexto): Escena {
  return { ...e, ...cambios };
}

/** Filtro de la escena: solo filtros declarados (lo comprueba `validarEscena`), hasta dos. */
export function ponerFiltro(e: Escena, filtro: readonly Filtro[]): Escena {
  return { ...e, estado: { ...e.estado, filtro: filtro.slice(0, 2).map((f) => ({ ...f })) } };
}

export function ponerResaltada(e: Escena, resaltada: string | null): Escena {
  return { ...e, estado: { ...e.estado, resaltada } };
}

/** "Comparar por" y la tarjeta de diferencias no van juntos (contrato E3, decisión D1): comparar suelta la tarjeta. */
/**
 * "Comparar por" de la escena. Con otra pregunta (o sin comparar), cada entrada suelta la forma y los grupos guardados:
 * sus códigos eran de la pregunta anterior (contrato comparar-guardar-publicar, 2.5).
 */
export function ponerComparar(e: Escena, comparar: string | null): Escena {
  const otra = comparar !== e.estado.comparar;
  const bloques = otra ? e.encuadre.bloques.map(sinEleccionDeComparar) : e.encuadre.bloques;
  return { ...e, encuadre: bloques === e.encuadre.bloques ? e.encuadre : { ...e.encuadre, bloques }, estado: { ...e.estado, comparar, diferencias: comparar === null ? e.estado.diferencias : null } };
}

/** La entrada sin la forma ni los grupos de comparar guardados. */
export function sinEleccionDeComparar(x: EntradaDeEncuadre): EntradaDeEncuadre {
  return (x.comparar_forma ?? null) === null && (x.comparar_grupos ?? null) === null ? x : { ...x, comparar_forma: null, comparar_grupos: null };
}

/** La tarjeta de diferencias de la escena; suelta "comparar por" (decisión D1). Que su entrada esté en el encuadre lo dice `validarEscena`. */
export function ponerDiferencias(e: Escena, diferencias: DiferenciasDeEscena): Escena {
  return { ...e, estado: { ...e.estado, comparar: null, diferencias: { ...diferencias } } };
}

export function quitarDiferencias(e: Escena): Escena {
  return e.estado.diferencias === null ? e : { ...e, estado: { ...e.estado, diferencias: null } };
}

export function ponerMovimiento(e: Escena, cambios: Partial<MovimientoDeEscena>): Escena {
  const segundos = cambios.segundos === undefined ? e.movimiento.segundos : cambios.segundos === null ? null : Math.min(120, Math.max(2, Math.round(cambios.segundos)));
  return { ...e, movimiento: { ...e.movimiento, ...cambios, segundos } };
}

// --- Elementos ----------------------------------------------------------------------------

// No es `idLibre` (escenas.ts): aquel deja `base` tal cual si está libre y numera desde 2; este siempre numera desde 1 (`x1`, `x2`).
function idDeElemento(e: Escena, base: string): string {
  const usados = new Set(e.elementos.map((el) => el.id));
  let k = 1;
  while (usados.has(`${base}${k}`)) k += 1;
  return `${base}${k}`;
}

export type ElementoNuevo =
  | { tipo: "cifra"; bloque: string; lado: "a" | "b" | null; codigo: string | null; item?: string | null }
  | { tipo: "anotacion"; bloque: string; lado: "a" | "b" | null; ancla: string; ancla_fin?: string | null; estilo?: TipoAnotacion }
  | { tipo: "cita" }
  | { tipo: "imagen"; imagen: string; alt: string }
  | { tipo: "forma"; figura: Figura };

/** Caja de partida de una imagen o una forma: centrada en el área segura, sin tapar el titular. */
const CAJA_DE_IMAGEN = { x: 0.42, y: 0.3, ancho: 0.16, alto: 0.12 };
const CAJA_DE_FORMA: Readonly<Record<Figura, { x: number; y: number; ancho: number; alto: number }>> = {
  rectangulo: { x: 0.35, y: 0.4, ancho: 0.3, alto: 0.25 },
  elipse: { x: 0.4, y: 0.42, ancho: 0.2, alto: 0.18 },
  linea: { x: 0.3, y: 0.55, ancho: 0.4, alto: 0.02 },
  flecha: { x: 0.42, y: 0.52, ancho: 0.12, alto: 0.04 },
};

/** Agrega un elemento a la capa de presentación. Con doce, no entra (tope del motor). */
export function agregarElemento(e: Escena, nuevo: ElementoNuevo): { escena: Escena; id: string | null } {
  if (e.clase !== null && nuevo.tipo !== "imagen" && nuevo.tipo !== "cita" && nuevo.tipo !== "forma") return { escena: e, id: null };
  if (e.elementos.length >= MAX_ELEMENTOS) return { escena: e, id: null };
  const id = idDeElemento(e, `x_${nuevo.tipo}`);
  let el: ElementoDeEscena;
  switch (nuevo.tipo) {
    case "cifra":
      el = { id, tipo: "cifra", bloque: nuevo.bloque, lado: nuevo.lado, codigo: nuevo.codigo, item: nuevo.item ?? null, vista: "numero", texto: "", lugar: null };
      break;
    case "anotacion":
      el = { id, tipo: "anotacion", bloque: nuevo.bloque, lado: nuevo.lado, estilo: nuevo.estilo ?? "llamada", ancla: nuevo.ancla, ancla_fin: nuevo.ancla_fin ?? null, texto: "", dx: 0, dy: 0 };
      break;
    case "cita":
      el = { id, tipo: "cita", texto: "", autor: "", lugar: null };
      break;
    case "imagen":
      el = { id, tipo: "imagen", imagen: nuevo.imagen, alt: nuevo.alt, caja: e.clase === "imagen" ? null : { ...CAJA_DE_IMAGEN } };
      break;
    case "forma":
      el = { id, tipo: "forma", figura: nuevo.figura, color: "acento", caja: { ...CAJA_DE_FORMA[nuevo.figura] } };
      break;
  }
  return { escena: { ...e, elementos: [...e.elementos, el] }, id };
}

type ParcheDe<T extends ElementoDeEscena["tipo"]> = Partial<Omit<Extract<ElementoDeEscena, { tipo: T }>, "id" | "tipo">>;
export type ParcheDeElemento = ParcheDe<"cifra"> | ParcheDe<"anotacion"> | ParcheDe<"cita"> | ParcheDe<"imagen"> | ParcheDe<"forma">;

export function cambiarElemento(e: Escena, id: string, parche: ParcheDeElemento): Escena {
  return { ...e, elementos: e.elementos.map((el) => (el.id === id ? ({ ...el, ...parche } as ElementoDeEscena) : el)) };
}

export function quitarElemento(e: Escena, id: string): Escena {
  return { ...e, elementos: e.elementos.filter((el) => el.id !== id) };
}

// --- Escribir en el documento ---------------------------------------------------------------

const igualJson = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export type ResultadoDeEdicion = { documento: Tablero; causa: string | null };

function conRecorrido(t: Tablero, id: string, cambiar: (r: Recorrido) => Recorrido): Tablero {
  let cambio = false;
  const recorridos = t.recorridos.map((r) => {
    if (r.id !== id) return r;
    const s = cambiar(r);
    if (s !== r) cambio = true;
    return s;
  });
  return cambio ? { ...t, recorridos } : t;
}

/**
 * Aplica un cambio a la escena de un paso (y, si hace falta, a los gráficos propios del recorrido). La escena sale
 * recompuesta y validada como la valida el motor: si no pasa y la de antes sí, el documento no cambia y vuelve la
 * causa. Una escena que ya llegaba inválida del documento se puede seguir editando hasta que pase.
 */
export function editarEscenaCon(
  t: Tablero,
  recorrido: string,
  paso: string,
  cambiar: (e: Escena, r: Recorrido) => { escena: Escena; graficos?: GraficoPropio[] },
): ResultadoDeEdicion {
  const r = t.recorridos.find((x) => x.id === recorrido);
  const p = r?.pasos.find((x) => x.id === paso);
  if (!r || !p) return { documento: t, causa: null };
  const actual = escenaDelPaso(t, r, p);
  const { escena, graficos } = cambiar(actual, r);
  const mismosGraficos = graficos === undefined || igualJson(graficos, r.graficos);
  if (escena === actual && mismosGraficos) return { documento: t, causa: null };
  const nueva = recomponer(escena);
  if (igualJson(nueva, actual) && mismosGraficos) return { documento: t, causa: null };
  const rNuevo: Recorrido = mismosGraficos ? r : { ...r, graficos: graficos ?? r.graficos };
  const tNuevo = mismosGraficos ? t : { ...t, recorridos: t.recorridos.map((x) => (x.id === recorrido ? rNuevo : x)) };
  const error = validarEscena(nueva, tNuevo, rNuevo);
  if (error && !validarEscena(actual, t, r)) return { documento: t, causa: error.mensaje };
  const pasoNuevo = pasoConEscena(tNuevo, nueva);
  return { documento: conRecorrido(tNuevo, recorrido, (x) => ({ ...x, pasos: x.pasos.map((y) => (y.id === paso ? pasoNuevo : y)) })), causa: null };
}

/** `editarEscenaCon` para un cambio que solo toca la escena. */
export function editarEscena(t: Tablero, recorrido: string, paso: string, cambiar: (e: Escena) => Escena): ResultadoDeEdicion {
  return editarEscenaCon(t, recorrido, paso, (e) => ({ escena: cambiar(e) }));
}

// --- Guion ---------------------------------------------------------------------------------

/** El primer bloque con datos de una página (el que entra al elegirla en el encuadre). */
export function primerBloqueConDatos(t: Pick<Tablero, "paginas">, pagina: string | null): string | null {
  const p = t.paginas.find((x) => x.id === pagina);
  const b = p?.bloques.find((x) => x.consulta !== null && !(TIPOS_SIN_DATOS as readonly string[]).includes(x.tipo));
  return b?.id ?? null;
}

/**
 * Lo que el analista elige en el menú "Agregar escena" (decisión I5 del 19-12): una escena con gráficos del tablero
 * (la página y los bloques marcados) o una escena sin gráfico de una clase. Duplicar no pasa por aquí.
 */
export type EleccionDeEscena = { tipo: "graficos"; pagina: string; bloques: readonly string[] } | { tipo: "clase"; clase: ClaseDeEscena };

/**
 * Escena nueva después de `despuesDe` (o al final), con lo elegido: nada se crea con un contenido que el analista no
 * eligió. Con gráficos, el reparto de partida de su número (más de cuatro, la página completa) y el título de
 * los elegidos; sin gráfico, la escena de su clase, sin título.
 */
export function insertarEscenaNueva(
  t: Tablero,
  recorrido: string,
  despuesDe: string | null,
  titularDe: (bloques: readonly string[]) => string,
  eleccion: EleccionDeEscena,
  azar: Azar = Math.random,
): { documento: Tablero; id: string } {
  const id = idDeRecorrido("s", idsDeRecorridos(t), azar);
  let e: Escena;
  if (eleccion.tipo === "clase" || !eleccion.bloques.length) {
    e = recomponer(escenaEnBlanco(id, { clase: eleccion.tipo === "clase" ? eleccion.clase : "texto" }));
  } else {
    const bloques = [...new Set(eleccion.bloques)];
    const general = bloques.length > MAX_ENTRADAS;
    e = recomponer(
      escenaEnBlanco(id, {
        encuadre: { pagina: eleccion.pagina, bloques: bloques.map((b) => entradaDe(b)), principal: null },
        composicion: general ? "pagina" : null,
        titular: titularDe(bloques),
      }),
    );
  }
  return insertarLamina(t, recorrido, pasoConEscena(t, e), despuesDe, azar);
}

/** Inserta una escena ya armada (Grabar escena) al final o después de `despuesDe`. */
export function insertarEscena(t: Tablero, recorrido: string, e: Escena, despuesDe: string | null = null, azar: Azar = Math.random): { documento: Tablero; id: string } {
  const usados = idsDeRecorridos(t);
  const id = e.id && !usados.has(e.id) ? e.id : idDeRecorrido("s", usados, azar);
  return insertarLamina(t, recorrido, pasoConEscena(t, { ...e, id }), despuesDe, azar);
}

/** Copia de la escena entera justo después de ella, con otro id (los de sus elementos son de la escena y siguen). */
export function duplicarEscena(t: Tablero, recorrido: string, id: string, azar: Azar = Math.random): { documento: Tablero; id: string } {
  const r = t.recorridos.find((x) => x.id === recorrido);
  const p = r?.pasos.find((x) => x.id === id);
  if (!r || !p) return { documento: t, id };
  const copia: Escena = JSON.parse(JSON.stringify(escenaDelPaso(t, r, p))) as Escena;
  return insertarEscena(t, recorrido, { ...copia, id: idDeRecorrido("s", idsDeRecorridos(t), azar) }, id, azar);
}

export const moverEscena = moverLamina;

/** Quita la escena y, con ella, los gráficos propios que ya no usa ninguna otra escena del recorrido. */
export function borrarEscena(t: Tablero, recorrido: string, id: string): { documento: Tablero; elegida: string | null } {
  const r = borrarLamina(t, recorrido, id);
  return { documento: sinGraficosHuerfanos(r.documento, recorrido), elegida: r.elegida };
}

// --- Gráficos propios ------------------------------------------------------------------------

/** Ids de bloque de todo el documento: un gráfico propio nuevo no repite ninguno (contrato, 1.9). */
export function idsDeBloques(t: Tablero): Set<string> {
  const usados = idsDeRecorridos(t);
  for (const p of t.paginas) for (const b of p.bloques) usados.add(b.id);
  return usados;
}

/** Los gráficos propios que ninguna escena del recorrido usa se van con la última escena que los mostraba. */
export function sinGraficosHuerfanos(t: Tablero, recorrido: string): Tablero {
  return conRecorrido(t, recorrido, (r) => {
    if (!r.graficos.length) return r;
    const usados = new Set(r.pasos.flatMap((p) => escenaDelPaso(t, r, p).encuadre.bloques.map((x) => x.bloque)));
    const graficos = r.graficos.filter((g) => usados.has(g.id));
    return graficos.length === r.graficos.length ? r : { ...r, graficos };
  });
}

/**
 * Agrega un gráfico propio al recorrido y a la escena (contrato, 1.9: un bloque sin posición, siempre con
 * consulta). No entra en la vista general ni en una escena con cuatro bloques.
 */
export function agregarGraficoPropio(
  t: Tablero,
  recorrido: string,
  paso: string,
  grafico: { tipo: TipoBloque; consulta: Consulta; titulo: string },
  azar: Azar = Math.random,
): ResultadoDeEdicion & { id: string | null } {
  const gid = idDeRecorrido("g", idsDeBloques(t), azar);
  let agregado = false;
  const r = editarEscenaCon(t, recorrido, paso, (e, rec) => {
    if (e.clase !== null || e.composicion === "pagina" || bloquesDistintos(e).length >= MAX_ENTRADAS) return { escena: e };
    agregado = true;
    const nuevo: GraficoPropio = { id: gid, tipo: grafico.tipo, consulta: grafico.consulta, aspecto: { titulo: grafico.titulo }, interaccion: {} };
    const bloques = [...e.encuadre.bloques, entradaDe(gid)];
    return { escena: { ...e, composicion: null, encuadre: { ...e.encuadre, bloques } }, graficos: [...rec.graficos, nuevo] };
  });
  return { ...r, id: agregado && !r.causa ? gid : null };
}

/** Cambia el tipo, la consulta o el aspecto de un gráfico propio del recorrido. */
export function cambiarGraficoPropio(t: Tablero, recorrido: string, id: string, cambios: Partial<Omit<GraficoPropio, "id">>): Tablero {
  return conRecorrido(t, recorrido, (r) => {
    const i = r.graficos.findIndex((g) => g.id === id);
    if (i < 0) return r;
    const nuevo = { ...r.graficos[i], ...cambios };
    if (igualJson(nuevo, r.graficos[i])) return r;
    const graficos = [...r.graficos];
    graficos[i] = nuevo;
    return { ...r, graficos };
  });
}

/** Quita un gráfico propio de la escena; si ninguna otra escena lo usa, también del recorrido. */
export function quitarGraficoPropio(t: Tablero, recorrido: string, paso: string, id: string): ResultadoDeEdicion {
  const r = editarEscena(t, recorrido, paso, (e) => (bloquesDistintos(e).length < 2 ? e : quitarBloque(e, id)));
  return { documento: sinGraficosHuerfanos(r.documento, recorrido), causa: r.causa };
}
