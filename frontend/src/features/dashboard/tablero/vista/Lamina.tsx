/**
 * Una lámina de un recorrido (ADR 0151, etapa E7; prototipo aprobado, `laminas.js`,
 * `L.html`, `L.montar`; capturas `22-v14-rec-*`, `22-v14-rec2-*`, `22-v16-rec-*`).
 *
 * La lámina se compone a 1280 x 720 y se escala entera a su marco con `transform`
 * (como una diapositiva): la misma composición sirve para la miniatura de la tira, el
 * escenario del editor y la presentación a pantalla completa. Cada maqueta
 * (`maquetas/`) coloca bloques reales del tablero con las cifras que el motor publica
 * con el filtro del paso; la lámina no calcula nada.
 *
 * Tres estilos de presentación (editorial, sala, acento) cambian fondo, tipografía del
 * titular, acento, pie y numeración de todo el recorrido. La nota del expositor nunca
 * se dibuja aquí.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`; solo
 * tokens de `tokens.css`, `tokens-datos.css`, `movimiento.css` y `tipografia.css`.
 */

import { atributoDePaleta, esEstiloOscuro, paletaDe } from "../modelo/paletasDeRecorrido";
import { atributoDeForma, formaDe } from "../modelo/formasDeRecorrido";
import { useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties, type RefObject } from "react";
import "../bloques/animacion/animacion.css";
import "../bloques/bloques.css";
import "../lector/publicado/tema.css";
import { contextoDeBloque, type CargaDeBloque, type EtiquetasDeCategorias, type ListasDePreguntas } from "../modelo/contratoVista";
import type { GeoDelTablero } from "../modelo/geo";
import { conEnunciados, MAQUETAS_CON_GRAFICO, piezasDeLamina, type PiezaDeLamina, type PiezasDeLamina } from "../modelo/maquetas";
import type { EstiloRecorrido, Filtro, Paso, Recorrido, Tablero } from "../modelo/tipos";
import { Anotaciones } from "./Anotaciones";
import type { AvisoSinBloque, DatosDelEstudio, MaquetaProps, ModoDeLamina } from "./maquetas/comun";
import { MAQUETAS } from "./maquetas/registro";
import "./laminas.css";
import "./estilosDeLamina.css";
import "./aperturas.css";
import { useEstiloConTema } from "./temaDeSala";
import { rotuloPropioDelFiltro, rotulosDelBloque } from "../modelo/bases";
import { CapaLibre, libresDeLaEscena } from "../escenas/CapaDePresentacion";
import { LogoDelEstudio } from "../lector/publicado/logos/LogoDelEstudio";

const SIN_ROTULOS: Readonly<Record<string, string>> = {};

export type { AvisoSinBloque, DatosDelEstudio, ModoDeLamina } from "./maquetas/comun";

export const ANCHO_DE_LAMINA = 1280;
export const ALTO_DE_LAMINA = 720;

export type LaminaProps = {
  tablero: Tablero;
  recorrido: Recorrido;
  paso: Paso;
  /** Posición de la lámina en el recorrido, desde 0. */
  indice: number;
  /** Carga de cada lugar de la lámina por su clave (`a`, `b`) y la de la ficha (`ficha`). */
  cargas: Readonly<Record<string, CargaDeBloque>>;
  estudio: DatosDelEstudio;
  modo: ModoDeLamina;
  /** Otro estilo que el del recorrido (la muestra del selector de estilo). */
  estilo?: EstiloRecorrido;
  movimientoReducido: boolean;
  categorias?: EtiquetasDeCategorias;
  imagenes?: Readonly<Record<string, string>>;
  geo?: GeoDelTablero | null;
  errorDeGeo?: string;
  listas?: ListasDePreguntas;
  /** Enunciado de cada pregunta, para repetirla junto a una cifra o un gráfico. */
  enunciados?: Readonly<Record<string, string>>;
  /**
   * Construcción por partes al presentar: se ven las partes hasta esta (1 el titular, 2 el bloque, 3 el texto, 4 el
   * énfasis, 5 las anotaciones). Sin ella, la lámina entera.
   */
  hasta?: number;
  /** En el editor: una llamada se soltó en otro lugar (desplazamiento desde su dato). */
  alMoverAnotacion?: (id: string, dx: number, dy: number) => void;
  /** Lo que dice el lugar de un bloque que la lámina no encuentra. Sin él, el aviso del editor. */
  avisoSinBloque?: AvisoSinBloque;
  className?: string;
};

