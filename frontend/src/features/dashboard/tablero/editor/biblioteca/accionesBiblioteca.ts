/**
 * Lo que hace la biblioteca al elegir una pregunta o un bloque: arma el
 * bloque (`modelo/compatibles.ts`, `modelo/operaciones.ts`), lo agrega a la página
 * (en la celda donde se soltó o en el primer hueco de la última fila, `modelo/lugarDeBloque.ts`)
 * con su paso de deshacer y lo deja seleccionado para que el inspector lo muestre. Una sección entera entra con el
 * mismo camino, pregunta por pregunta, en un solo paso de deshacer.
 */

import { toast } from "../../../../../components/toasterStore";
import { formatoConteoDe } from "../../../../../lib/formatoNumero";
import { DURACION_CON_ACCION } from "../../estado/avisos";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { pedirLlegada } from "../guion/llegadaAlBloque";
import { baseActivaDe, useTableroStore } from "../../estado/useTableroStore";
import { bloqueDePregunta } from "../../modelo/compatibles";
import { agregarBloque, bloqueNuevo, declararTerritorio } from "../../modelo/operaciones";
import { CATALOGO, CATALOGO_DE_RESUMENES, tamanoPermitido } from "../../modelo/catalogo";
import { tamanoMinimoDelBloque } from "../../modelo/capacidadDeTipos";
import { conEstilo, TAMANO_DE_SECCION } from "../../modelo/estiloDeBloque";
import { lugarLibre } from "../../modelo/lugarDeBloque";
import { NOMBRE_DEL_NIVEL } from "../../modelo/geo";
import { baseDePagina, territorioDePagina } from "../../modelo/bases";
import type { Bloque, NivelTerritorio, Tablero, Territorio, TipoBloque, VariableDeFuente } from "../../modelo/tipos";
import { bloqueConResumen, type EleccionDeResumen } from "../galeria/resumenes";
import { textoDeLasQueNoEntran, type SeccionALaPagina } from "./modeloBiblioteca";
import type { ResumenDeLaBiblioteca } from "./resumenesDeLaBiblioteca";

/**
 * Tamaño con que entra un bloque nuevo (S20): el de partida, pero nunca menor que el mínimo en que su tipo se lee
 * (`tamanoMinimoDelBloque`, la tabla de capacidad), que puede pedir más que el tope del tirador (`tamanoPermitido`).
 */
export function tamanoDeAlta(b: Pick<Bloque, "tipo" | "aspecto" | "posicion">): { ancho: number; alto: number } {
  const m = tamanoMinimoDelBloque(b);
  const ancho = Math.max(b.posicion.ancho, m.ancho);
  return tamanoPermitido(b.tipo, ancho, Math.max(b.posicion.alto, m.alto + filaDelTitulo(b, ancho)));
}

/** Letras del título que entran en una línea por cada columna de la rejilla, en una página de 1200 px. */
const LETRAS_POR_COLUMNA = 11;

/**
 * Una cifra destacada con el título en dos líneas pide una fila más: en su mínimo de 3 la cifra tocaba el borde y su
 * base quedaba fuera de la tarjeta. Los demás tipos nacen con alto de sobra para dos líneas.
 */
function filaDelTitulo(b: Pick<Bloque, "tipo" | "aspecto">, ancho: number): number {
  if (b.tipo !== "cifra") return 0;
  const titulo = typeof b.aspecto.titulo === "string" ? b.aspecto.titulo.trim() : "";
  return titulo.length > ancho * LETRAS_POR_COLUMNA ? 1 : 0;
}

/** El bloque con el tamaño de alta en su posición. */
const conTamanoDeAlta = (b: Bloque): Bloque => ({ ...b, posicion: { ...b.posicion, ...tamanoDeAlta(b) } });

/** El bloque que crea una pregunta, con id nuevo y su título (puro, para probarlo sin store). */
export function bloqueParaPregunta(doc: Tablero, v: VariableDeFuente, territorio: Territorio | null = null): Bloque {
  const { tipo, consulta, titulo } = bloqueDePregunta(v, territorio?.variable ?? null);
  const b = bloqueNuevo(doc, tipo, consulta);
  return { ...b, aspecto: { titulo } };
}

