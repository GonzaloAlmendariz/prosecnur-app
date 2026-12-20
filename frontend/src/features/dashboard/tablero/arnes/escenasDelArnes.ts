/**
 * Escenas del arnés de robustez (solo desarrollo): un recorrido sintético que recorre todo lo que el escenario
 * dibuja, con los bloques y resultados del arnés (`datosDelArnes.ts`) y sin backend.
 *
 * - Las once composiciones, con tipos de bloque variados (barras, dona, tabla, mapa de calor, cifra, escala,
 *   mapa de resultado con su geometría sintética).
 * - Cada clase (portada, separador, texto, imagen, metodología y cierre).
 * - Cada elemento de la capa de presentación (cifra en número y en pictograma, anotación, cita, imagen y forma).
 * - Una escena con "comparar por" (un bloque comparable y uno que no), una con un gráfico propio que el origen
 *   no trae ("Sin datos") y una con un bloque que ya no está ("Bloque no encontrado").
 *
 * Solo lo importan el arnés (`arnes/escenas.html`) y sus pruebas. No entra en la app ni en el visor.
 */

import type { GrupoDeCarga } from "../escenas/entradas";
import type { CargaDeEscena, CargasDeGrupos, FuenteDeEscenas } from "../escenas/fuente";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { BASE_SIN_ESTUDIO } from "../modelo/bases";
import { indiceDeEscenas, pasoDeEscena } from "../modelo/escenas";
import { tableroVacio } from "../modelo/normalizar";
import type { Bloque, ElementoDeEscena, EntradaDeEncuadre, Escena, Pagina, Posicion, Recorrido, Resultado, Tablero } from "../modelo/tipos";
import { piezaDelArnes, type CasoDelArnes, type TipoDelArnes } from "./datosDelArnes";

/** Variable de los filtros y de "comparar por" del arnés (no existe en ninguna base: las cifras son sintéticas). */
export const VARIABLE_DEL_ARNES = "SEXO";
export const LOGO_DEL_ARNES = "logo";
export const PROPIO_DEL_ARNES = "g_propio";

type DefDeBloque = { id: string; caso: CasoDelArnes; posicion: Posicion };
const caso = (tipo: TipoDelArnes, categorias = 5, largo: "corto" | "largo" = "corto", series = 3): CasoDelArnes => ({ tipo, categorias, largo, series });

/** Bloques de la página del arnés, en la rejilla de 12 columnas. */
const DEFS: readonly DefDeBloque[] = [
  { id: "b_barras", caso: caso("barras", 5), posicion: { col: 0, fila: 0, ancho: 6, alto: 4 } },
  { id: "b_barras_largo", caso: caso("barras", 12, "largo"), posicion: { col: 6, fila: 0, ancho: 6, alto: 4 } },
  { id: "b_dona", caso: caso("dona", 5), posicion: { col: 0, fila: 4, ancho: 4, alto: 4 } },
  { id: "b_tabla", caso: caso("tabla", 12), posicion: { col: 4, fila: 4, ancho: 4, alto: 4 } },
  { id: "b_cifra", caso: caso("cifra", 2), posicion: { col: 8, fila: 4, ancho: 4, alto: 2 } },
  { id: "b_escala", caso: caso("escala", 5, "largo", 6), posicion: { col: 0, fila: 8, ancho: 6, alto: 5 } },
  { id: "b_calor", caso: caso("mapa_calor", 5, "corto", 3), posicion: { col: 6, fila: 8, ancho: 6, alto: 5 } },
  { id: "b_mapa", caso: caso("mapa_resultado", 5), posicion: { col: 0, fila: 13, ancho: 6, alto: 5 } },
  { id: "b_multiple", caso: caso("multiple", 5), posicion: { col: 6, fila: 13, ancho: 6, alto: 5 } },
  { id: "b_barras_6", caso: caso("barras", 6), posicion: { col: 0, fila: 18, ancho: 6, alto: 4 } },
  { id: "b_multiple_largo", caso: caso("multiple", 9, "largo"), posicion: { col: 6, fila: 18, ancho: 6, alto: 5 } },
  // Una dona guardada con más opciones de las que dibuja: se ve en barras y lo dice en una frase.
  { id: "b_dona_7", caso: caso("dona", 7), posicion: { col: 0, fila: 23, ancho: 4, alto: 6 } },
];