/** Parte de la construcción en que entra el énfasis y en que entran las anotaciones (prototipo, `ENF_PARTE`, `ANOT_PARTE`). */
export const PARTE_DEL_ENFASIS = 4;
export const PARTE_DE_LAS_ANOTACIONES = 5;

/** Partes de una lámina ya dibujada, en orden (las que tienen algo: el titular, el bloque, el texto, el énfasis, las anotaciones). */
export function partesDeLaLamina(marco: Element): number[] {
  return [...new Set([...marco.querySelectorAll<HTMLElement>("[data-parte]")].map((e) => Number(e.dataset.parte) || 1))].sort((a, b) => a - b);
}

/** "Sexo: Mujer", o la categoría sola si el documento no rotula la pregunta (nunca el nombre interno). */
export function rotuloDeFiltroDe(tablero: Tablero, categorias: EtiquetasDeCategorias | undefined) {
  return (f: Filtro): string => {
    const cat = categorias?.[f.variable]?.[f.codigo] ?? f.codigo;
    const nombre = rotuloPropioDelFiltro(tablero, f.variable);
    return nombre ? `${nombre}: ${cat}` : cat;
  };
}

/** Escala la lámina de 1280 px al ancho de su marco: `--k` en el marco. */
function useEscala(marco: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const el = marco.current;
    if (!el) return undefined;
    const fijar = () => {
      const w = el.clientWidth;
      if (w) el.style.setProperty("--k", String(w / ANCHO_DE_LAMINA));
    };
    fijar();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(fijar);
    ro.observe(el);
    return () => ro.disconnect();
  }, [marco]);
}

const MIN_ZOOM = 0.7;

/** Filas de un bloque que una lámina puede dejar fuera cuando no caben ni con la escala mínima. */
const FILAS_DE_BLOQUE = ".tb-barras > .tb-barra, .tb-escala > li, .tb-cruce > li, .tb-agrupadas > li, .tb-dona-ley > li:not(.tb-dona-otras), .tb-radar-valores > li, .tb-mapa-numeros > li, .tb-tabla tbody > tr";
/** Cajas que recortan sus propias filas dentro del cuerpo. */
const CAJAS_DE_FILAS = ".tb-dona-ley, .tb-radar-valores, .tb-mapa-numeros, .tb-tabla-marco";
/** Alto que se reserva al pie del cuerpo para decir cuántas filas quedaron fuera. */
const RESERVA_DE_LA_NOTA = 22;

/**
 * Una lámina no se desplaza: las filas que no caben enteras se ocultan (`data-fuera`) y el cuerpo dice cuántas
 * son (`data-quedan`, que la hoja escribe como "y 13 más"). Lo que no es una fila y no cabe se desvanece al pie
 * (`data-recorta`). Mide por layout; si todo cabe no deja marca.
 */
export function marcarLoQueNoCabe(cuerpo: HTMLElement): void {
  cuerpo.removeAttribute("data-quedan");
  cuerpo.removeAttribute("data-recorta");
  const filas = [...cuerpo.querySelectorAll<HTMLElement>(FILAS_DE_BLOQUE)];
  for (const f of filas) f.removeAttribute("data-fuera");
  if (cuerpo.scrollHeight <= cuerpo.clientHeight + 2 && ![...cuerpo.querySelectorAll<HTMLElement>(CAJAS_DE_FILAS)].some((c) => c.scrollHeight > c.clientHeight + 2)) return;
  const fondo = cuerpo.getBoundingClientRect().bottom - RESERVA_DE_LA_NOTA;
  let fuera = 0;
  for (const f of filas) {
    const caja = f.closest<HTMLElement>(CAJAS_DE_FILAS);
    const limite = caja ? Math.min(caja.getBoundingClientRect().bottom, fondo) : fondo;
    if (f.getBoundingClientRect().bottom > limite + 1) {
      f.dataset.fuera = "si";
      fuera += 1;
    }
  }
  if (fuera) cuerpo.dataset.quedan = String(fuera);
  // Sin filas que contar (un texto largo, un dibujo): lo que no cabe se desvanece al pie en lugar de cortarse en seco.
  else if (cuerpo.scrollHeight > cuerpo.clientHeight + 2) cuerpo.dataset.recorta = "si";
}
const MIN_CIFRA = 40;

/** Escalones con que la ficha técnica se compacta en una lámina: letra e interlineado menores y, el último, dos columnas. */
export const ESCALONES_DE_FICHA = 3;

