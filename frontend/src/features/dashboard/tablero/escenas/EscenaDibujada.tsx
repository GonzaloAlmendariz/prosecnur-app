/**
 * Una escena con bloques, dibujada en su lámina de 1280 x 720 (prototipo aprobado, `escenario.js`
 * y `2-escenario.css`): marco constante (ceja con las fichas del estado y titular arriba, pie con
 * la base y el número, logo arriba a la derecha), los bloques en el reparto de su composición, la
 * capa de presentación y las anotaciones ancladas por código.
 *
 * Este componente solo dibuja: las cajas, las cifras y el movimiento los decide `Escenario`. La
 * opción resaltada vale para todos los bloques que tengan ese código.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { forwardRef, useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import "../bloques/animacion/animacion.css";
import "../bloques/bloques.css";
import "../lector/publicado/tema.css";
import "../vista/laminas.css";
import { tituloDelBloque } from "../bloques/BloqueMarco";
import { mayorQueCabe, primerasPalabras } from "../bloques/cortePorPalabra";
import { rotuloPropioDelFiltro, rotulosDelBloque } from "../modelo/bases";
import { contextoDeBloque, type CargaDeBloque, type ContextoDeBloque, type Resaltado } from "../modelo/contratoVista";
import { indiceDeEscenas, pasoDeEscena } from "../modelo/escenas";
import { dosCifras, type PiezaDeLamina, type PiezasDeLamina } from "../modelo/maquetas";
import { rotuloCorto } from "../modelo/rotulos";
import type { Anotacion, ElementoForma, ElementoImagen, Filtro, Pagina, Paso } from "../modelo/tipos";
import { Anotaciones, EVENTO_DE_AJUSTE } from "../vista/Anotaciones";
import { ajustarLamina, rotuloDeFiltroDe } from "../vista/Lamina";
import { useEstiloConTema } from "../vista/temaDeSala";
import { ajustarBloquesDeEscena, CENTRO, vigilarDesbordes } from "./ajuste";
import { ajustarEscenaEnFoco } from "./ajusteEnFoco";
import { marcarCuerpos } from "./cuerpoDelGrafico";
import { anchoDeLaBase, cajaDeLaTarjetaEnFoco, composicionDibujada, repartirEnFoco } from "./disposicion";
import { useCifrasQueEsperan } from "./cifrasQueEsperan";
import { marcarResaltada } from "./enfasisGuiado";
import { anotarLetras } from "./letraAnotada";
import { BloqueDeEscena, formaQueCabe, tituloConSuPregunta } from "./BloqueDeEscena";
import { formaDeLaEscena, type FormaComparada } from "./formaComparada";
import { CapaLibre, citaConTexto, PiezasDeTexto, type CifraConCarga, type PiezaDeTexto } from "./CapaDePresentacion";
import { quedaSinComparar, type EntradaResuelta, type EscenaResuelta, type LugarDeCarga } from "./entradas";
import { CARGANDO, type CargaDeEscena, type CargasDeGrupos, type FocoDibujado, type FuenteDeEscenas, type OpcionDeEscena } from "./fuente";
import { ALTO_DE_LA_LEYENDA, ponerLeyendaComun } from "./leyendaComun";
import { alinearLateral, vigilarLateral, type LateralDeEscena } from "./lateral";
import { atributoDePaleta, esEstiloOscuro, paletaDe } from "../modelo/paletasDeRecorrido";
import { atributoDeForma, formaDe } from "../modelo/formasDeRecorrido";
import { baseDelResultado, caberEnLineas, escalaDelTitular, fichasDelEstado, sinCompararEnLlano, tamanoDelTitular, textoDeBaseDeEscena, textoDelTotal, type BaseDeBloque } from "./marco";
import { EstadoVacio } from "../bloques/estados";
import { MapaDelTablero } from "./MapaDelTablero";
import { ALTO_DE_ESCENA, ANCHO_DE_ESCENA, ZONA, LETRAS_POR_LINEA, repartir, repartirPagina, zonaConLateral, zonaDeLaEscena, type Caja, type LugarDeBloque, type RepartoDeEscena } from "./reparto";
import { escenaDelGuion } from "../modelo/idDeEscenaViva";
import { Relacion, trazarRelacion } from "./Relacion";
import { relacionDeLaEscena, relacionEntre } from "./lineaDeRelacion";
import { Repisa } from "./Repisa";
import "./escenario.css";
import "./foco.css";
import "../vista/estilosDeLamina.css";
import "../vista/aperturas.css";
import { LogoDelEstudio } from "../lector/publicado/logos/LogoDelEstudio";

export type EscenaDibujadaProps = {
  fuente: FuenteDeEscenas;
  resuelta: EscenaResuelta;
  porGrupo: CargasDeGrupos["porGrupo"];
  /** Posición de la escena en el recorrido, desde 0. */
  indice: number;
  movimientoReducido: boolean;
  /** Bloques que no se ven en esta capa (en la escena que sale, los que siguen en la siguiente: vuelan en la otra). */
  ocultas?: ReadonlySet<string>;
  /** Capa sin escenario que la mueva (la que sale): se ajusta sola a sus cajas. */
  estatica?: boolean;
  /** El mapa del tablero en el pie (a pedido, desde Presentar). */
  mapa?: boolean;
  /** Responder en vivo: clic, toque o teclado en una opción de un gráfico. */
  alOpcion?: (opcion: OpcionDeEscena) => void;
  /** La opción marcada en cada gráfico, por la clave de su entrada o por id del bloque. */
  resaltados?: Readonly<Record<string, Resaltado>>;
  /** Columna a la derecha de la zona (la tarjeta de diferencias): los bloques se reacomodan en lo que queda. */
  lateral?: LateralDeEscena | null;
  /**
   * Responder en vivo: bloques (por id) cuya respuesta espera sus cifras. Los que están en la escena muestran la señal
   * de espera; si la respuesta trae un gráfico que todavía no está, la muestran todos (la escena se va a recomponer).
   */
  esperan?: ReadonlySet<string>;
  /** Un gráfico en foco: su marco, la repisa y cuáles se ven. */
  foco?: FocoDibujado | null;
  /** Presentar en la app: pone un gráfico en foco. */
  alFoco?: (clave: string) => void;
  /** Claves de los gráficos que se pueden poner en foco. */
  enfocables?: ReadonlySet<string>;
};