function agregar(paginaId: string, crear: (doc: Tablero, territorio: Territorio | null) => Bloque, destino?: { col: number; fila: number }): string | null {
  const estado = useTableroStore.getState();
  const doc = estado.documento;
  const baseActiva = baseActivaDe(estado);
  if (!doc) return null;
  // El territorio es el de la base de la página donde cae el bloque.
  const pagina = doc.paginas.find((p) => p.id === paginaId) ?? null;
  const bloque = conTamanoDeAlta(crear(doc, territorioDePagina(doc, pagina, baseActiva)));
  // Soltado con el puntero cae en su celda; con un clic, en el primer hueco de la última fila de bloques.
  const tamano = bloque.posicion;
  const lugar = destino ?? lugarLibre(pagina?.bloques ?? [], tamano);
  useTableroStore.getState().editar(agregarBloque(doc, paginaId, bloque, lugar));
  useSeleccionStore.getState().seleccionar(bloque.id);
  // Con un clic el bloque cae al pie de la página, quizá fuera de la vista: el lienzo lo trae y late una vez. Soltado
  // con el puntero ya está donde se mira.
  if (!destino) pedirLlegada(bloque.id);
  return bloque.id;
}

/**
 * Añade la pregunta como bloque: en `destino` si se soltó con el puntero; si no, en el primer hueco de la última fila.
 * Devuelve el id del bloque nuevo.
 */
export function anadirPregunta(paginaId: string, v: VariableDeFuente, destino?: { col: number; fila: number }): string | null {
  return agregar(paginaId, (doc, territorio) => bloqueParaPregunta(doc, v, territorio), destino);
}

/**
 * El documento con una pregunta detrás de otra, cada una como si se hubiera añadido con un clic: su tipo de partida y
 * el primer hueco de la última fila (puro, para probarlo sin store).
 */
export function conPreguntas(doc: Tablero, paginaId: string, preguntas: readonly VariableDeFuente[], territorio: Territorio | null): { documento: Tablero; ids: string[] } {
  const ids: string[] = [];
  let documento = doc;
  for (const v of preguntas) {
    const bloque = conTamanoDeAlta(bloqueParaPregunta(documento, v, territorio));
    const tamano = bloque.posicion;
    const bloques = documento.paginas.find((p) => p.id === paginaId)?.bloques ?? [];
    documento = agregarBloque(documento, paginaId, bloque, lugarLibre(bloques, tamano));
    ids.push(bloque.id);
  }
  return { documento, ids };
}

/** Añade a la página las preguntas de la sección que entran, en un solo paso de deshacer, y las deja seleccionadas. */
export function anadirSeccion(paginaId: string, seccion: SeccionALaPagina): string[] {
  const estado = useTableroStore.getState();
  const doc = estado.documento;
  const pagina = doc?.paginas.find((p) => p.id === paginaId);
  if (!doc || !pagina || !seccion.entran.length) return [];
  const { documento, ids } = conPreguntas(doc, paginaId, seccion.entran, territorioDePagina(doc, pagina, baseActivaDe(estado)));
  estado.editar(documento);
  // Con el documento en conflicto el store no acepta cambios: no se anuncia lo que no pasó.
  if (useTableroStore.getState().documento !== documento) return [];
  useSeleccionStore.getState().seleccionarVarios(ids);
  toast.info(ids.length === 1 ? "1 pregunta añadida" : `${formatoConteoDe(ids.length, "pregunta")} añadidas`, {
    detalle: textoDeLasQueNoEntran(seccion) ?? undefined,
    accion: { label: "Deshacer", onSelect: () => useTableroStore.getState().deshacer() },
    duracion: DURACION_CON_ACCION,
  });
  return ids;
}

/** Tamaño con que nace el bloque de una pregunta: el de partida de su tipo. */
export function tamanoDePregunta(v: VariableDeFuente, territorio: Territorio | null = null): { ancho: number; alto: number } {
  const { tipo } = bloqueDePregunta(v, territorio?.variable ?? null);
  return tamanoDeAlta({ tipo, aspecto: {}, posicion: { col: 0, fila: 0, ancho: CATALOGO[tipo].ancho, alto: CATALOGO[tipo].alto } });
}

/**
 * El bloque vacío de un tipo (puro). Un mapa de cobertura y las áreas ordenadas cuentan la pregunta territorial
 * declarada: nacen con ella y se ven en cuanto se añaden. El mapa de resultado nace sin pregunta, que se elige
 * en el inspector. Sin territorio declarado, todos nacen vacíos y dicen por qué.
 */