const PIEZAS = new Map(DEFS.map((d) => [d.id, piezaDelArnes(d.caso)]));
/**
 * El cruce de "comparar por" con la forma que publica el motor en modo aviso sin `mostrar_casos` (la de partida de un
 * tablero, `dashboard_tablero_modo.R`, `.tablero_modo_sin_casos`): cada celda llega sin `n`, pero con la base de su
 * grupo en `denominador` (casos sin ponderar), y la leyenda dice esa base junto al nombre del grupo. El aviso de base
 * pequeña solo mira la base del cruce entero. Es lo que trae el paquete real (`escena~e13.json`).
 */
const CRUCE = ((r) => (r ? { ...r, celdas: r.celdas.map((c) => ({ ...c, n: null })), grupos: r.grupos.map((c) => ({ ...c, n: null })) } : r))(
  piezaDelArnes(caso("cruce_agrupado", 5, "corto", 2)).resultado,
);
const FICHA = piezaDelArnes(caso("ficha_tecnica", 6)).resultado;
const IMAGEN = piezaDelArnes(caso("imagen", 2));
/** Logo sintético del estudio (una marca con tres trazos, como la del prototipo), con medida propia. */
const LOGO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="32" viewBox="0 0 120 32"><rect x="4" y="4" width="24" height="24" rx="6" fill="midnightblue"/><path d="M9 13c4-3 8 1 14-2M9 17c4-3 8 1 14-2M9 21c4-3 8 1 14-2" stroke="white" stroke-width="1.6" fill="none" stroke-linecap="round"/><rect x="36" y="11" width="78" height="10" rx="5" fill="midnightblue" opacity="0.8"/></svg>',
  );
const MAPA = PIEZAS.get("b_mapa");

const bloqueDe = (d: DefDeBloque): Bloque => ({ ...(PIEZAS.get(d.id) as { bloque: Bloque }).bloque, id: d.id, posicion: d.posicion });

const PAGINA: Pagina = { id: "p_arnes", nombre: "Resultados", icono: "", base_datos: null, filtro: null, bloques: DEFS.map(bloqueDe) };

const entrada = (bloque: string, extra: Partial<EntradaDeEncuadre> = {}): EntradaDeEncuadre => ({ bloque, lado: null, filtro: [], forma: null, item: null, tramo: null, ...extra });