const AVISO_SIN_BLOQUE = { titulo: "Bloque no encontrado", detalle: "El bloque ya no está en el tablero." };

export const cargaEn = (porGrupo: CargasDeGrupos["porGrupo"], lugar: LugarDeCarga | null): CargaDeEscena =>
  lugar ? porGrupo[lugar.grupo]?.[lugar.bloque] ?? CARGANDO : { estado: "listo", resultado: null };

/** La base del total con que se comparan los gráficos que marcan su raya; `null` si ninguno la marca o no comparten una. */
export function totalDeLaEscena(r: EscenaResuelta, porGrupo: CargasDeGrupos["porGrupo"]): number | null {
  const bases = r.entradas.flatMap((x) => {
    const c = cargaEn(porGrupo, x.carga);
    const res = c.estado === "listo" ? c.resultado : null;
    if (!res || x.comparado || !x.vista?.consulta?.comparar_total || !res.corte.length || !res.celdas.some((k) => k.valor_total !== null)) return [];
    return [res.total?.base ?? null];
  });
  const unicas = new Set(bases);
  return unicas.size === 1 ? (bases[0] ?? null) : null;
}

/**
 * Reparto de la escena: la vista general de la página o la composición de sus bloques. `composicion` es la que se dibuja
 * (`composicionDibujada`): sin ella, la guardada.
 */
export function repartoDe(fuente: FuenteDeEscenas, r: EscenaResuelta, conFranja: boolean, anotadas: ReadonlySet<string>, lateral = 0, composicion = r.escena.composicion, zona: Caja = ZONA): RepartoDeEscena {
  const e = r.escena;
  if (composicion === "pagina") {
    const pagina = fuente.tablero.paginas.find((p) => p.id === e.encuadre.pagina);
    const listadas = new Set(r.entradas.map((x) => x.clave));
    const todas = [...r.entradas, ...r.restoDePagina];
    const enPagina = todas.flatMap((x) => {
      const b = pagina?.bloques.find((y) => y.id === x.entrada.bloque);
      return b ? [{ clave: x.clave, posicion: b.posicion, encendido: listadas.has(x.clave) }] : [];
    });
    return repartirPagina(enPagina, lateral > 0 ? zonaConLateral(lateral).zona : zona);
  }
  return repartir({ composicion: composicion ?? "uno-ancho", claves: r.entradas.map((x) => x.clave), division: e.division, conFranja, anotadas, lateral, zona });
}

/**
 * Cuántas piezas iría a la columna de texto de "Gráfico y texto": las cifras destacadas y las citas que no piden la franja,
 * el texto de apoyo y las imágenes sin caja propia. Una cita sin texto solo cuenta al editar (fuera de ahí no se dibuja).
 */
export function piezasEnLaColumna(r: EscenaResuelta, apoyo: string, edicion: boolean): number {
  const cifras = r.cifras.filter((c) => (c.elemento.vista === "numero" || c.elemento.vista === "pictograma") && c.elemento.lugar !== "franja").length;
  const otras = r.escena.elementos.filter((el) => (el.tipo === "imagen" && el.caja === null) || (el.tipo === "cita" && el.lugar !== "franja" && (edicion || citaConTexto(el)))).length;
  return cifras + otras + (apoyo ? 1 : 0);
}

/** ¿Dos textos dicen lo mismo, sin contar mayúsculas, espacios ni el signo final? */
export const mismoTexto = (a: string, b: string): boolean => {
  const n = (t: string) => t.trim().toLocaleLowerCase("es").replace(/\s+/g, " ").replace(/[.:;?!¿¡]+$/u, "").replace(/^[¿¡]+/u, "");
  return n(a) === n(b);
};

/** Lugar de anotaciones de cada entrada: en una comparación, su lado; si no, las dos primeras anotadas. */
export function lugaresDeAnotacion(r: EscenaResuelta): Map<string, "a" | "b"> {
  const out = new Map<string, "a" | "b">();
  if (r.escena.composicion === "comparacion") {
    for (const x of r.entradas) if (x.entrada.lado) out.set(x.clave, x.entrada.lado);
    return out;
  }
  const anotadas = r.entradas.filter((x) => r.escena.elementos.some((el) => el.tipo === "anotacion" && el.bloque === x.entrada.bloque));
  anotadas.slice(0, 2).forEach((x, i) => out.set(x.clave, i === 0 ? "a" : "b"));
  return out;
}

/**
 * Prioridad de las filas de un bloque, por código, para cuando no caben todas (`ajuste.ts`, `ordenDeSalida`): primero
 * las que la escena señala (opción resaltada, código de una cifra destacada, ancla de una anotación), después las de
 * mayor valor publicado por el motor. Con una opción elegida en vivo (`elegida`, la de la tarjeta de diferencias), ella y
 * la de mayor valor van antes que todas. Solo ordena lo publicado; no suma ni calcula.
 */