export function bloqueDeTipo(doc: Tablero, tipo: TipoBloque, terr: Territorio | null = null): Bloque {
  if (terr && (tipo === "mapa_cobertura" || tipo === "areas")) {
    const b = bloqueNuevo(doc, tipo, { medida: "frecuencia", variables: [terr.variable], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null });
    // Título de partida con el nivel del mapa (prototipo): sin él, el bloque mostraría el nombre interno de la pregunta.
    const nivel = NOMBRE_DEL_NIVEL[terr.nivel];
    // El título dice lo que el bloque muestra: los casos de cada área solo si el tablero los publica; si no, su
    // porcentaje de la muestra.
    const enCasos = doc.mostrar_casos === true;
    const delMapa = enCasos ? `Casos por ${nivel.toLowerCase()}` : `Distribución de la muestra por ${nivel.toLowerCase()}`;
    const deLaLista = enCasos ? `${nivel} por número de casos` : `${nivel} por porcentaje de la muestra`;
    return { ...b, aspecto: { titulo: tipo === "mapa_cobertura" ? delMapa : deLaLista } };
  }
  return bloqueNuevo(doc, tipo, null);
}

/**
 * El bloque de un gráfico de resumen armado en la biblioteca (puro): el de partida con lo elegido en el paso de
 * completar (`bloqueConResumen`, el mismo de la galería) y el tamaño con que nace ese resumen.
 */
export function bloqueDeResumen(doc: Tablero, clave: ResumenDeLaBiblioteca, partida: Pick<Bloque, "tipo" | "consulta" | "aspecto">, eleccion: EleccionDeResumen): Bloque {
  const b = bloqueNuevo(doc, partida.tipo, partida.consulta);
  const armado = bloqueConResumen({ ...partida, consulta: b.consulta }, eleccion);
  const e = CATALOGO_DE_RESUMENES[clave];
  return { ...b, ...armado, posicion: { ...b.posicion, ancho: e.ancho, alto: e.alto } };
}

/** Añade el gráfico de resumen armado en la biblioteca al final de la página. */
export function anadirResumen(paginaId: string, clave: ResumenDeLaBiblioteca, partida: Pick<Bloque, "tipo" | "consulta" | "aspecto">, eleccion: EleccionDeResumen): string | null {
  return agregar(paginaId, (doc) => bloqueDeResumen(doc, clave, partida, eleccion));
}

/** El título de sección que añade la biblioteca (puro): un texto con ese estilo, a todo el ancho de la página. */
export function bloqueDeSeccion(doc: Tablero): Bloque {
  const b = bloqueNuevo(doc, "texto", null);
  return { ...b, posicion: { ...b.posicion, ...TAMANO_DE_SECCION }, aspecto: conEstilo({}, "seccion") };
}

/**
 * Añade un bloque vacío del tipo; la pregunta se elige después en el inspector. Con `estilo`, el título de sección.
 */
export function anadirBloque(paginaId: string, tipo: TipoBloque, estilo?: "seccion"): string | null {
  if (tipo === "texto" && estilo === "seccion") return agregar(paginaId, (doc) => bloqueDeSeccion(doc));
  return agregar(paginaId, (doc, territorio) => bloqueDeTipo(doc, tipo, territorio));
}

/** Dónde se declara la pregunta territorial y se empareja cada opción con su área. */
export const RUTA_DE_TERRITORIO = "/tablero?seccion=datos&pestana=territorio";

/**
 * El documento con la pregunta declarada como territorial de la base de la página, si esa base aún no tiene una
 * (puro). Con otra ya declarada no cambia nada: reemplazarla borraría sus áreas emparejadas, y eso se decide en Datos.
 */
export function conTerritorioSiFalta(doc: Tablero, paginaId: string, activa: string | null, variable: string, nivel: NivelTerritorio): Tablero {
  const pagina = doc.paginas.find((p) => p.id === paginaId);
  if (!pagina || territorioDePagina(doc, pagina, activa)) return doc;
  return declararTerritorio(doc, baseDePagina(doc, pagina, activa), variable, nivel);
}

/** Antes de ir a Datos, Territorio desde una pregunta territorial: la deja declarada si el estudio no tenía ninguna. */
export function declararTerritorioSiFalta(paginaId: string, variable: string, nivel: NivelTerritorio): void {
  const estado = useTableroStore.getState();
  const doc = estado.documento;
  if (!doc) return;
  const con = conTerritorioSiFalta(doc, paginaId, baseActivaDe(estado), variable, nivel);
  if (con !== doc) estado.editar(con);
}

/** Marca del buscador de la biblioteca, para llevarle el foco desde el vacío del lienzo. */
export const BUSCADOR_DE_LA_BIBLIOTECA = "data-tablero-buscador";

/** Abre la biblioteca y deja el cursor en su buscador: el siguiente paso de una página sin bloques. */
export function buscarEnLaBiblioteca(): void {
  useSeleccionStore.getState().alternarBiblioteca(true);
  if (typeof window === "undefined") return;
  window.requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[${BUSCADOR_DE_LA_BIBLIOTECA}]`)?.focus());
}