/**
 * La ficha técnica cabe siempre en el área útil de su lámina: si con su letra de partida no entra, se compacta por
 * escalones (`data-compacta`, que lee `laminas.css`) hasta que entra. Mide por layout.
 */
export function ajustarFicha(slot: HTMLElement): void {
  const bloque = slot.querySelector<HTMLElement>(".tb-bloque");
  const cuerpo = slot.querySelector<HTMLElement>(".tb-bloque-cuerpo");
  const sobra = (el: HTMLElement | null) => !!el && el.scrollHeight > el.clientHeight + 1;
  for (let paso = 0; paso <= ESCALONES_DE_FICHA; paso += 1) {
    if (paso === 0) slot.removeAttribute("data-compacta");
    else slot.dataset.compacta = String(paso);
    if (!sobra(bloque) && !sobra(cuerpo)) break;
  }
}

/**
 * Ajusta el contenido a sus cajas, midiendo por layout dentro de la lámina de 1280 px
 * (la escala del marco no cuenta): un bloque que no cabe baja su zoom hasta caber, y una
 * cifra grande baja su letra hasta que entra entera, con el signo (W1, C4).
 */
export function ajustarLamina(raiz: HTMLElement): void {
  raiz.querySelectorAll<HTMLElement>('.tb-lam-slot[data-clave="ficha"]').forEach(ajustarFicha);
  raiz.querySelectorAll<HTMLElement>(".tb-lam-bloque[data-zoom]").forEach((b) => {
    const z0 = Number(b.dataset.zoom) || 1;
    let z = z0;
    b.style.setProperty("--lam-zoom", String(z));
    // El bloque llena su lugar; si su contenido no cabe, desborda dentro de él (medido en sus mismas unidades).
    const dentro = b.firstElementChild instanceof HTMLElement ? b.firstElementChild : b;
    const cuerpo = b.querySelector<HTMLElement>(".tb-bloque-cuerpo");
    const sobra = (el: HTMLElement | null) => !!el && (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2);
    // La leyenda de la dona y los valores del radar recortan sus propias filas: antes de dejar filas fuera, se baja la
    // escala. La lista de áreas de un mapa no: el mapa es el protagonista y conserva su tamaño; la lista dice cuántas faltan.
    const cajas = [...b.querySelectorAll<HTMLElement>(".tb-dona-ley, .tb-radar-valores")];
    const desborda = () => sobra(dentro) || sobra(cuerpo) || cajas.some((c) => c.scrollHeight > c.clientHeight + 2);
    for (let i = 0; i < 14 && z > MIN_ZOOM && desborda(); i += 1) {
      z = Math.max(MIN_ZOOM, z - 0.05);
      b.style.setProperty("--lam-zoom", String(z));
    }
    if (cuerpo) marcarLoQueNoCabe(cuerpo);
  });
  raiz.querySelectorAll<HTMLElement>(".tb-lam-slot.is-cifra .tb-cifra-num, .tb-lam-slot.is-tres .tb-cifra-num, .tb-lam-portada-cifra b").forEach((n) => {
    n.style.removeProperty("font-size");
    const caja = n.closest<HTMLElement>(".tb-cifra, .tb-lam-portada-cifra");
    if (!caja) return;
    // El ancho útil es el de la caja sin su relleno: con el relleno contado, la cifra pasaba el borde de su columna.
    const estilo = getComputedStyle(caja);
    const util = caja.clientWidth - (parseFloat(estilo.paddingLeft) || 0) - (parseFloat(estilo.paddingRight) || 0);
    let tam = parseFloat(getComputedStyle(n).fontSize) || 0;
    for (let i = 0; i < 16 && tam > MIN_CIFRA && n.scrollWidth > util + 1; i += 1) {
      tam *= 0.92;
      n.style.fontSize = `${tam}px`;
    }
  });
  // Tres cifras en fila se leen como un conjunto: todas con la letra de la que menos cabe. Cada una ajustada por su
  // cuenta dejaba "612" a 84 px junto a "57.4 %" a 51 px, y la fila parecía de tres tamaños distintos.
  raiz.querySelectorAll<HTMLElement>(".tb-lam-slot.is-tres").forEach((slot) => {
    const nums = [...slot.querySelectorAll<HTMLElement>(".tb-cifra-num:not(.is-conteo):not(.is-sin)")];
    if (nums.length < 2) return;
    const menor = Math.min(...nums.map((n) => parseFloat(getComputedStyle(n).fontSize) || Infinity));
    if (!Number.isFinite(menor)) return;
    nums.forEach((n) => { n.style.fontSize = `${menor}px`; });
  });
}