export function prioridadDeFilas(r: EscenaResuelta, x: EntradaResuelta, carga: CargaDeEscena, elegida: string | null = null): string[] {
  const e = r.escena;
  const senaladas: string[] = [];
  if (e.estado.resaltada) senaladas.push(e.estado.resaltada);
  for (const el of e.elementos) {
    if (el.tipo === "cifra" && el.bloque === x.entrada.bloque && el.codigo) senaladas.push(el.codigo);
    if (el.tipo === "anotacion" && el.bloque === x.entrada.bloque) senaladas.push(...[el.ancla, el.ancla_fin].filter((c): c is string => !!c));
  }
  const res = carga.estado === "listo" ? carga.resultado : null;
  // Un ranking de ordenamiento publica una celda por lugar: su prioridad es el puesto de cada opción, no la celda mayor
  // (con ella quedaba "Medio ambiente", la última, porque su 6.º lugar es la celda más alta).
  const puestos = [...(res?.orden?.opciones ?? [])].sort((a, b) => a.puesto - b.puesto).map((o) => o.codigo);
  const porValor = puestos.length ? puestos : (res?.celdas ?? [])
    .filter((c) => c.codigo !== null && c.estado === "publicable" && c.valor !== null)
    .sort((a, b) => (b.valor ?? 0) - (a.valor ?? 0))
    .map((c) => c.codigo as string);
  const primeras = elegida ? [elegida, ...porValor.slice(0, 1)] : [];
  return [...new Set([...primeras, ...senaladas, ...porValor])];
}

/** El texto entero de cada rótulo de gráfico de la escena, por su nodo (lo que React escribió). */
const rotulosEnteros = new WeakMap<Text, { entero: string; puesto: string }>();

/**
 * La pregunta sobre cada gráfico va en dos líneas como mucho; si no cabe, se corta por palabra entera con los puntos al
 * final (nunca a media palabra) y el texto entero queda en su `title`. Mide por layout.
 */
export function cortarRotulosDeEscena(raiz: HTMLElement): void {
  raiz.querySelectorAll<HTMLElement>(".tb-esc-rot").forEach((el) => {
    const nodo = [...el.childNodes].find((n): n is Text => n.nodeType === Node.TEXT_NODE && !!(n.nodeValue ?? "").trim());
    if (!nodo) return;
    const antes = rotulosEnteros.get(nodo);
    const entero = antes && nodo.nodeValue === antes.puesto ? antes.entero : (nodo.nodeValue ?? "");
    nodo.nodeValue = entero;
    const cortado = () => el.scrollHeight > el.clientHeight + 1;
    let puesto = entero;
    const palabras = entero.trim().split(/\s+/);
    if (cortado() && palabras.length > 1) {
      const k = mayorQueCabe(palabras.length, (n) => {
        nodo.nodeValue = primerasPalabras(palabras, n);
        return !cortado();
      });
      puesto = primerasPalabras(palabras, k);
    }
    nodo.nodeValue = puesto;
    rotulosEnteros.set(nodo, { entero, puesto });
    if (puesto !== entero) el.title = entero;
    else el.removeAttribute("title");
  });
}

/**
 * "Gráfico y texto" (prototipo, `componer` con la columna): la cifra y la frase de la columna arrancan a la altura de la
 * pregunta del gráfico y el conjunto de los dos va algo por encima del centro de la zona, según el más alto de los dos.
 * Mide en proporción a la escala de la escena (`--k`): sus cajas en pantalla entre su caja de layout.
 */
export function alinearColumna(raiz: HTMLElement): void {
  const col = raiz.querySelector<HTMLElement>(":scope > .tb-esc-columna");
  if (!col) return;
  col.removeAttribute("data-arriba");
  col.style.removeProperty("--esc-desfase");
  const slot = raiz.querySelector<HTMLElement>(".tb-esc-bloque[data-arriba][data-principal]");
  const articulo = slot?.querySelector<HTMLElement>(".tb-lam-bloque > .tb-bloque");
  const hijos = [...col.children].filter((h): h is HTMLElement => h instanceof HTMLElement);
  if (!slot || !articulo || slot.dataset.ajuste === "lleno" || !hijos.length) return;
  const k = raiz.getBoundingClientRect().height / (raiz.offsetHeight || 1) || 1;
  const cab = slot.querySelector<HTMLElement>(":scope > .tb-esc-bloque-cab") ?? articulo;
  const altoDelGrafico = (articulo.getBoundingClientRect().bottom - cab.getBoundingClientRect().top) / k;
  const altoDelTexto = (hijos[hijos.length - 1].getBoundingClientRect().bottom - hijos[0].getBoundingClientRect().top) / k;
  const libre = slot.offsetHeight - Math.max(altoDelGrafico, altoDelTexto);
  if (libre <= 0) return;
  const arriba = `${Math.round(libre * CENTRO)}px`;
  slot.style.setProperty("--esc-desfase", arriba);
  col.style.setProperty("--esc-desfase", arriba);
  col.setAttribute("data-arriba", "");
}