function escena(id: string, titular: string, cambios: Partial<Escena> = {}): Escena {
  return {
    id,
    clase: null,
    encuadre: { pagina: PAGINA.id, bloques: [], principal: null },
    composicion: null,
    division: null,
    antetitulo: "",
    titular,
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

const con = (composicion: Escena["composicion"], bloques: EntradaDeEncuadre[], principal: string | null = null) => ({
  composicion,
  encuadre: { pagina: PAGINA.id, bloques, principal },
});

const CLASE = (clase: NonNullable<Escena["clase"]>, titular: string, extra: Partial<Escena> = {}): Escena =>
  escena(`clase_${clase}`, titular, { clase, encuadre: { pagina: null, bloques: [], principal: null }, ...extra });

// Las formas señalan los bloques de la escena `formas` (dos lado a lado, centrados en su lugar).
const formas: ElementoDeEscena[] = [
  { id: "f_rect", tipo: "forma", figura: "rectangulo", color: "texto", caja: { x: 0, y: 0.5, ancho: 0.49, alto: 0.3 } },
  { id: "f_flecha", tipo: "forma", figura: "flecha", color: "acento", caja: { x: 0.45, y: 0.58, ancho: 0.06, alto: 0.03 } },
  { id: "f_elipse", tipo: "forma", figura: "elipse", color: "tenue", caja: { x: 0.85, y: 0.52, ancho: 0.15, alto: 0.08 } },
  { id: "f_linea", tipo: "forma", figura: "linea", color: "acento", caja: { x: 0.51, y: 0.84, ancho: 0.49, alto: 0.02 } },
];

/** Las escenas del arnés, en el orden en que se dibujan. */
export const ESCENAS_DEL_ARNES: readonly Escena[] = [
  CLASE("portada", "Encuesta de percepción ciudadana", { apoyo: "Resultados principales del estudio", elementos: [{ id: "x_logo", tipo: "imagen", imagen: LOGO_DEL_ARNES, alt: "Logo del estudio", caja: null }] }),
  escena("uno_texto", "La mitad dice estar satisfecha con la atención", {
    ...con("uno-texto", [entrada("b_barras")]),
    apoyo: "La satisfacción es mayor entre quienes fueron atendidos en la mañana.",
    elementos: [
      { id: "x_cifra", tipo: "cifra", bloque: "b_barras", lado: null, codigo: "1", item: null, vista: "numero", texto: "", lugar: "texto" },
      { id: "x_anot", tipo: "anotacion", bloque: "b_barras", lado: null, estilo: "llamada", ancla: "2", ancla_fin: null, texto: "Segunda opción", dx: 0, dy: 0 },
    ],
    estado: { filtro: [], resaltada: "1", comparar: null, diferencias: null },
  }),
  escena("uno_ancho", "Acuerdo con cada afirmación sobre el servicio", con("uno-ancho", [entrada("b_escala")])),
  // "Gráfico y texto" sin nada para su columna: se dibuja a todo el ancho (R17), con su pregunta encima.
  escena("uno_solo", "Casi la mitad trabaja en un empleo formal", con("uno-texto", [entrada("b_barras_6")])),
  // Rótulos largos en dos gráficos lado a lado (R20): la letra baja, después tres líneas, después corte por palabra.
  escena("rotulos_largos", "Opiniones con rótulos largos", con("dos-lado", [entrada("b_barras_largo"), entrada("b_multiple_largo")])),
  escena("tres_barras", "Tres preguntas de barras en fila", con("tres-fila", [entrada("b_barras"), entrada("b_barras_6"), entrada("b_multiple")])),
  CLASE("separador", "Opinión por grupos"),
  escena("dos_lado", "Dos lecturas de la misma pregunta", con("dos-lado", [entrada("b_dona"), entrada("b_tabla")])),
  escena("dona_siete", "Una dona con 7 opciones", con("dos-lado", [entrada("b_dona_7"), entrada("b_dona")])),
  escena("dos_sobre", "Una pregunta larga sobre otra partida por grupos", con("dos-sobre", [entrada("b_barras_largo"), entrada("b_calor")])),
  escena("dos_principal", "El territorio y la cifra principal", { ...con("dos-principal", [entrada("b_mapa"), entrada("b_cifra")]), division: 0.62 }),
  escena("tres_principal", "Tres miradas a la satisfacción", {
    ...con("tres-principal", [entrada("b_barras"), entrada("b_dona"), entrada("b_cifra")]),
    elementos: [{ id: "x_cita", tipo: "cita", texto: "Me atendieron rápido y me explicaron todo.", autor: "Usuaria del servicio", lugar: "franja" }],
  }),
  escena("tres_fila", "Cifra, dona y tabla en fila", {
    ...con("tres-fila", [entrada("b_cifra"), entrada("b_dona"), entrada("b_tabla")]),
    elementos: [{ id: "x_picto", tipo: "cifra", bloque: "b_dona", lado: null, codigo: "1", item: null, vista: "pictograma", texto: "Primera opción", lugar: "franja" }],
  }),
  escena("cuatro_rejilla", "Cuatro bloques en rejilla", con("cuatro-rejilla", [entrada("b_barras"), entrada("b_dona"), entrada("b_tabla"), entrada("b_calor")])),
  escena("cuatro_principal", "Uno principal y tres en columna", con("cuatro-principal", [entrada("b_escala"), entrada("b_barras"), entrada("b_dona"), entrada("b_cifra")])),
  escena("pagina", "La página entera, con dos bloques encendidos", con("pagina", [entrada("b_barras"), entrada("b_mapa")])),
  escena("comparacion", "La misma pregunta en dos grupos", {
    ...con("comparacion", [entrada("b_barras", { lado: "a", filtro: [{ variable: VARIABLE_DEL_ARNES, codigo: "1" }] }), entrada("b_barras", { lado: "b", filtro: [{ variable: VARIABLE_DEL_ARNES, codigo: "2" }] })]),
    elementos: [{ id: "x_corchete", tipo: "anotacion", bloque: "b_barras", lado: "b", estilo: "corchete", ancla: "1", ancla_fin: "2", texto: "Mayoría", dx: 0, dy: 0 }],
  }),
  escena("comparar", "Comparado por grupo: un bloque se parte y otro no", {
    ...con("dos-lado", [entrada("b_barras"), entrada("b_calor")]),
    estado: { filtro: [], resaltada: null, comparar: VARIABLE_DEL_ARNES, diferencias: null },
  }),
  escena("sin_datos", "Un gráfico propio que el origen no trae", { ...con("dos-lado", [entrada(PROPIO_DEL_ARNES), entrada("b_dona")]) }),
  escena("no_encontrado", "Un bloque que ya no está en el tablero", con("dos-lado", [entrada("b_borrado"), entrada("b_cifra")])),
  escena("formas", "Formas e imagen sobre los bloques", {
    ...con("dos-lado", [entrada("b_barras"), entrada("b_multiple")]),
    elementos: [...formas, { id: "x_imagen", tipo: "imagen", imagen: LOGO_DEL_ARNES, alt: "Logo del estudio", caja: { x: 0, y: 0.86, ancho: 0.16, alto: 0.06 } }],
  }),
  CLASE("texto", "Hallazgos principales", { puntos: ["La satisfacción es mayor en la mañana.", "La espera es la principal queja.", "Los grupos se parecen en casi todo."] }),
  CLASE("imagen", "Mapa de la zona de estudio", { elementos: [{ id: "x_img", tipo: "imagen", imagen: LOGO_DEL_ARNES, alt: "Imagen del estudio", caja: null }] }),
  CLASE("metodologia", "Metodología"),
  CLASE("cierre", "Ficha técnica"),
];

const GRAFICO_PROPIO = { id: PROPIO_DEL_ARNES, tipo: "barras" as const, consulta: (PIEZAS.get("b_barras") as { bloque: Bloque }).bloque.consulta as NonNullable<Bloque["consulta"]>, aspecto: { titulo: "Gráfico propio" }, interaccion: {} };

function tableroDelArnes(): Tablero {
  const t = tableroVacio();
  return {
    ...t,
    identidad: { titulo: "Estudio de prueba", subtitulo: "", logos: [{ id: LOGO_DEL_ARNES, alt: "Logo del estudio" }] },
    cortes: { variables: [VARIABLE_DEL_ARNES], cruzar_dos: false, formas: {} },
    // El mapa del arnés ubica sus cifras en un territorio sintético (el de `datosDelArnes`).
    rotulos: { [BASE_SIN_ESTUDIO]: { ...(MAPA?.contexto.rotulos ?? {}), [VARIABLE_DEL_ARNES]: "Sexo" } },
    ...(MAPA?.contexto.territorio ? { territorio: { [BASE_SIN_ESTUDIO]: MAPA.contexto.territorio } } : {}),
    paginas: [PAGINA],
  };
}

export const TABLERO_DEL_ARNES: Tablero = tableroDelArnes();

const indice = indiceDeEscenas(TABLERO_DEL_ARNES.paginas, [{ id: "r_arnes", graficos: [GRAFICO_PROPIO] }]);

export const RECORRIDO_DEL_ARNES: Recorrido = {
  id: "r_arnes",
  nombre: "Recorrido del arnés",
  estilo: "editorial",
  patron: { logo: "arriba", estudio: true, fecha: false, numero: true, margen: "normal" },
  publicar: true, graficos: [GRAFICO_PROPIO],
  pasos: ESCENAS_DEL_ARNES.map((e) => pasoDeEscena(e, indice)),
};

const resultadoDe = (g: GrupoDeCarga, id: string): CargaDeEscena => {
  // El gráfico propio del arnés hace de lo que el tablero publicado todavía no trae.
  if (g.propio) return { estado: "no_publicado" };
  const r: Resultado | null | undefined = g.comparado ? CRUCE : PIEZAS.get(id)?.resultado;
  return { estado: "listo", resultado: r ?? null };
};

/** Fuente de cifras del arnés: cada bloque con su resultado sintético; nada se pide a un servidor. */
export function useCargasDelArnes(grupos: readonly GrupoDeCarga[]): CargasDeGrupos {
  const porGrupo: Record<string, Record<string, CargaDeEscena>> = {};
  for (const g of grupos) porGrupo[g.clave] = Object.fromEntries(g.pagina.bloques.map((b) => [b.id, resultadoDe(g, b.id)]));
  return { porGrupo, calculando: false };
}

const FICHA_CARGA: CargaDeBloque = { estado: "listo", resultado: FICHA };

/** La fuente del arnés, con el estilo pedido. */
export function fuenteDelArnes(estilo: Recorrido["estilo"] = "editorial", paleta?: Recorrido["paleta"], forma?: Recorrido["forma"]): FuenteDeEscenas {
  return {
    tablero: TABLERO_DEL_ARNES,
    recorrido: { ...RECORRIDO_DEL_ARNES, por_encargo_de: "la Municipalidad de prueba", estilo, ...(paleta ? { paleta } : {}), ...(forma ? { forma } : {}) },
    estudio: { casos: 1283, ambito: "6 distritos", periodo: "Del 3 de marzo al 20 de abril de 2026" },
    ficha: FICHA_CARGA,
    useCargas: useCargasDelArnes,
    categorias: { [VARIABLE_DEL_ARNES]: { "1": "Hombre", "2": "Mujer" } },
    imagenes: { [LOGO_DEL_ARNES]: LOGO, imagen_del_arnes: IMAGEN.contexto.imagenes?.logo ?? "" },
    geo: MAPA?.contexto.geo ?? null,
  };
}