/** Lo que una lámina vigila para volver a medirse: sus lugares, lo que cada bloque dibuja y las cajas que recortan filas. */
const LO_QUE_SE_VIGILA = `.tb-lam-slot, .tb-bloque-cuerpo > *, ${CAJAS_DE_FILAS}`;

/**
 * Vuelve a llamar a `ajustar` (una vez por cuadro) cuando algo de la lámina cambia de tamaño o cuando llega contenido
 * después de dibujarla: la lista de áreas de un mapa aparece cuando llegan sus contornos, y medida una sola vez, antes, la
 * nota decía "y 3 más" con las diez filas a la vista. Lo que llega después también se vigila. Devuelve cómo dejar de vigilar.
 */
export function vigilarLamina(el: HTMLElement, ajustar: () => void): () => void {
  let cuadro = 0;
  const pedir = () => {
    cancelAnimationFrame(cuadro);
    cuadro = requestAnimationFrame(ajustar);
  };
  const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(pedir);
  const vistos = new WeakSet<Element>();
  const vigilar = () => {
    if (!ro) return;
    el.querySelectorAll(LO_QUE_SE_VIGILA).forEach((s) => {
      if (vistos.has(s)) return;
      vistos.add(s);
      ro.observe(s);
    });
  };
  vigilar();
  // Solo lo que entra o sale: `ajustar` escribe atributos y estilos, que aquí no cuentan (no se llama a sí mismo).
  const mo =
    typeof MutationObserver === "undefined"
      ? null
      : new MutationObserver(() => {
          vigilar();
          pedir();
        });
  mo?.observe(el, { childList: true, subtree: true });
  return () => {
    cancelAnimationFrame(cuadro);
    ro?.disconnect();
    mo?.disconnect();
  };
}