/** Titular a dos líneas como mucho (por escalones) y cada bloque a su caja. Mide por layout. */
export function ajustarEscena(raiz: HTMLElement): void {
  const titular = raiz.querySelector<HTMLElement>(".tb-esc-titular");
  if (titular) {
    raiz.classList.remove("is-titular-largo");
    const conLineas = (lineas: number) =>
      tamanoDelTitular((escalon) => {
        titular.style.fontSize = `calc(${escalon} * var(--lam-u) * var(--lam-tit-escala, 1))`;
        const letra = parseFloat(getComputedStyle(titular).fontSize) || escalon;
        return caberEnLineas(titular.scrollHeight, letra, lineas);
      });
    // Un título corto tiene reservada una línea (`zonaDeLaEscena`): si su letra es más ancha de lo previsto, baja un escalón.
    const t = (raiz.hasAttribute("data-titular-corto") ? conLineas(1) : null) ?? conLineas(2);
    if (t === null) raiz.classList.add("is-titular-largo");
  }
  ponerLeyendaComun(raiz);
  // La pregunta sobre cada gráfico, antes que los gráficos: su alto es el que les deja a ellos.
  cortarRotulosDeEscena(raiz);
  if (raiz.dataset.disposicion) {
    // El mismo lugar que llega de la escena trae su alineación de fila: en foco no aplica.
    raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-arriba]").forEach((s) => {
      s.removeAttribute("data-arriba");
      s.style.removeProperty("--esc-desfase");
    });
    ajustarEscenaEnFoco(raiz);
  } else {
    ajustarBloquesDeEscena(raiz);
    alinearColumna(raiz);
  }
  // La cifra grande de una cifra destacada (o de una entrada en forma de cifra) baja su letra hasta entrar entera.
  ajustarLamina(raiz);
  // Las anotaciones se vuelven a medir sobre el dibujo ya ajustado (en pantalla y en la copia para imprimir).
  raiz.dispatchEvent(new Event(EVENTO_DE_AJUSTE));
  // La columna lateral (la tarjeta de diferencias) se alinea arriba con los gráficos ya ajustados.
  alinearLateral(raiz);
  // La línea de una relación, entre los dos gráficos ya en su lugar.
  trazarRelacion(raiz);
  // Dónde queda el cuerpo de cada gráfico que se puede poner en foco.
  marcarCuerpos(raiz);
  // La letra con que quedó cada gráfico: el vuelo siguiente sale de ella (`letraAnotada.ts`).
  anotarLetras(raiz);
}

export const EscenaDibujada = forwardRef<HTMLDivElement, EscenaDibujadaProps>(function EscenaDibujada(
  { fuente, resuelta, porGrupo, indice, movimientoReducido, ocultas, estatica = false, mapa = false, alOpcion, esperan, resaltados, lateral = null, foco = null, alFoco, enfocables },
  ref,
) {
  const { tablero, recorrido, categorias, imagenes, geo, errorDeGeo, listas, enunciados } = fuente;
  const e = resuelta.escena;
  const propia = useRef<HTMLDivElement | null>(null);
  // Un filtro sin rótulo propio en el tablero (uno puesto en vivo) se nombra con el recorte de su enunciado: "Sexo: Mujer".
  const rotuloDeFiltro = useMemo(() => {
    const delTablero = rotuloDeFiltroDe(tablero, categorias);
    return (f: Filtro): string => {
      const enunciado = enunciados?.[f.variable];
      if (rotuloPropioDelFiltro(tablero, f.variable) || !enunciado) return delTablero(f);
      return `${rotuloCorto(enunciado)}: ${categorias?.[f.variable]?.[f.codigo] ?? f.codigo}`;
    };
  }, [tablero, categorias, enunciados]);
  const rotuloDeVariable = (v: string): string => rotuloPropioDelFiltro(tablero, v) ?? (enunciados?.[v] ? rotuloCorto(enunciados[v]) : "otra pregunta");

  const contextoDe = useMemo(() => {
    const memo = new Map<string, ContextoDeBloque>();
    return (x: EntradaResuelta): ContextoDeBloque | null => {
      if (!x.original) return null;
      const clave = `${x.pagina?.id ?? "-"}|${JSON.stringify(x.filtro)}|${x.original.id}`;
      let c = memo.get(clave);
      if (!c) {
        c = contextoDeBloque({ tablero, filtro: x.filtro, modo: "lamina", movimientoReducido, pagina: x.pagina ?? undefined, bloque: x.original, categorias, imagenes, geo, errorDeGeo, listas });
        memo.set(clave, c);
      }
      return c;
    };
  }, [tablero, movimientoReducido, categorias, imagenes, geo, errorDeGeo, listas]);

  // En foco, en Presentar de la app, un mapa se acerca con sus botones.
  const acercar = foco !== null && alOpcion !== undefined;
  // Frente al total, en vivo: el pie de la escena dice qué es la raya, una vez; los bloques no lo repiten.
  const total = foco !== null || escenaDelGuion(e.id) !== e.id ? totalDeLaEscena(resuelta, porGrupo) : null;
  const totalEnElPie = total !== null;
  const contextoEnFoco = useMemo(() => {
    const memo = new WeakMap<ContextoDeBloque, ContextoDeBloque>();
    return (c: ContextoDeBloque | null): ContextoDeBloque | null => {
      if (!c || (!acercar && !totalEnElPie)) return c;
      const con = memo.get(c) ?? { ...c, ...(acercar ? { acercar: true } : {}), ...(totalEnElPie ? { totalEnElPie: true } : {}) };
      memo.set(c, con);
      return con;
    };
  }, [acercar, totalEnElPie]);

  // Un gráfico propio del recorrido sin el rótulo de su pregunta en la base se nombra por ella, no por su tipo.
  const nombreDe = (x: EntradaResuelta): string =>
    x.original ? tituloConSuPregunta(tituloDelBloque(x.original, rotulosDelBloque(tablero, x.pagina, x.original)), x.original, (v) => (enunciados?.[v] ? rotuloDeVariable(v) : null)) : "";
  const comparacion = e.composicion === "comparacion";
  const varios = resuelta.entradas.length > 1;
  // Sin titular escrito, una escena de un solo gráfico lleva el nombre del gráfico como titular: la franja del titular no
  // queda vacía sobre el dibujo y el nombre no se repite encima de él.
  const unico = !varios && !comparacion && e.composicion !== "pagina" ? resuelta.entradas[0] : undefined;
  const titularDeLaEscena = e.titular.trim() || (unico ? nombreDe(unico).trim() : "");
  // En foco el título ya nombra el gráfico: sobre el dibujo va el enunciado de su pregunta.
  const enunciadoDe = (x: EntradaResuelta): string | null => {
    const v = x.original?.consulta?.variables;
    const texto = v?.length === 1 ? (enunciados?.[v[0]] ?? "").trim() : "";
    return texto && texto !== foco?.titulo ? texto : null;
  };
  // La pregunta de un gráfico, para su nombre accesible: su enunciado o, sin él, su nombre.
  const preguntaDe = (x: EntradaResuelta): string => {
    const v = x.original?.consulta?.variables;
    return (v?.length === 1 ? (enunciados?.[v[0]] ?? "").trim() : "") || nombreDe(x);
  };
  const rotuloDe = (x: EntradaResuelta): string | null => {
    // El mismo gráfico sin comparar y comparado (`escenaDelPaso.ts`, gemelo): cada uno dice cuál es.
    const gemelo = !comparacion && resuelta.entradas.some((y) => y !== x && y.entrada.bloque === x.entrada.bloque);
    if (gemelo && e.estado.comparar) {
      const v = rotuloDeVariable(e.estado.comparar);
      return quedaSinComparar(x.entrada) ? "Sin comparar" : `Por ${v.charAt(0).toLocaleLowerCase("es")}${v.slice(1)}`;
    }
    if (foco) return enunciadoDe(x);
    if (e.composicion === "pagina") return null;
    if (comparacion) {
      const otra = resuelta.entradas.find((y) => y !== x);
      if (otra && otra.entrada.bloque === x.entrada.bloque) return x.filtro.length ? x.filtro.map(rotuloDeFiltro).join(" y ") : "Total del estudio";
      return nombreDe(x) || null;
    }
    // Un gráfico solo también lleva su pregunta encima (prototipo, `bq-titulo`), salvo que el titular ya la diga.
    const nombre = nombreDe(x).trim();
    if (!nombre || (!varios && mismoTexto(nombre, titularDeLaEscena))) return null;
    return nombre;
  };

  // Capa de presentación: columna junto al gráfico (si la composición la tiene) o franja al pie.
  // Con la columna lateral (la tarjeta de diferencias) no hay columna de texto: el gráfico toma el ancho que queda.
  // "Gráfico y texto" sin nada que poner en su columna se dibuja a todo el ancho (R17, `composicionDibujada`).
  const apoyo = e.apoyo.trim();
  const composicion = e.composicion ? composicionDibujada(e.composicion, piezasEnLaColumna(resuelta, apoyo, fuente.edicion === true)) : e.composicion;
  const conColumna = composicion === "uno-texto" && !lateral;
  const cifras: CifraConCarga[] = resuelta.cifras.map((c) => ({ ...c, carga: c.carga ? cargaEn(porGrupo, c.carga) : null, contexto: c.entrada ? contextoDe(c.entrada) : null }));
  const columna: PiezaDeTexto[] = [];
  const franja: PiezaDeTexto[] = [];
  const destino = (lugar: "texto" | "franja" | null): PiezaDeTexto[] => (conColumna && lugar !== "franja" ? columna : franja);
  for (const c of cifras) if (c.elemento.vista === "numero") destino(c.elemento.lugar).push({ tipo: "cifra", cifra: c });
  if (apoyo) (conColumna ? columna : franja).push({ tipo: "apoyo", texto: apoyo });
  for (const c of cifras) if (c.elemento.vista === "pictograma") destino(c.elemento.lugar).push({ tipo: "cifra", cifra: c });
  const formas: ElementoForma[] = [];
  const libres: ElementoImagen[] = [];
  for (const el of e.elementos) {
    if (el.tipo === "imagen" && el.caja === null) destino(null).push({ tipo: "imagen", elemento: el });
    else if (el.tipo === "imagen") libres.push(el);
    else if (el.tipo === "forma") formas.push(el);
    // Una cita sin texto solo se dibuja para editarla (con su texto de sitio): en Presentar, Lectura e impresión no.
    else if (el.tipo === "cita" && (fuente.edicion || citaConTexto(el))) destino(el.lugar).push({ tipo: "cita", elemento: el });
  }
  const enPagina = e.composicion === "pagina";
  // El tema de quien presenta (claro u oscuro) cambia el dibujo, no el recorrido (`vista/temaDeSala.ts`).
  const estilo = useEstiloConTema(recorrido.estilo);
  // Entre escalas lado a lado se reserva el renglón de su leyenda común (`leyendaComun.ts`), por el tipo de los gráficos y no por sus cifras (C2).
  const conLeyendaComun = !foco && !lateral && varios && !enPagina && resuelta.entradas.every((x) => x.original?.tipo === "escala" && !x.comparado);
  const reservado = conLeyendaComun ? ALTO_DE_LA_LEYENDA : 0;
  const zona = zonaDeLaEscena({ titular: titularDeLaEscena, subtitulo: e.subtitulo, escala: escalaDelTitular(estilo), arriba: reservado });
  const conFranja = !enPagina && franja.length > 0;

  const anotaciones = e.elementos.filter((el) => el.tipo === "anotacion");
  const lugaresAnot = lugaresDeAnotacion(resuelta);
  const anotadas = new Set([...lugaresAnot.keys()].filter((k) => anotaciones.some((a) => a.tipo === "anotacion" && resuelta.entradas.find((x) => x.clave === k)?.entrada.bloque === a.bloque)));
  const reparto: RepartoDeEscena = foco
    ? { bloques: repartirEnFoco(foco.claves, lateral !== null, foco.relacion, foco.repisa.length > 0), texto: null, franja: null }
    : repartoDe(fuente, resuelta, conFranja, anotadas, lateral?.ancho ?? 0, composicion, zona);
  const cajaLateral = lateral ? (foco ? cajaDeLaTarjetaEnFoco() : zonaConLateral(lateral.ancho).lateral) : null;
  const anchoBase = foco ? anchoDeLaBase(foco.repisa.length) : null;
  const lugarDe = new Map(reparto.bloques.map((b) => [b.clave, b]));

  // Anotaciones: el componente de las láminas, con los lugares `a` y `b` de esta escena.
  const anot = (() => {
    if (!anotaciones.length) return null;
    const piezaDe = (lado: "a" | "b"): PiezaDeLamina | null => {
      const x = resuelta.entradas.find((y) => lugaresAnot.get(y.clave) === lado);
      if (!x || !x.original || !x.vista) return null;
      const pagina: Pagina = x.pagina ?? { id: "", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [] };
      return { clave: lado, original: x.original, vista: x.vista, pagina, filtro: x.filtro, lado: comparacion ? lado : null };
    };
    const piezas: PiezasDeLamina = { a: piezaDe("a"), b: piezaDe("b"), corta: null, ficha: false, sinBloque: false };
    const cargas: Record<string, CargaDeBloque> = {};
    for (const lado of ["a", "b"] as const) {
      const x = resuelta.entradas.find((y) => lugaresAnot.get(y.clave) === lado);
      const c = x ? cargaEn(porGrupo, x.carga) : null;
      if (c && c.estado !== "no_publicado") cargas[lado] = c;
    }
    const lista: Anotacion[] = anotaciones.flatMap((el) => {
      if (el.tipo !== "anotacion") return [];
      const x = resuelta.entradas.find((y) => y.entrada.bloque === el.bloque && (!comparacion || y.entrada.lado === el.lado));
      const lado = x ? lugaresAnot.get(x.clave) : undefined;
      if (!lado) return [];
      return [{ id: el.id, tipo: el.estilo, ancla: el.ancla, ancla_fin: el.ancla_fin, lado, nota: el.texto, dx: el.dx, dy: el.dy }];
    });
    // `Anotaciones` lee del paso solo sus anotaciones y la opción destacada.
    const paso: Paso = { ...pasoDeEscena(e, indiceDeEscenas(tablero.paginas, [recorrido])), anotaciones: lista, enfasis: e.estado.resaltada };
    const x = piezas.a;
    return { paso, piezas, cargas, rotulos: x ? rotulosDelBloque(tablero, x.pagina, x.original) : {} };
  })();

  // La opción resaltada se marca tras cada pintura (los bloques vuelven a dibujar sus filas al llegar las cifras). Al
  // llegar a la escena, las demás bajan un escalón durante el vuelo y después al atenuado (`enfasisGuiado.ts`).
  useLayoutEffect(() => {
    if (propia.current) marcarResaltada(propia.current, e.estado.resaltada, !movimientoReducido && !estatica);
  });
  useLayoutEffect(() => {
    if (estatica && propia.current) ajustarEscena(propia.current);
  }, [estatica, resuelta, porGrupo]);
  // D4: un bloque cuyo dibujo cambió después de su ajuste (sus cifras llegaron en pleno vuelo y el vuelo terminó entre
  // la pintura y el efecto que debía reajustarlo) quedaba con la escala de su señal de carga y pisaba el titular y el
  // pie. Al terminar los movimientos en curso, si algún bloque pide más que su lugar, la escena se vuelve a ajustar.
  useEffect(() => {
    const el = propia.current;
    if (!el || estatica) return undefined;
    return vigilarDesbordes(el, () => ajustarEscena(el));
  }, [estatica, resuelta, porGrupo, foco, lateral]);
  // La columna lateral y los gráficos se vuelven a alinear cuando cambia el alto de la tarjeta o el del dibujo de un
  // gráfico (que termina de ajustarse después del vuelo y de la llegada de sus cifras).
  const conLateral = cajaLateral !== null;
  useEffect(() => (propia.current && conLateral ? vigilarLateral(propia.current) : undefined), [conLateral, resuelta, porGrupo]);
  // Una cifra que cambia junto a su barra aparece cuando la barra llega (nunca una etiqueta nueva junto a una barra vieja).
  useCifrasQueEsperan(propia, !movimientoReducido && !estatica);

  const bases: BaseDeBloque[] = [];
  for (const x of resuelta.entradas) {
    const c = cargaEn(porGrupo, x.carga);
    // Una entrada en forma de cifra no dibuja el pie de su bloque: su base solo puede ir en el pie de la escena.
    // En foco, dos o una relación, todas las bases van en el pie de la escena.
    const enSuPie = !foco && (x.comparado || (x.entrada.forma !== "cifra" && x.entrada.forma !== "cifras"));
    if (c.estado === "listo" && c.resultado && baseDelResultado(c.resultado) !== null && x.carga) bases.push({ nombre: foco ? nombreDe(x) : (rotuloDe(x) ?? nombreDe(x)), base: baseDelResultado(c.resultado) ?? 0, pequena: c.resultado.avisos.some((a) => a.codigo === "base_pequena"), enSuPie });
  }
  const textoDeBase = textoDeBaseDeEscena(bases);
  // La base no se apaga (inventario del 2026-11-25, 2.3b): mientras la escena espera sus cifras se ve la anterior,
  // atenuada, y al llegar la nueva su número cuenta (`cifrasQueEsperan.ts`). Nunca el pie vacío entre dos escenas.
  const esperaCifras = resuelta.entradas.some((x) => {
    const c = cargaEn(porGrupo, x.carga);
    return x.carga !== null && (c.estado === "cargando" || (c.estado === "listo" && c.esperando === true));
  });
  const baseAnterior = useRef<string | null>(null);
  const baseVisible = textoDeBase ?? (esperaCifras ? baseAnterior.current : null);
  const baseEnEspera = baseVisible !== null && (textoDeBase === null || esperaCifras || !!esperan?.size);
  useLayoutEffect(() => {
    if (textoDeBase !== null) baseAnterior.current = textoDeBase;
  }, [textoDeBase]);
  // Una sola base para todos los bloques: va una vez, en el pie de la escena; los bloques no la repiten.
  const baseComun = bases.length > 0 && (foco !== null || new Set(bases.map((b) => b.base)).size === 1);
  const fichas = foco ? [] : fichasDelEstado(e, rotuloDeFiltro, rotuloDeVariable);
  const pagina = e.encuadre.pagina ? tablero.paginas.find((p) => p.id === e.encuadre.pagina) : undefined;
  const titular = titularDeLaEscena;
  // El antetítulo escrito manda (R6); sin él, la ceja dice la página o el tablero, salvo que el título ya empiece así.
  const antetitulo = e.antetitulo.trim();
  const subtitulo = e.subtitulo.trim();
  const cejaCruda = pagina?.nombre.trim() || tablero.identidad.titulo.trim();
  const ceja = antetitulo || (cejaCruda && !titular.toLocaleLowerCase("es").startsWith(cejaCruda.toLocaleLowerCase("es")) ? cejaCruda : "");
  const logo = tablero.identidad.logos[0];
  const srcLogo = logo ? imagenes?.[logo.id] : undefined;
  const patron = recorrido.patron;
  const estudio = patron.estudio ? tablero.identidad.titulo.trim() : "";

  const enEscena = new Set(resuelta.entradas.map((x) => x.entrada.bloque));
  const esperaTodo = esperan ? [...esperan].some((id) => !enEscena.has(id)) : false;
  const espera = (x: EntradaResuelta): boolean => !!esperan?.size && (esperaTodo || esperan.has(x.entrada.bloque));
  // Los gráficos comparados de la escena toman una misma forma: si uno necesita el mapa de calor, todos.
  const formaComun = formaDeLaEscena(
    resuelta.entradas.flatMap((x): FormaComparada[] => {
      const lugar = lugarDe.get(x.clave);
      const f = x.comparado && lugar && !lugar.tenue ? formaQueCabe(x, cargaEn(porGrupo, x.carga), lugar, x.total ? cargaEn(porGrupo, x.total) : null, listas) : null;
      return f ? [f] : [];
    }),
  );
  const marcaDe = (x: EntradaResuelta): Resaltado => resaltados?.[x.clave] ?? resaltados?.[x.entrada.bloque] ?? null;
  const dibujarBloque = (x: EntradaResuelta, lugar: LugarDeBloque, carga: CargaDeEscena, rotulo: string | null): ReactNode => (
    <BloqueDeEscena
      key={x.clave}
      entrada={x}
      lugar={lugar}
      carga={carga}
      contexto={contextoEnFoco(contextoDe(x))}
      rotulo={rotulo}
      nota={x.sinComparar ? sinCompararEnLlano(x.sinComparar) : null}
      claveDeAnotacion={lugaresAnot.get(x.clave)}
      prioridad={prioridadDeFilas(resuelta, x, carga, marcaDe(x)?.codigo ?? null)}
      avisoSinBloque={fuente.avisoSinBloque ?? AVISO_SIN_BLOQUE}
      oculto={ocultas?.has(x.clave)}
      alOpcion={lugar.tenue ? undefined : alOpcion}
      marca={lugar.tenue ? null : marcaDe(x)}
      esperando={!lugar.tenue && (espera(x) || (carga.estado === "listo" && carga.esperando === true))}
      formaComun={formaComun}
      cargaTotal={x.total ? cargaEn(porGrupo, x.total) : null}
      alFoco={alFoco && (!foco || foco.claves.length > 1) && !lugar.tenue && enfocables?.has(x.clave) ? () => alFoco(x.clave) : undefined}
      enfocable={alFoco !== undefined && !lugar.tenue && enfocables?.has(x.clave) === true}
      nombre={nombreDe(x)}
      aLaVista={foco && !lugar.tenue && foco.claves.includes(x.clave) ? { pregunta: preguntaDe(x) } : null}
    />
  );
  // La línea de una relación: entre los dos en foco o, en una escena de dos gráficos lado a lado, la que se deduce.
  const relacion = (() => {
    if (lateral) return null;
    if (!foco) return relacionDeLaEscena(resuelta);
    const [a, b] = foco.relacion ? foco.claves.map((k) => resuelta.entradas.find((x) => x.clave === k)) : [];
    return a && b ? relacionEntre(a, b) : null;
  })();
  // La escena citaba un bloque que el origen no trae: lo dice en su zona en vez de mostrar otra cosa.
  const ausente = fuente.conAusentes?.(e) === true;
  const columnaCaja: Caja | null = conColumna ? reparto.texto : null;

  return (
    <div
      ref={(el) => {
        propia.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      className="tb-tablero tb-lam tb-esc"
      data-escena={e.id}
      data-composicion={composicion ?? undefined}
      data-estilo={estilo}
      data-paleta={atributoDePaleta(paletaDe(recorrido))}
      data-forma={atributoDeForma(formaDe(recorrido))}
      data-margen={patron.margen}
      data-tb-tema={esEstiloOscuro(estilo) ? "oscuro" : undefined}
      data-enfasis-activo={e.estado.resaltada ? "" : undefined}
      data-titular-corto={!foco && zona.y - reservado < ZONA.y && titular.length <= LETRAS_POR_LINEA ? "" : undefined}
      data-varios={varios ? "" : undefined}
      data-base-comun={baseComun ? "" : undefined}
      data-disposicion={foco ? (foco.claves.length > 1 ? (foco.relacion ? "relacion" : "dos") : "foco") : undefined}
      data-lateral={lateral && !foco ? reparto.bloques.filter((b) => !b.tenue).length : undefined}
      style={{ "--lam-ancho": `${ANCHO_DE_ESCENA}px`, "--lam-alto": `${ALTO_DE_ESCENA}px` } as CSSProperties}
    >
      {foco?.marco}
      {foco ? null : (
      <header className="tb-esc-cab">
        {ceja || fichas.length ? (
          <span className="tb-esc-ceja">
            {ceja ? <span className="tb-esc-ceja-txt">{ceja}</span> : null}
            {fichas.map((f) => (
              <span key={f} className="tb-esc-ficha">
                {f}
              </span>
            ))}
          </span>
        ) : null}
        {titular ? <h2 className="tb-esc-titular">{titular}</h2> : null}
        {subtitulo ? <p className="tb-esc-subtitulo">{subtitulo}</p> : null}
      </header>
      )}
      {ausente ? (
        <div className="tb-esc-bloque tb-lam-slot is-vacio" style={{ left: `${zona.x}px`, top: `${zona.y}px`, width: `${zona.w}px`, height: `${zona.h}px` }}>
          <EstadoVacio titulo={(fuente.avisoSinBloque ?? AVISO_SIN_BLOQUE).titulo} detalle={(fuente.avisoSinBloque ?? AVISO_SIN_BLOQUE).detalle} />
        </div>
      ) : null}
      <div hidden={ausente || undefined} className="tb-esc-bloques" data-qa-geometry-group={`escena-${e.id}`} data-qa-geometry-contract={e.composicion === "comparacion" || e.composicion === "dos-lado" || e.composicion === "tres-fila" || e.composicion === "cuatro-rejilla" ? "equal" : "intrinsic"}>
        {[...resuelta.entradas, ...resuelta.restoDePagina].map((x) => {
          const lugar = lugarDe.get(x.clave);
          return lugar ? dibujarBloque(x, lugar, cargaEn(porGrupo, x.carga), lugar.tenue ? nombreDe(x) || null : rotuloDe(x)) : null;
        })}
      </div>
      {/* La llena el ajuste (`leyendaComun.ts`) cuando todos los gráficos usan la misma lista de respuestas. */}
      {conLeyendaComun ? <div className="tb-esc-leyenda" aria-hidden="true" style={{ top: `${zona.y - ALTO_DE_LA_LEYENDA}px` }} /> : null}
      {relacion ? <Relacion relacion={relacion} /> : null}
      {lateral && cajaLateral ? (
        <div
          className="tb-esc-lateral"
          data-esc-clave={lateral.clave}
          style={{ left: `${cajaLateral.x}px`, top: `${cajaLateral.y}px`, width: `${cajaLateral.w}px`, height: `${cajaLateral.h}px` }}
        >
          {lateral.nodo}
        </div>
      ) : null}
      {columnaCaja && columna.length ? (
        <div className="tb-esc-columna" style={{ left: `${columnaCaja.x}px`, top: `${columnaCaja.y}px`, width: `${columnaCaja.w}px`, maxHeight: `${columnaCaja.h}px` }}>
          <PiezasDeTexto piezas={columna} imagenes={imagenes} edicion={fuente.edicion} />
        </div>
      ) : null}
      {reparto.franja ? (
        <div className="tb-esc-franja" style={{ left: `${reparto.franja.x}px`, top: `${reparto.franja.y}px`, width: `${reparto.franja.w}px`, height: `${reparto.franja.h}px` }}>
          <PiezasDeTexto piezas={franja} imagenes={imagenes} edicion={fuente.edicion} />
        </div>
      ) : null}
      <CapaLibre formas={formas} imagenes={libres} src={imagenes} />
      {anot ? (
        <Anotaciones
          key={e.id}
          paso={anot.paso}
          piezas={anot.piezas}
          cargas={anot.cargas}
          rotulos={anot.rotulos}
          minimo={tablero.minimo_casos}
          modo="presentar"
          lamina={propia}
          area={lateral || foco ? ZONA : zona}
        />
      ) : null}
      {foco ? <Repisa piezas={foco.repisa} alFoco={foco.alFoco} alLado={foco.alLado} /> : null}
      <footer className="tb-esc-pie">
        <span className="tb-esc-base" data-esperando={baseEnEspera ? "" : undefined} style={anchoBase === null ? undefined : ({ "--base-ancho": `${anchoBase}px` } as CSSProperties)}>
          {baseVisible ?? ""}
          {total !== null ? (
            <span className="tb-esc-base-total">
              <i aria-hidden="true" />
              {textoDelTotal(total)}
            </span>
          ) : null}
        </span>
        <span className="tb-esc-pie-der">
          {mapa && pagina && !foco ? (
            <MapaDelTablero
              pagina={pagina}
              enEscena={new Set(resuelta.entradas.filter((x) => x.pagina?.id === pagina.id).map((x) => x.entrada.bloque))}
              principal={e.composicion !== "pagina" && e.composicion !== "comparacion" ? (resuelta.entradas[0]?.entrada.bloque ?? null) : null}
            />
          ) : null}
          {estudio ? <span className="tb-esc-estudio">{estudio}</span> : null}
          {patron.numero ? (
            <span className="tb-lam-num">
              <b>{dosCifras(indice + 1)}</b>
              <i>{`/ ${dosCifras(recorrido.pasos.length)}`}</i>
            </span>
          ) : null}
        </span>
      </footer>
      {patron.logo === "arriba" && srcLogo ? (
        <span className="tb-lam-logo" data-pos="arriba">
          <LogoDelEstudio src={srcLogo} alt={logo?.alt || "Logo del estudio"} />
        </span>
      ) : null}
    </div>
  );
});