export function Lamina(props: LaminaProps) {
  const { tablero, recorrido, paso, indice, cargas, modo, movimientoReducido } = props;
  // El tema de quien presenta (claro u oscuro) cambia el dibujo, no el recorrido (`temaDeSala.ts`).
  const estilo = useEstiloConTema(props.estilo ?? recorrido.estilo);
  const marco = useRef<HTMLDivElement | null>(null);
  const lamina = useRef<HTMLDivElement | null>(null);
  useEscala(marco);
  // Una miniatura no recibe foco ni clics: es una imagen de la lámina (React 18 no conoce `inert` como prop).
  useLayoutEffect(() => {
    const el = marco.current;
    if (!el) return;
    if (modo === "mini") el.setAttribute("inert", "");
    else el.removeAttribute("inert");
  }, [modo]);
  const { enunciados } = props;
  // Una pregunta sin rótulo se nombra con el corto de su enunciado, nunca con su nombre interno.
  const piezas = useMemo((): PiezasDeLamina => {
    const crudas = piezasDeLamina(tablero, paso);
    const nombrar = (x: PiezaDeLamina | null) => (x ? { ...x, vista: conEnunciados(x.vista, rotulosDelBloque(tablero, x.pagina, x.original), enunciados) } : null);
    return { ...crudas, a: nombrar(crudas.a), b: nombrar(crudas.b), corta: nombrar(crudas.corta) };
  }, [tablero, paso, enunciados]);
  const rotuloDeFiltro = useMemo(() => rotuloDeFiltroDe(tablero, props.categorias), [tablero, props.categorias]);
  const { categorias, imagenes, geo, errorDeGeo, listas } = props;
  const contextoDe = useMemo(() => {
    const memo = new Map<string, ReturnType<typeof contextoDeBloque>>();
    return (pieza: PiezaDeLamina) => {
      const clave = `${pieza.clave}|${JSON.stringify(pieza.filtro)}`;
      let c = memo.get(clave);
      if (!c) {
        c = contextoDeBloque({ tablero, filtro: pieza.filtro, modo: "lamina", movimientoReducido: movimientoReducido || modo === "mini", pagina: pieza.pagina, categorias, imagenes, geo, errorDeGeo, listas });
        memo.set(clave, c);
      }
      return c;
    };
  }, [tablero, movimientoReducido, modo, categorias, imagenes, geo, errorDeGeo, listas]);
  const contextoDeFicha = useMemo(
    () => contextoDeBloque({ tablero, filtro: [], modo: "lamina", movimientoReducido: true, categorias }),
    [tablero, categorias],
  );

  // Se ajusta al cambiar las cifras y cuando el contenido cambia de tamaño o llega después (un mapa que termina de dibujarse).
  useEffect(() => {
    const el = lamina.current;
    if (!el) return undefined;
    ajustarLamina(el);
    return vigilarLamina(el, () => ajustarLamina(el));
  }, [cargas, paso, estilo]);

  const Maqueta = MAQUETAS[paso.maqueta];
  const p: MaquetaProps = {
    tablero,
    recorrido,
    paso,
    indice,
    piezas,
    cargas,
    estudio: props.estudio,
    modo,
    contextoDe,
    contextoDeFicha,
    imagenes,
    rotuloDeFiltro,
    enunciados: props.enunciados,
    avisoSinBloque: props.avisoSinBloque,
  };
  const logo = tablero.identidad.logos[0];
  const srcLogo = logo ? imagenes?.[logo.id] : undefined;
  // En la portada (toda forma) y en el cierre de una forma que no es la clásica, los logos van en el lugar que la forma les reserva.
  const logosEnLaForma = paso.maqueta === "portada" || (formaDe(recorrido) !== "clasica" && paso.maqueta === "cierre");
  const conLogo = !logosEnLaForma && (recorrido.patron.logo === "arriba" || (recorrido.patron.logo === "abajo" && paso.maqueta === "portada"));
  const oscuro = esEstiloOscuro(estilo);
  const conMarcas = MAQUETAS_CON_GRAFICO.has(paso.maqueta) && (paso.anotaciones.length > 0 || paso.enfasis !== null);
  const hasta = props.hasta;
  const enfasisActivo = paso.enfasis !== null && (hasta === undefined || hasta >= PARTE_DEL_ENFASIS);
  // La imagen con caja y las formas de la escena, también en una escena con clase (portada, separador, cierre, metodología, texto, imagen).
  const libres = libresDeLaEscena(paso.escena?.elementos ?? [], { sinLaDeLaMaqueta: paso.maqueta === "imagen" });
  return (
    <div
      ref={marco}
      className={`tb-lam-marco${props.className ? ` ${props.className}` : ""}`}
      data-lam={paso.id}
      data-modo-lamina={modo}
      aria-hidden={modo === "mini" ? true : undefined}
    >
      <div
        ref={lamina}
        className="tb-tablero tb-lam"
        data-maqueta={paso.maqueta}
        data-estilo={estilo}
        data-paleta={atributoDePaleta(paletaDe(recorrido))}
        data-forma={atributoDeForma(formaDe(recorrido))}
        data-margen={recorrido.patron.margen}
        data-alinear={paso.alinear ?? "izquierda"}
        data-tb-tema={oscuro ? "oscuro" : undefined}
        data-hasta={hasta !== undefined && hasta < PARTE_DE_LAS_ANOTACIONES ? hasta : undefined}
        data-enfasis-activo={conMarcas && enfasisActivo ? "" : undefined}
        style={{ "--lam-ancho": `${ANCHO_DE_LAMINA}px`, "--lam-alto": `${ALTO_DE_LAMINA}px` } as CSSProperties}
      >
        <Maqueta {...p} />
        {conMarcas ? (
          <>
            {paso.enfasis ? <span className="tb-lam-enf-paso" data-parte={PARTE_DEL_ENFASIS} hidden /> : null}
            <Anotaciones
              paso={paso}
              piezas={piezas}
              cargas={cargas}
              rotulos={piezas.a ? rotulosDelBloque(tablero, piezas.a.pagina, piezas.a.original) : SIN_ROTULOS}
              minimo={tablero.minimo_casos}
              modo={modo}
              lamina={lamina}
              alMover={props.alMoverAnotacion}
            />
          </>
        ) : null}
        <CapaLibre formas={libres.formas} imagenes={libres.imagenes} src={imagenes} />
        {conLogo && srcLogo ? (
          <span className="tb-lam-logo" data-pos={recorrido.patron.logo}>
            <LogoDelEstudio src={srcLogo} alt={logo?.alt || "Logo del estudio"} />
          </span>
        ) : conLogo && modo === "escenario" ? (
          <span className="tb-lam-logo is-lugar" data-pos={recorrido.patron.logo} aria-label="Lugar del logo">
            <span aria-hidden="true" className="tb-lam-logo-forma" />
            <b>Logo</b>
          </span>
        ) : null}
      </div>
    </div>
  );
}
