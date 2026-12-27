/**
 * Mapa del territorio: cobertura (los casos de cada área) y resultado (la opción, la agrupación o el promedio de una
 * pregunta en cada área), relleno o con burbujas (prototipo aprobado, `bloques.js`, `mapa`;
 * `22-v18-lec-hab-mapa-leyenda`, `-mapa-burbujas`, `-mapa-zoom`).
 *
 * - La geometría llega en el contexto (`contexto.geo`: `GET /geo` en la app, `recursos/geo.json` en el visor) y se
 *   dibuja en SVG propio con la proyección de `modelo/proyeccion.ts`.
 * - Tercera pasada (2026-11-25, `mapaEncuadre.ts`): con la lista al lado, el dibujo toma el alto de su celda y solo el
 *   ancho que el territorio ocupa; la lista queda pegada a él y toma el resto, con una barra por fila cuando hay ancho.
 *   La lista no estira el bloque: muestra las filas que caben, hasta 10, y las demás en "Otras (N)". Las áreas con
 *   casos que no llegan a un blanco de 24 px van además en un recuadro de ampliación, unido al mapa por un contorno
 *   fino; siempre se dibuja el contorno real.
 * - El color va por clases que separan (`mapaClases.ts`), en la medida que se ve: en "Casos", rangos enteros. Un área
 *   con base pequeña no entra en las clases: se dibuja con trama y va después en la lista.
 * - Rótulos con nombre y cifra: la primera de la lista siempre; las demás, por orden, mientras quepan sin pisarse ni
 *   tapar otra área, con guía cuando van fuera. La lista escribe conteo y porcentaje juntos cuando el área trae su
 *   conteo. Pasar o enfocar una fila destaca su área (y al revés); con el teclado las áreas se recorren en el orden
 *   de la lista.
 * - Norte, escala y botones de acercar van juntos en la franja de abajo, que la proyección deja libre, con la ficha del
 *   área elegida al lado.
 * - Zoom con la rueda, los botones y el teclado (+, -, 0 y flechas), arrastre para desplazar y doble clic para acercar
 *   un área.
 *
 * No calcula ninguna cifra. Sin store: lo comparten la app y el visor.
 */

import { notasDeCasosDelMapa } from "./casosDelMapa";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent as EventoDeFoco, type KeyboardEvent, type PointerEvent as EventoDePuntero } from "react";
import { Minus, Plus } from "../../../../vendor/lucide-react";
import type { BloqueProps, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import { NOMBRE_DEL_NIVEL, vistaDelEstudio, type AreaDelMapa, type GeoDelTablero } from "../modelo/geo";
import {
  ANCHO_DEL_MAPA,
  barraDeEscala,
  cajaDeAnillos,
  caminoDeAnillos,
  conZoom,
  desplazar,
  encuadrar,
  proyectar,
  radioDeBurbuja,
  ZOOM_INICIAL,
  zoomEn,
  type Proyeccion,
  type Zoom,
} from "../modelo/proyeccion";
import type { AreaDelResultado, Bloque, Resultado, TerritorioDelResultado } from "../modelo/tipos";
import { altoDeclarado, BloqueMarco, corteDesdeContexto, rotuloCortoDe, segunCarga, textoDelAspecto } from "./BloqueMarco";
import { esEnunciado, rotuloCorto } from "../modelo/rotulos";
import { formatoCasos } from "../modelo/formato";
import { useDetalleDelBloque, resaltada, type PropsDeMarca, type MarcaDelDetalle } from "./detalleDelBloque";
import { EstadoError, EstadoPorCompletar, EstadoVacio } from "./estados";
import { TablaEquivalente } from "./Tabla";
import { useReordenFilas } from "./animacion/useReordenFilas";
import { claseDe, colorDeTono, esBasePequena, ordenDeLaLista, PRIMERAS_DEL_MAPA, umbralDeBasePequena, type ClaseDelMapa } from "./mapaClases";
import { areasDiminutas, anchoDelDibujo, piezasAlRecuadro, BLANCO_PX, dentroDeLaZona, enElRecuadro, FILA_COMPACTA_PX, FILA_MINIMA_PX, filasQueCaben, LISTA_COMPACTA_PX, LISTA_MINIMA_PX, listaAlLado, OTRAS_PX, razonDeLaVista, recuadroDeAmpliacion, SEPARACION_PX, TAPA_MAXIMA, type Caja, type Recuadro } from "./mapaEncuadre";
import { clasesDelTerritorio, hayContexto, Leyenda, notaDeBasePequenaDelPie, notaSinArea, rotuloDeLaMedida, sinEscalaDeColor, textoDelArea } from "./MapaLeyenda";
import { RecuadroDelMapa } from "./MapaRecuadro";
import { MapaZonas } from "./MapaZonas";
import { TEXTO_AREA_EXCLUIDA } from "./causas";
import {
  celdaDelArea,
  codigosDelArea,
  codigosMarcados,
  cuentasDelTerritorio,
  enCasos,
  nombreDelArea,
  puestoDelArea,
  textoDeAreas,
  textoDeLaLista,
  ubicarRotulos,
  valorDelArea,
  bordeMasCercano,
  cajaDeRotulo,
  puntoEnAnillos,
  type FormasDelLienzo,
  type AnclaDeRotulo,
  type CajaDelLienzo,
  type MedidaDelMapa,
} from "./territorio";

export { cifraEnLaLista, clasesDelTerritorio, notaSinArea, rotuloDeLaMedida, sinEscalaDeColor, textoDeBasesPequenas, textoSinEscala } from "./MapaLeyenda";

const W = ANCHO_DEL_MAPA;
/** Alto de la franja de abajo (norte, escala, botones y ficha), en píxeles de pantalla: la proyección la deja libre. */
const FRANJA_PX = 40;
/** Alto que el título, la leyenda y el pie toman del bloque, para el mapa con la lista debajo. */
const RESTO_DEL_BLOQUE_PX = 170;

/** Forma del mapa: áreas rellenas o burbujas sobre el centro de cada área (`aspecto.modo_mapa`). */
export const esDeBurbujas = (b: Bloque) => textoDelAspecto(b.aspecto, "modo_mapa") === "burbujas";

/** Caja de un área en el lienzo, para acercarla con doble clic y para rotularla. */
function cajaEnLienzo(a: AreaDelMapa, p: Proyeccion): Caja | null {
  const c = cajaDeAnillos(a.anillos);
  if (!c) return null;
  return { x0: p.x(c[0]), y0: p.y(c[3]), x1: p.x(c[2]), y1: p.y(c[1]) };
}

/** Alto del lienzo en unidades del dibujo para la razón de la caja en pantalla (de 1 a 3 hasta 2 a 1). */
export function altoDelLienzo(anchoPx: number, altoPx: number): number {
  if (!(anchoPx > 0) || !(altoPx > 0)) return 450;
  return Math.round(Math.min(3, Math.max(0.5, altoPx / anchoPx)) * W);
}

/** La proyección corrida `dx` unidades a la derecha (el recuadro abre su lugar a la izquierda del dibujo). */
const corrida = (p: Proyeccion, dx: number): Proyeccion => (dx ? { x: (lon) => p.x(lon) + dx, y: p.y, kmPorUnidad: p.kmPorUnidad } : p);

type Lectura = {
  medida: MedidaDelMapa;
  t: TerritorioDelResultado;
  contexto: ContextoDeBloque;
  clases: ClaseDelMapa[];
  insuficiente: number;
};

/** Tono de un área: el de su clase, o `null` si no tiene cifra o tiene base pequeña (va con trama). */
function tonoDelArea(a: AreaDelResultado, l: Lectura): number | null {
  const v = valorDelArea(a, l.medida, l.t);
  if (v === null || esBasePequena(a, l.medida, l.t, l.insuficiente)) return null;
  const i = claseDe(v, l.clases);
  return i >= 0 ? l.clases[i].tono : null;
}

type CuerpoProps = {
  bloque: Bloque;
  r: Resultado;
  t: TerritorioDelResultado;
  geo: GeoDelTablero;
  contexto: ContextoDeBloque;
  medida: MedidaDelMapa;
  clases: ClaseDelMapa[];
  resaltado: Resaltado;
  puedeResaltar: boolean;
  marca: (m: MarcaDelDetalle, teclado?: boolean) => PropsDeMarca;
};

type Medidas = { ancho: number; alto: number; lado: number };

function Dibujo({ bloque, r, t, geo, contexto, medida, clases, resaltado, puedeResaltar, marca }: CuerpoProps) {
  const [zoom, setZoom] = useState<Zoom>(ZOOM_INICIAL);
  const [enfocada, setEnfocada] = useState<string | null>(null);
  // Área elegida al pulsarla (o al pulsar su fila): su nombre, su cifra y su base quedan en la ficha de abajo.
  const [elegida, setElegida] = useState<string | null>(null);
  const [abierta, setAbierta] = useState(false);
  // Lado que el dibujo le abre al recuadro cuando ninguna esquina del lienzo está libre, y cuánto (px).
  const [abierto, setAbierto] = useState<{ lado: "izquierda" | "derecha"; px: number } | null>(null);
  // Sin lugar para abrir un lado, el recuadro va en la esquina que menos tapa.
  const [enEsquina, setEnEsquina] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const ladoRef = useRef<HTMLDivElement>(null);
  const filasDeLista = useRef(new Map<string, HTMLElement>());
  const arrastre = useRef<{ x: number; y: number } | null>(null);
  const [caja, setCaja] = useState({ w: 0, h: 0 });
  const [medidas, setMedidas] = useState<Medidas>({ ancho: 0, alto: 0, lado: 0 });
  const medirRef = useRef<() => void>(() => undefined);
  const idPropio = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const idTrama = `tb-trama-${idPropio}`;
  const idDesvanecido = `tb-desvanecido-${idPropio}`;
  const burbujas = esDeBurbujas(bloque);
  const quieto = contexto.modo === "lamina";
  const insuficiente = contexto.minimo.insuficiente;
  const l: Lectura = { medida, t, contexto, clases, insuficiente };
  // Sin escala de color, toda área con cifra va con la trama de la base pequeña.
  const sinEscala = sinEscalaDeColor(t, medida, insuficiente) !== null;
  const conTrama = (x: AreaDelResultado) => esBasePequena(x, medida, t, insuficiente) || (sinEscala && valorDelArea(x, medida, t) !== null);
  const porUbigeo = useMemo(() => new Map(t.areas.map((a) => [a.ubigeo, a])), [t.areas]);

  // Medidas en pantalla: el lienzo (su razón), el cuerpo del mapa (su ancho), el alto de su fila y el de la lista.
  useEffect(() => {
    const el = marco.current;
    const fila = raiz.current;
    if (!el || !fila) return undefined;
    const medir = () => {
      // Oculto (la rejilla de escenas tapa la lámina) no hay medida: se conserva la última, no se vuelve a la forma sin medir.
      if (fila.clientWidth === 0 && el.clientWidth === 0) return;
      setCaja((c) => (c.w === el.clientWidth && c.h === el.clientHeight ? c : { w: el.clientWidth, h: el.clientHeight }));
      const m: Medidas = { ancho: fila.clientWidth, alto: el.parentElement?.clientHeight ?? el.clientHeight, lado: ladoRef.current?.clientHeight ?? 0 };
      setMedidas((x) => (x.ancho === m.ancho && x.alto === m.alto && x.lado === m.lado ? x : m));
    };
    medirRef.current = medir;
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    ro.observe(fila);
    return () => ro.disconnect();
  }, []);
  const H = altoDelLienzo(caja.w, caja.h);
  const unidad = caja.w > 0 ? W / caja.w : 1;
  const franja = FRANJA_PX * unidad;
  const vista = useMemo(() => vistaDelEstudio(geo, new Set(porUbigeo.keys()), 0.06) ?? cajaDeAnillos(geo.areas.flatMap((a) => a.anillos)) ?? ([-1, -1, 1, 1] as const), [geo, porUbigeo]);
  // Encuadre a las áreas del estudio con margen, en el lienzo sin la franja de abajo y sin el lado que pidió el recuadro.
  const abiertoU = abierto ? abierto.px * unidad : 0;
  const p = useMemo(() => corrida(proyectar(vista, Math.max(1, W - abiertoU), Math.max(1, H - franja)), abierto?.lado === "izquierda" ? abiertoU : 0), [vista, H, franja, abiertoU, abierto?.lado]);
  const caminos = useMemo(() => new Map(geo.areas.map((a) => [a.ubigeo, caminoDeAnillos(a.anillos, p)])), [geo.areas, p]);
  const lista = ordenDeLaLista(t.areas, medida, t, insuficiente);
  const ordenDeLista = lista.map((x) => x.ubigeo).join("|");
  // Las áreas del estudio en el orden de la lista: el teclado las recorre así.
  const estudio = useMemo(() => {
    const puesto = new Map(ordenDeLista.split("|").map((u, i) => [u, i]));
    return geo.areas.filter((a) => a.estudio && porUbigeo.has(a.ubigeo)).sort((a, b) => (puesto.get(a.ubigeo) ?? 0) - (puesto.get(b.ubigeo) ?? 0));
  }, [geo.areas, porUbigeo, ordenDeLista]);
  const contextoDelMapa = geo.areas.filter((a) => !(a.estudio && porUbigeo.has(a.ubigeo)));
  const cajasDelEstudio = useMemo(
    () =>
      new Map(
        estudio.flatMap((a) => {
          const c = cajaEnLienzo(a, p);
          return c ? [[a.ubigeo, c] as const] : [];
        }),
      ),
    [estudio, p],
  );

  // Recuadro de ampliación: las áreas con casos que no llegan al blanco, sin burbujas y sin acercar.
  const recuadroCalculado = useMemo(() => {
    // En un lienzo bajo el recuadro taparía el mapa: las áreas diminutas quedan con su blanco de 24 px. Al lado de la
    // lista el lienzo es angosto a propósito (abraza el dibujo): el recuadro le abre su lado.
    if (burbujas || caja.w < 200 || caja.h < 260) return null;
    const conCasos = estudio.flatMap((a) => {
      const x = porUbigeo.get(a.ubigeo);
      const c = cajasDelEstudio.get(a.ubigeo);
      return x && c && x.estado !== "sin_casos" && valorDelArea(x, medida, t) !== null ? [{ ubigeo: a.ubigeo, caja: c }] : [];
    });
    const diminutas = areasDiminutas(conCasos, unidad);
    // Un departamento partido (Lima Metropolitana y el resto de Lima) va entero al recuadro si alguna pieza no se lee.
    const piezas = piezasAlRecuadro(
      estudio.flatMap((a) => {
        const c = cajasDelEstudio.get(a.ubigeo);
        return a.parteDe && c ? [{ ubigeo: a.ubigeo, caja: c }] : [];
      }),
      unidad,
    );
    if (!diminutas.length && !piezas.length) return null;
    // Qué parte de una caja tapan las áreas del estudio, con sus contornos (sin zoom): el mar y el contexto quedan libres.
    const contornos = estudio.map((a) => ({ c: cajasDelEstudio.get(a.ubigeo), anillos: a.anillos.map((r) => r.flatMap((v, i) => (i % 2 ? [p.y(v)] : [p.x(v)]))) }));
    const tapa = (c: Caja) => {
      let dentro = 0;
      const n = 12;
      for (let i = 0; i < n; i += 1) {
        for (let j = 0; j < n; j += 1) {
          const x = c.x0 + ((i + 0.5) / n) * (c.x1 - c.x0);
          const y = c.y0 + ((j + 0.5) / n) * (c.y1 - c.y0);
          if (contornos.some((o) => o.c && x >= o.c.x0 && x <= o.c.x1 && y >= o.c.y0 && y <= o.c.y1 && puntoEnAnillos(x, y, o.anillos))) dentro += 1;
        }
      }
      return dentro / (n * n);
    };
    return recuadroDeAmpliacion(diminutas.map((d) => d.caja), tapa, { w: W, h: H }, franja, unidad, abierto?.lado ?? null, abierto?.px ?? null, enEsquina, piezas.map((d) => d.caja));
  }, [burbujas, caja.w, estudio, cajasDelEstudio, porUbigeo, medida, t, unidad, H, franja, abierto?.lado, abierto?.px, enEsquina]);
  const pideLado = recuadroCalculado?.lateral ?? null;
  // Sin lugar libre, un recuadro que taparía más de lo que aclara no se dibuja: quedan los blancos y la lista.
  const recuadro: Recuadro | null = recuadroCalculado && zoom.k === 1 && (recuadroCalculado.tapa ?? 0) <= TAPA_MAXIMA ? recuadroCalculado : null;
  const enRecuadro = (ubigeo: string) => {
    const c = cajasDelEstudio.get(ubigeo);
    return !!recuadro && !!c && dentroDeLaZona(recuadro, c);
  };

  // Contornos de las áreas del estudio en el lienzo, con el zoom (o en el recuadro): los rótulos se ubican contra ellos.
  const formasEnLienzo: FormasDelLienzo = useMemo(() => {
    const pasar = (anillos: readonly (readonly number[])[], aRecuadro: boolean) =>
      anillos.map((anillo) => {
        const out: number[] = [];
        for (let i = 0; i + 1 < anillo.length; i += 2) {
          const x = p.x(anillo[i]);
          const y = p.y(anillo[i + 1]);
          const q = aRecuadro && recuadro ? enElRecuadro(recuadro, x, y) : conZoom(zoom, x, y);
          out.push(q.x, q.y);
        }
        return out;
      });
    const formas = new Map<string, number[][]>();
    for (const a of estudio) {
      const c = cajasDelEstudio.get(a.ubigeo);
      const ampliada = !!recuadro && !!c && dentroDeLaZona(recuadro, c);
      formas.set(a.ubigeo, pasar(a.anillos, ampliada));
      // Un área que cruza la zona sin caber en ella se ve también en el recuadro: su copia tampoco se tapa.
      if (recuadro && c && !ampliada && c.x1 > recuadro.zona.x0 && c.x0 < recuadro.zona.x1 && c.y1 > recuadro.zona.y0 && c.y0 < recuadro.zona.y1) {
        formas.set(`${a.ubigeo}@recuadro`, pasar(a.anillos, true));
      }
    }
    return formas;
  }, [estudio, cajasDelEstudio, p, zoom, recuadro]);
  const marcados = new Set(codigosMarcados(r, corteDesdeContexto(bloque, contexto).propios));
  // Un área que reúne varias opciones queda marcada por cualquiera de ellas.
  const estaMarcada = (x: AreaDelResultado) => codigosDelArea(x).some((c) => marcados.has(c));

  const conBotones = !quieto || contexto.acercar === true;
  useEffect(() => {
    if (!conBotones) setZoom(ZOOM_INICIAL);
  }, [conBotones]);
  // La rueda acerca y aleja sin desplazar la página: un escucha propio, no pasivo.
  useEffect(() => {
    const el = marco.current;
    if (!el || quieto) return undefined;
    const rueda = (e: WheelEvent) => {
      e.preventDefault();
      const c = el.getBoundingClientRect();
      const px = ((e.clientX - c.left) / Math.max(1, c.width)) * W;
      const py = ((e.clientY - c.top) / Math.max(1, c.height)) * H;
      setZoom((z) => zoomEn(z, e.deltaY < 0 ? 1.25 : 0.8, px, py, W, H));
    };
    el.addEventListener("wheel", rueda, { passive: false });
    return () => el.removeEventListener("wheel", rueda);
  }, [quieto, H]);

  const escala = (dx: number) => (marco.current ? (dx / Math.max(1, marco.current.getBoundingClientRect().width)) * W : dx);
  const alBajar = (e: EventoDePuntero<HTMLDivElement>) => {
    if (zoom.k <= 1 || e.button !== 0) return;
    arrastre.current = { x: e.clientX, y: e.clientY };
  };
  const alMover = (e: EventoDePuntero<HTMLDivElement>) => {
    const a = arrastre.current;
    if (!a) return;
    const dx = escala(e.clientX - a.x);
    const dy = escala(e.clientY - a.y);
    arrastre.current = { x: e.clientX, y: e.clientY };
    setZoom((z) => desplazar(z, dx, dy, W, H));
  };
  const soltar = () => {
    arrastre.current = null;
  };
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const paso = 40;
    const acciones: Record<string, () => Zoom> = {
      "+": () => zoomEn(zoom, 1.25, W / 2, H / 2, W, H),
      "=": () => zoomEn(zoom, 1.25, W / 2, H / 2, W, H),
      "-": () => zoomEn(zoom, 0.8, W / 2, H / 2, W, H),
      "0": () => ZOOM_INICIAL,
      ArrowLeft: () => desplazar(zoom, paso, 0, W, H),
      ArrowRight: () => desplazar(zoom, -paso, 0, W, H),
      ArrowUp: () => desplazar(zoom, 0, paso, W, H),
      ArrowDown: () => desplazar(zoom, 0, -paso, W, H),
    };
    const accion = acciones[e.key];
    if (!accion) return;
    e.preventDefault();
    setZoom(accion());
  };

  const pct = (x: number) => `${((x / W) * 100).toFixed(3)}%`;
  const pctY = (y: number) => `${((y / H) * 100).toFixed(3)}%`;
  // Cuántas áreas: la cuenta del motor, la misma en todos los bloques de la variable.
  const cuentas = cuentasDelTerritorio(t);
  const titulo = `Mapa de ${textoDeAreas(cuentas.areas_dibujadas)}`;
  const variable = t.variable;
  const valores = t.areas.map((a) => valorDelArea(a, medida, t)).filter((v): v is number => v !== null);
  const maxBurbuja = valores.length ? Math.max(...valores) : 0;
  const barra = barraDeEscala(p, zoom.k, W);
  const geoDe = useMemo(() => new Map(geo.areas.map((a) => [a.ubigeo, a])), [geo.areas]);
  const estaResaltada = (x: AreaDelResultado) => enfocada === x.ubigeo || elegida === x.ubigeo || codigosDelArea(x).some((c) => resaltada(resaltado, variable, c));
  // Lo que la lista, la ficha y el nombre accesible dicen de un área; la excluida de los cruces se nombra así (M4).
  const enLaLista = (x: AreaDelResultado) => (x.estado === "excluida" ? TEXTO_AREA_EXCLUIDA : textoDeLaLista(x, medida, t, contexto.minimo, conTrama(x)));

  /** Clases, estilo e interacción de un área, la del mapa o su copia del recuadro. */
  const propsDelArea = (x: AreaDelResultado, copia: boolean) => {
    const v = valorDelArea(x, medida, t);
    const chica = conTrama(x);
    const tono = burbujas ? null : tonoDelArea(x, l);
    const { celda, resultado } = celdaDelArea(x, medida, t, r);
    const clasesCss = [
      "tb-mapa-area",
      tono === 0 ? "is-cero" : "",
      burbujas ? "is-bajo-burbuja" : "",
      x.estado === "sin_casos" ? "is-sin-casos" : "",
      v === null && x.estado !== "sin_casos" ? "is-sin-dato" : "",
      chica ? "is-base-pequena" : "",
      estaMarcada(x) ? "is-marcada" : "",
      estaResaltada(x) ? "is-resaltada" : "",
    ].filter(Boolean);
    const estilo: CSSProperties | undefined =
      tono !== null && tono > 0 ? ({ "--tb-mapa-tono": colorDeTono(tono) } as CSSProperties) : chica && !burbujas ? { fill: `url(#${idTrama})` } : undefined;
    // El área del mapa entra en el recorrido del teclado; su copia del recuadro, solo al puntero.
    const m = marca({ celda, resultado, categoria: puedeResaltar ? { variable, codigo: x.codigo } : null }, !copia);
    return {
      className: clasesCss.join(" "),
      style: estilo,
      "data-ancla": x.codigo,
      // El foco y el Enter de la marca (`detalleDelBloque`) llevan al mismo clic: elegir el área.
      "data-clic-delegado": "el área toma el foco y el Enter de su marca",
      onClick: quieto ? undefined : () => setElegida((e) => (e === x.ubigeo ? null : x.ubigeo)),
      onMouseEnter: () => setEnfocada(x.ubigeo),
      onMouseLeave: () => setEnfocada((e) => (e === x.ubigeo ? null : e)),
      ...m,
      onFocus: (e: EventoDeFoco<Element>) => {
        m.onFocus?.(e);
        setEnfocada(x.ubigeo);
      },
      onBlur: () => {
        m.onBlur?.();
        setEnfocada((e) => (e === x.ubigeo ? null : e));
      },
    };
  };

  const area = (a: AreaDelMapa) => {
    const x = porUbigeo.get(a.ubigeo);
    if (!x) return null;
    const cajaDelArea = cajaEnLienzo(a, p);
    return (
      <path
        // Una sola clave por área: con otro filtro el nodo sigue y su color pasa del tono anterior al nuevo (`fill`).
        key={a.ubigeo}
        d={caminos.get(a.ubigeo)}
        vectorEffect="non-scaling-stroke"
        role="img"
        aria-label={`${nombreDelArea(x)}: ${enLaLista(x)}`}
        onDoubleClick={cajaDelArea && !quieto ? () => setZoom(encuadrar(cajaDelArea, W, H)) : undefined}
        {...propsDelArea(x, false)}
      />
    );
  };

  // Sin la opción que colorea el mapa, cada área diría "Sin cifra elegida": la leyenda ya lo dice una vez.
  const sinCifra = t.cifra === null && medida === "cifra";
  const cifraDe = (x: AreaDelResultado) => (sinCifra ? "" : textoDelArea(x, medida, t, contexto.minimo));
  const deLaLista = (x: AreaDelResultado) => (sinCifra ? "" : enLaLista(x));
  /** Centro de un área en el lienzo: en el recuadro si va ampliada; si no, con el zoom. */
  const centroEnLienzo = (x: AreaDelResultado) => {
    const a = geoDe.get(x.ubigeo);
    // Sin punto de rótulo, el centro de su caja.
    const k = a && !(x.centro ?? a.centro) ? cajaDeAnillos(a.anillos) : null;
    const c = x.centro ?? a?.centro ?? (k ? ([(k[0] + k[2]) / 2, (k[1] + k[3]) / 2] as const) : null);
    if (!a || !c) return null;
    return recuadro && enRecuadro(x.ubigeo) ? enElRecuadro(recuadro, p.x(c[0]), p.y(c[1])) : conZoom(zoom, p.x(c[0]), p.y(c[1]));
  };
  const cajaConZoom = (x: AreaDelResultado): CajaDelLienzo | null => {
    const c = cajasDelEstudio.get(x.ubigeo) ?? (geoDe.get(x.ubigeo) ? cajaEnLienzo(geoDe.get(x.ubigeo) as AreaDelMapa, p) : null);
    if (!c) return null;
    const pasar = (px: number, py: number) => (recuadro && enRecuadro(x.ubigeo) ? enElRecuadro(recuadro, px, py) : conZoom(zoom, px, py));
    const q0 = pasar(c.x0, c.y0);
    const q1 = pasar(c.x1, c.y1);
    return { x0: q0.x, y0: q0.y, x1: q1.x, y1: q1.y };
  };
  // Rótulos: las primeras áreas de la lista con cifra mayor que cero y base suficiente, con nombre y cifra, dentro de su
  // área si caben o a un lado; la primera siempre. En una lámina, ninguno: la lista basta y los rótulos se montaban.
  const rotulables = quieto
    ? []
    : // Las piezas de un departamento partido que el recuadro amplía (Lima Metropolitana, Lima provincias) llevan rótulo
      // aunque no estén entre las primeras: el recuadro existe para verlas con su cifra.
      lista.filter((x, i) => i < PRIMERAS_DEL_MAPA || (!!recuadro && !!geo.areas.find((a) => a.ubigeo === x.ubigeo)?.parteDe && enRecuadro(x.ubigeo))).filter((x) => {
        const v = valorDelArea(x, medida, t);
        return v !== null && v > 0 && !esBasePequena(x, medida, t, insuficiente) && !sinCifra;
      });
  const anclas = rotulables.flatMap((x, i): AnclaDeRotulo[] => {
    const centro = centroEnLienzo(x);
    if (!centro || centro.x < 0 || centro.x > W || centro.y < 0 || centro.y > H) return [];
    const v = burbujas ? valorDelArea(x, medida, t) : null;
    let cajaDelRotulo: CajaDelLienzo | null;
    if (v !== null) {
      const radio = radioDeBurbuja(v, maxBurbuja) * zoom.k;
      cajaDelRotulo = { x0: centro.x - radio, y0: centro.y - radio, x1: centro.x + radio, y1: centro.y + radio };
    } else cajaDelRotulo = cajaConZoom(x);
    const ampliada = !!recuadro && enRecuadro(x.ubigeo);
    return cajaDelRotulo
      ? [{ clave: x.ubigeo, numero: i + 1, centro, caja: cajaDelRotulo, nombre: nombreDelArea(x), texto: cifraDe(x), ...(ampliada && recuadro ? { marco: recuadro.marco } : {}), ...(i === 0 && lista[0] === x ? { obligado: true } : {}) }]
      : [];
  });
  // La franja de abajo (norte, escala, botones y ficha) y el recuadro quedan reservados: ningún rótulo los pisa. Las demás
  // áreas del estudio tampoco se tapan: un rótulo va dentro de la suya o en un lugar sin áreas.
  const reservadas: CajaDelLienzo[] = [{ x0: 0, y0: H - franja, x1: W, y1: H }, ...(recuadro ? [recuadro.marco, recuadro.zona] : [])];
  const formas = burbujas ? undefined : formasEnLienzo;
  const ubicados = ubicarRotulos(
    anclas.map((a) => (a.marco && recuadro ? { ...a, marco: recuadro.marco } : a)),
    caja.w,
    W,
    H,
    burbujas ? [...reservadas, ...t.areas.flatMap((x) => [cajaConZoom(x)].filter((c): c is CajaDelLienzo => c !== null))] : reservadas,
    burbujas,
    formas,
  );
  const rotulos = rotulables.flatMap((x) => {
    const o = ubicados.get(x.ubigeo);
    return o && o.numero === null ? [{ x, q: { x: o.x, y: o.y } }] : [];
  });
  const cajaDelRotuloEn = (o: (typeof rotulos)[number]): CajaDelLienzo => {
    const { ancho, alto } = cajaDeRotulo(nombreDelArea(o.x), cifraDe(o.x), caja.w, W);
    return { x0: o.q.x - ancho / 2, y0: o.q.y - alto / 2, x1: o.q.x + ancho / 2, y1: o.q.y + alto / 2 };
  };
  const dentroDeSuArea = (o: (typeof rotulos)[number]) => {
    const f = formasEnLienzo.get(o.x.ubigeo);
    if (f) return puntoEnAnillos(o.q.x, o.q.y, f);
    const a = anclas.find((x) => x.clave === o.x.ubigeo);
    return !!a && o.q.x >= a.caja.x0 && o.q.x <= a.caja.x1 && o.q.y >= a.caja.y0 && o.q.y <= a.caja.y1;
  };
  // Guía de un rótulo que va fuera de su área: del centro del área al borde más cercano del rótulo.
  const guias = rotulos.flatMap((o) => {
    if (burbujas || dentroDeSuArea(o)) return [];
    const centro = centroEnLienzo(o.x);
    if (!centro) return [];
    const fin = bordeMasCercano(cajaDelRotuloEn(o), centro);
    return Math.hypot(fin.x - centro.x, fin.y - centro.y) > 6 * unidad ? [{ clave: o.x.ubigeo, x1: centro.x, y1: centro.y, x2: fin.x, y2: fin.y }] : [];
  });
  // El área enfocada desde la lista o el puntero, si no lleva rótulo, se rotula sobre su centro.
  const llamada = enfocada && !rotulos.some((o) => o.x.ubigeo === enfocada) ? porUbigeo.get(enfocada) ?? null : null;
  const centroDeLlamada = llamada ? centroEnLienzo(llamada) : null;
  // Ficha del área elegida: la que el lector pulsó o, si no hay, la que el filtro marca; el puntero la cambia mientras pasa.
  const deLaFicha = (enfocada ? porUbigeo.get(enfocada) : undefined) ?? (elegida ? porUbigeo.get(elegida) : undefined) ?? t.areas.find(estaMarcada) ?? null;
  const puestoDeLaFicha = deLaFicha ? lista.indexOf(deLaFicha) : -1;
  const largoDeEscala = caja.w > 0 ? `${((barra.largo / W) * caja.w).toFixed(1)}px` : pct(barra.largo);

  // Lista: con el dibujo al lado, las filas que caben en su alto (hasta 10); debajo, en una o dos columnas, las que dejan
  // al mapa al menos 180 px del alto declarado. Las demás van en "Otras (N)".
  const altoDelBloque = altoDeclarado(bloque);
  const razon = razonDeLaVista(vista);
  // Al lado con cuerpo ancho o, en uno angosto, si el territorio es alto y deja lugar para una lista compacta.
  const modoLado = lista.length > 0 ? listaAlLado(medidas.ancho, Math.max(220, altoDelBloque - 210), FRANJA_PX, razon) : null;
  const alLado = modoLado !== null;
  // La caja de la lista de al lado aparece cuando el mapa conoce su ancho (el primer dibujo va sin medida, con la lista
  // debajo): se vigila desde entonces, o su alto quedaba sin medir y la lista en una sola fila.
  useEffect(() => {
    const lado = ladoRef.current;
    if (!alLado || !lado) return undefined;
    medirRef.current();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => medirRef.current());
    ro.observe(lado);
    return () => ro.disconnect();
  }, [alLado]);
  const columnasDebajo = medidas.ancho >= 400 ? 2 : 1;
  // Debajo del dibujo la lista toma a lo sumo dos quintos de lo que queda: el mapa sigue siendo lo principal.
  const porColumnaDebajo = Math.max(2, Math.floor(((altoDelBloque - RESTO_DEL_BLOQUE_PX) * 0.4 - OTRAS_PX - 12) / FILA_MINIMA_PX));
  // Sin medida (antes del primer dibujo o sin geometría), las 10 primeras.
  const sinMedida = medidas.ancho <= 0;
  const cerrada = sinMedida
    ? Math.min(PRIMERAS_DEL_MAPA, lista.length)
    : alLado
      ? // En una lámina la letra crece con su escala: cada fila pide algo más de alto.
        filasQueCaben(medidas.lado, lista.length, PRIMERAS_DEL_MAPA, (modoLado === "compacta" ? FILA_COMPACTA_PX : FILA_MINIMA_PX) * (quieto ? 1.35 : 1))
      : Math.min(PRIMERAS_DEL_MAPA, lista.length, porColumnaDebajo * columnasDebajo);
  // Si con sus nombres en dos líneas las filas no caben en la caja de al lado, una menos (se mide tras dibujar).
  const [quitar, setQuitar] = useState(0);
  const firmaDeLaLista = `${medidas.lado}|${medidas.ancho}|${ordenDeLista}|${modoLado ?? ""}`;
  useEffect(() => setQuitar(0), [firmaDeLaLista]);
  useLayoutEffect(() => {
    const lado = ladoRef.current;
    const ol = lado?.querySelector<HTMLElement>(".tb-mapa-numeros");
    // Oculta (la rejilla de escenas tapa la lámina) la caja mide cero y toda fila parecería sobrar: no se quita ninguna.
    if (!alLado || abierta || !lado || !ol || lado.clientHeight === 0 || cerrada - quitar <= 1) return;
    const otras = lado.querySelector<HTMLElement>(".tb-mapa-otras, .tb-mapa-otras-texto")?.offsetHeight ?? 0;
    if (ol.scrollHeight > lado.clientHeight - otras - 6 + 1) setQuitar((q) => q + 1);
  });
  const caben = abierta ? lista.length : Math.max(1, cerrada - (alLado ? quitar : 0));
  const primeras = lista.slice(0, caben);
  const otras = lista.slice(caben);
  const filasDebajo = Math.ceil(primeras.length / columnasDebajo);
  // El alto que la lista cerrada pide debajo del dibujo; desplegada, se desplaza en ese mismo alto.
  const altoDeLaListaDebajo = alLado ? 0 : Math.ceil(cerrada / columnasDebajo) * FILA_MINIMA_PX + (lista.length > cerrada ? OTRAS_PX : 0) + 12;
  // El dibujo toma el ancho que el territorio ocupa con el alto de su fila, más lo que pida el recuadro.
  // Con un departamento partido (Lima Metropolitana y el resto de Lima) el recuadro hace falta para verlas: la lista
  // cede ancho hasta su forma compacta para dejarle el lado.
  const conPiezas = !!recuadroCalculado && estudio.some((a) => a.parteDe);
  const listaMinima = modoLado === "compacta" || conPiezas ? LISTA_COMPACTA_PX : LISTA_MINIMA_PX;
  const anchoDibujo = alLado ? anchoDelDibujo(medidas.alto, FRANJA_PX, medidas.ancho, razon, abierto?.px ?? 0, listaMinima) : 0;
  // El recuadro pide un lado: se lo abre si sobra ancho junto al dibujo (al menos 140 px, sin pasar de un tercio del
  // mapa); si no, va en la esquina que menos tapa. Sin recuadro, todo vuelve a su lugar.
  const sobraAlLado = alLado ? medidas.ancho - listaMinima - SEPARACION_PX - Math.max(0, medidas.alto - FRANJA_PX) * razon : caja.w - Math.max(0, caja.h - FRANJA_PX) * razon;
  useEffect(() => {
    if (!recuadroCalculado) {
      if (abierto) setAbierto(null);
      if (enEsquina) setEnEsquina(false);
      return;
    }
    if (!pideLado || abierto || enEsquina) return;
    if (sobraAlLado >= 140) setAbierto({ lado: pideLado.lado, px: Math.round(Math.min(pideLado.px, sobraAlLado, Math.max(160, medidas.ancho * 0.34))) });
    else setEnEsquina(true);
  }, [recuadroCalculado, pideLado, abierto, enEsquina, sobraAlLado, medidas.ancho]);
  // Las barras de la lista llegan a la mayor cifra que la lista muestra.
  const maxLista = Math.max(0, ...lista.map((x) => (conTrama(x) ? 0 : valorDelArea(x, medida, t) ?? 0)));
  useReordenFilas(filasDeLista, primeras.map((x) => x.ubigeo), contexto.movimientoReducido || quieto, { conEntradas: true });
  // Con otro filtro las áreas cambian de puesto: cada fila se desplaza desde su lugar anterior (por layout).
  const registrarFila = (ubigeo: string) => (el: HTMLLIElement | null) => {
    if (el) filasDeLista.current.set(ubigeo, el);
    else filasDeLista.current.delete(ubigeo);
  };
  const filaDeLista = (x: AreaDelResultado, i: number) => {
    const chica = conTrama(x);
    const v = valorDelArea(x, medida, t);
    const tono = tonoDelArea(x, l);
    const { celda, resultado } = celdaDelArea(x, medida, t, r);
    // La fila se enfoca con el teclado y lleva el detalle y el resaltado de las demás marcas; además destaca su área.
    const m = quieto ? null : marca({ celda, resultado, categoria: puedeResaltar ? { variable, codigo: x.codigo } : null });
    const tonoCss = tono !== null && tono > 0 ? ({ "--tb-mapa-tono": colorDeTono(tono) } as CSSProperties) : undefined;
    return (
      <li
        key={x.ubigeo}
        ref={registrarFila(x.ubigeo)}
        className={[estaResaltada(x) ? "is-resaltado" : "", chica ? "is-base-pequena" : "", v === null ? "is-sin-cifra" : ""].filter(Boolean).join(" ") || undefined}
        data-ancla={x.codigo}
        onMouseEnter={() => setEnfocada(x.ubigeo)}
        onMouseLeave={() => setEnfocada((e) => (e === x.ubigeo ? null : e))}
        {...(m ?? {})}
        onFocus={(e) => {
          m?.onFocus?.(e);
          setEnfocada(x.ubigeo);
        }}
        onBlur={() => {
          m?.onBlur?.();
          setEnfocada((e) => (e === x.ubigeo ? null : e));
        }}
        data-clic-delegado="la fila toma el foco y el Enter de su marca"
        onClick={quieto ? undefined : () => setElegida((e) => (e === x.ubigeo ? null : x.ubigeo))}
      >
        <b className="tb-mapa-puesto">{v === null ? "" : medida === "cifra" ? puestoDelArea(x, i) : i + 1}</b>
        <i className={`tb-mapa-muestra${chica ? " is-trama" : ""}${tono === 0 ? " is-cero" : ""}`} style={tonoCss} aria-hidden="true" />
        <span className="tb-mapa-nombre" title={nombreDelArea(x)}>{nombreDelArea(x)}</span>
        {/* Barra de la cifra: solo se ve con ancho para ella (la lista a todo el ancho). */}
        <i className={`tb-mapa-barra${chica ? " is-trama" : ""}`} aria-hidden="true">
          {v !== null && maxLista > 0 && !chica ? <s style={{ ...tonoCss, width: `${Math.max(1, (Math.min(v, maxLista) / maxLista) * 100).toFixed(2)}%` }} /> : null}
        </i>
        {sinCifra ? null : <span className="tb-mapa-cifra">{deLaLista(x)}</span>}
      </li>
    );
  };

  /**
   * Blanco de 24 px en el centro de un área con casos que mide menos (con el factor `k` del recuadro): no se ve, recibe el
   * puntero. En el mapa, solo las que no van al recuadro; en el recuadro, las suyas.
   */
  const blancoDe = (a: AreaDelMapa, k: number, enElMarco = false) => {
    const x = porUbigeo.get(a.ubigeo);
    const c = cajasDelEstudio.get(a.ubigeo);
    if (!x || !c || valorDelArea(x, medida, t) === null) return null;
    if (!enElMarco && enRecuadro(a.ubigeo)) return null;
    if ((Math.max(c.x1 - c.x0, c.y1 - c.y0) * k) / unidad >= BLANCO_PX) return null;
    const centro = x.centro ?? a.centro;
    const cx = centro ? p.x(centro[0]) : (c.x0 + c.x1) / 2;
    const cy = centro ? p.y(centro[1]) : (c.y0 + c.y1) / 2;
    const { onClick, onMouseEnter, onMouseLeave, onPointerEnter, onPointerMove, onPointerLeave, onPointerDown } = propsDelArea(x, true);
    return (
      <circle
        key={`b-${a.ubigeo}`}
        className="tb-mapa-blanco"
        cx={cx}
        cy={cy}
        r={((BLANCO_PX / 2) * unidad) / k}
        data-ancla={x.codigo}
        // Solo agranda el blanco del puntero: con el teclado la misma área se alcanza por su contorno y por su fila de
        // la lista, que llevan el foco, el Enter y su nombre.
        role="presentation"
        aria-hidden="true"
        onClick={onClick}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        onPointerEnter={onPointerEnter}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onPointerDown={onPointerDown}
      />
    );
  };

  // Copias del recuadro: las áreas de la zona con su color y su interacción, el contexto que la cruza y los blancos.
  const enZona = recuadro ? estudio.filter((a) => enRecuadro(a.ubigeo) || (() => { const c = cajasDelEstudio.get(a.ubigeo); return !!c && c.x1 > recuadro.zona.x0 && c.x0 < recuadro.zona.x1 && c.y1 > recuadro.zona.y0 && c.y0 < recuadro.zona.y1; })()) : [];
  const contextoEnZona = recuadro
    ? contextoDelMapa.flatMap((a) => {
        const c = cajaEnLienzo(a, p);
        return c && c.x1 > recuadro.zona.x0 && c.x0 < recuadro.zona.x1 && c.y1 > recuadro.zona.y0 && c.y0 < recuadro.zona.y1 ? [{ clave: a.ubigeo, d: caminos.get(a.ubigeo) ?? "" }] : [];
      })
    : [];
  const realce = (d: string | undefined, clave: string) => (d ? <path key={`realce-${clave}`} className="tb-mapa-realce" d={d} vectorEffect="non-scaling-stroke" aria-hidden="true" /> : null);
  const resaltadas = estudio.filter((a) => {
    const x = porUbigeo.get(a.ubigeo);
    return !!x && estaResaltada(x);
  });

  return (
    <div
      ref={raiz}
      className="tb-mapa"
      data-lado={alLado ? "si" : "no"}
      data-compacta={modoLado === "compacta" ? "si" : undefined}
      data-abierta={abierta ? "si" : undefined}
      style={{ ...(alLado && anchoDibujo > 0 ? { "--tb-mapa-dibujo": `${anchoDibujo}px` } : {}), ...(!alLado ? { "--tb-mapa-lista-alto": `${altoDeLaListaDebajo}px`, "--tb-mapa-columnas": columnasDebajo } : {}) } as CSSProperties}
    >
      <div className="tb-mapa-marco">
        <div
          ref={marco}
          className={`tb-mapa-lienzo${zoom.k > 1 ? " is-acercado" : ""}`}
          // Al imprimir no se vuelve a medir: la hoja conserva la forma con que se dibujó (`impresionDelTablero.css`).
          style={{ "--tb-mapa-forma": (W / H).toFixed(4), "--tb-mapa-escala": (barra.largo / W).toFixed(4) } as CSSProperties}
          tabIndex={quieto ? undefined : 0}
          role="group"
          aria-label={quieto ? titulo : `${titulo}. Con el foco aquí, más y menos acercan o alejan, cero vuelve a ver todo y las flechas desplazan.`}
          aria-keyshortcuts={quieto ? undefined : "+ - 0"}
          onKeyDown={quieto ? undefined : tecla}
          onPointerDown={alBajar}
          onPointerMove={alMover}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          onPointerLeave={soltar}
        >
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" focusable="false" role="group" aria-label={titulo}>
            <defs>
              <pattern id={idTrama} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="6" height="6" className="tb-mapa-trama-fondo" />
                <line x1="0" y1="0" x2="0" y2="6" className="tb-mapa-trama-raya" />
              </pattern>
              {/* Contexto desvanecido hacia el borde (prototipo, `tb-desv`): las áreas de alrededor ubican sin competir. La
                  elipse llega a cero justo en el borde del lienzo: con un radio mayor el contexto seguía a la vista en el
                  borde y el país se veía cortado en seco contra la leyenda (2026-12-08). */}
              <radialGradient id={`${idDesvanecido}-g`} cx="50%" cy="50%" r="50%">
                <stop offset="62%" stopOpacity="1" />
                <stop offset="100%" stopOpacity="0" />
              </radialGradient>
              <mask id={idDesvanecido} className="tb-mapa-desvanecido" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
                <rect width={W} height={H} fill={`url(#${idDesvanecido}-g)`} />
              </mask>
            </defs>
            <g className="tb-mapa-zoom" style={{ transform: `translate(${zoom.tx}px, ${zoom.ty}px) scale(${zoom.k})` }}>
              <g aria-hidden="true" mask={`url(#${idDesvanecido})`}>
                {contextoDelMapa.map((a) => (
                  <path key={a.ubigeo} className="tb-mapa-contexto" d={caminos.get(a.ubigeo)} vectorEffect="non-scaling-stroke" />
                ))}
              </g>
              <g className="tb-mapa-principal">{estudio.map(area)}</g>
              {/* Un área con casos más chica que el blanco, fuera del recuadro: un blanco de 24 px en su centro. */}
              <g>{burbujas ? null : estudio.map((a) => blancoDe(a, 1))}</g>
              {/* El área destacada, con su contorno encima de las vecinas. */}
              <g>{resaltadas.map((a) => realce(caminos.get(a.ubigeo), a.ubigeo))}</g>
              {burbujas ? (
                <g>
                  {estudio
                    .flatMap((a) => {
                      const ar = porUbigeo.get(a.ubigeo);
                      const v = ar ? valorDelArea(ar, medida, t) : null;
                      return ar && v !== null ? [{ a, ar, v }] : [];
                    })
                    // Las grandes van debajo de las chicas.
                    .sort((o1, o2) => o2.v - o1.v)
                    .map(({ a, ar, v }) => {
                      const c = ar.centro ?? a.centro;
                      if (!c) return null;
                      // El tamaño es la cifra que se muestra: los casos del área o su valor.
                      const radio = radioDeBurbuja(v, maxBurbuja);
                      const tono = enCasos(medida, t, ar) ? 4 : tonoDelArea(ar, l) ?? 4;
                      const { celda, resultado } = celdaDelArea(ar, medida, t, r);
                      return (
                        <g key={ar.ubigeo} transform={`translate(${p.x(c[0]).toFixed(1)} ${p.y(c[1]).toFixed(1)})`}>
                          <circle
                            className={`tb-mapa-burbuja${estaResaltada(ar) ? " is-resaltada" : ""}`}
                            r={34}
                            style={{ transform: `scale(${(radio / 34).toFixed(4)})`, "--tb-mapa-tono": colorDeTono(tono) } as CSSProperties}
                            vectorEffect="non-scaling-stroke"
                            {...marca({ celda, resultado, categoria: puedeResaltar ? { variable, codigo: ar.codigo } : null }, false)}
                          />
                        </g>
                      );
                    })}
                </g>
              ) : null}
            </g>
            {recuadro ? (
              <RecuadroDelMapa
                recuadro={recuadro}
                id={`tb-recuadro-${idPropio}`}
                contexto={contextoEnZona}
                areas={enZona.map((a) => {
                  const x = porUbigeo.get(a.ubigeo);
                  return x ? <path key={`r-${a.ubigeo}`} d={caminos.get(a.ubigeo)} vectorEffect="non-scaling-stroke" aria-hidden="true" {...propsDelArea(x, true)} /> : null;
                })}
                realce={<g>{resaltadas.filter((a) => enZona.includes(a)).map((a) => realce(caminos.get(a.ubigeo), `r-${a.ubigeo}`))}</g>}
                blancos={enZona.map((a) => blancoDe(a, recuadro.k, true))}
              />
            ) : null}
            {/* Guías de los rótulos que van fuera de su área, en el lienzo ya con el zoom. */}
            <g className="tb-mapa-guias" aria-hidden="true">
              {guias.map((g) => (
                <line key={g.clave} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
          </svg>
          <div className="tb-mapa-rotulos" aria-hidden="true" data-qa-geometry-group="mapa-rotulos" data-qa-geometry-contract="intrinsic">
            {rotulos.map((o) => (
              <span key={o.x.ubigeo} className={`tb-mapa-rot${dentroDeSuArea(o) ? " is-sobre-area" : ""}`} data-ancla={o.x.codigo} style={{ left: pct(o.q.x), top: pctY(o.q.y) }}>
                <b>{nombreDelArea(o.x)}</b>
                {sinCifra ? null : <small>{cifraDe(o.x)}</small>}
              </span>
            ))}
            {llamada && centroDeLlamada ? (
              <span className="tb-mapa-rot is-sobre-area is-llamado" data-ancla={llamada.codigo} style={{ left: pct(centroDeLlamada.x), top: pctY(centroDeLlamada.y) }}>
                <b>{nombreDelArea(llamada)}</b>
                {sinCifra ? null : <small>{cifraDe(llamada)}</small>}
              </span>
            ) : null}
          </div>
          {/* Franja de abajo, que la proyección deja libre: norte, escala y botones juntos, y la ficha del área elegida. */}
          <div className="tb-mapa-franja">
            <div className="tb-mapa-herramientas">
              <span className="tb-mapa-norte" aria-hidden="true">
                <i />N
              </span>
              <div className="tb-mapa-escala" aria-hidden="true">
                <span>{`${barra.km} km`}</span>
                <i style={{ width: largoDeEscala }} />
              </div>
              {/* En una lámina el mapa no se manipula: sin acercar ni alejar. */}
              {!conBotones ? null : (
                <div className="tb-mapa-controles" data-exportar="no">
                  <button type="button" className="tb-lector-boton" aria-label="Alejar" title="Alejar" disabled={zoom.k <= 1} onClick={() => setZoom((z) => zoomEn(z, 1 / 1.5, W / 2, H / 2, W, H))}>
                    <Minus size={14} aria-hidden="true" />
                  </button>
                  <button type="button" className="tb-lector-boton" aria-label="Acercar" title="Acercar" onClick={() => setZoom((z) => zoomEn(z, 1.5, W / 2, H / 2, W, H))}>
                    <Plus size={14} aria-hidden="true" />
                  </button>
                  {zoom.k > 1 ? (
                    <button type="button" className="tb-lector-boton tb-mapa-ver-todo" onClick={() => setZoom(ZOOM_INICIAL)}>
                      Ver todo
                    </button>
                  ) : null}
                </div>
              )}
            </div>
            {quieto ? null : (
              <p className="tb-mapa-ficha" role="status" aria-live="polite" data-exportar="no">
                {deLaFicha ? (
                  <>
                    {puestoDeLaFicha >= 0 && valorDelArea(deLaFicha, medida, t) !== null ? (
                      <b className="tb-mapa-ficha-puesto">{medida === "cifra" ? puestoDelArea(deLaFicha, puestoDeLaFicha) : puestoDeLaFicha + 1}</b>
                    ) : null}
                    <span className="tb-mapa-ficha-nombre" title={nombreDelArea(deLaFicha)}>{nombreDelArea(deLaFicha)}</span>
                    {sinCifra ? null : <b className="tb-mapa-ficha-cifra">{deLaLista(deLaFicha)}</b>}
                    {/* La base del área, salvo en la cobertura, donde es la de toda la tabla, y salvo con base pequeña, donde
                        la cifra ya son sus casos. */}
                    {t.cifra?.tipo !== "cobertura" && medida === "cifra" && !conTrama(deLaFicha) && deLaFicha.base !== null && deLaFicha.base > 0 ? (
                      <span className="tb-mapa-ficha-base">{`Base: ${formatoCasos(deLaFicha.base)}`}</span>
                    ) : null}
                  </>
                ) : null}
              </p>
            )}
          </div>
        </div>
      </div>
      {lista.length ? (
        <div ref={ladoRef} className="tb-mapa-lado">
          <ol
            className="tb-mapa-numeros"
            aria-label={`Áreas de mayor a menor, ${cuentas.areas_dibujadas} en total`}
            data-tb-lista={abierta ? "" : undefined}
            data-tb-filas={cuentas.areas_dibujadas}
            style={{ "--tb-mapa-filas": primeras.length, "--tb-mapa-filas-mitad": filasDebajo } as CSSProperties}
          >
            {primeras.map(filaDeLista)}
          </ol>
          {otras.length || abierta ? (
            quieto ? (
              <p className="tb-mapa-otras-texto">{`Otras (${otras.length})`}</p>
            ) : (
              <button type="button" className="tb-mapa-otras" aria-expanded={abierta} onClick={() => setAbierta((a) => !a)}>
                {abierta ? "Ver menos" : `Otras (${otras.length})`}
              </button>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Forma por zonas del mapa de cobertura: las áreas pintadas con el color de su zona (`MapaZonas.tsx`). */
export const esPorZonas = (b: Bloque) => b.tipo === "mapa_cobertura" && textoDelAspecto(b.aspecto, "modo_mapa") === "zonas";

export function Mapa(props: BloqueProps) {
  return esPorZonas(props.bloque) ? <MapaZonas {...props} /> : <MapaPorAreas {...props} />;
}

function MapaPorAreas({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const t = r?.territorio ?? null;
  const deResultado = bloque.tipo === "mapa_resultado";
  const [medida, setMedida] = useState<MedidaDelMapa>("cifra");
  const vigente: MedidaDelMapa = deResultado ? medida : "cifra";
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const nombre = t ? NOMBRE_DEL_NIVEL[t.nivel].toLowerCase() : "área";
  // Nombre corto de la pregunta: el rótulo del documento, el recorte del enunciado guardado o, si el título del
  // bloque es el enunciado (lo pone el inspector al elegir la pregunta), su recorte.
  const titulo = textoDelAspecto(bloque.aspecto, "titulo");
  const deTitulo = titulo && esEnunciado(titulo) ? rotuloCorto(titulo) || null : null;
  const pregunta = bloque.consulta?.variables[0] ? (rotuloCortoDe(bloque, contexto, bloque.consulta.variables[0]) ?? deTitulo ?? "Resultado") : "Resultado";
  // Sin la opción que colorea el mapa no hay cifra de qué decir la base: el pie no la afirma.
  const sinCifraElegida = !!t && t.cifra === null && vigente === "cifra";
  // En la cobertura, cuántos casos suman las áreas del mapa (prototipo: "Casos por distrito. Suman 1,567 casos."): la
  // base de la pregunta territorial, que puede ser menor que la del estudio si parte de él responde otra pregunta.
  // Con las cuentas del motor (`casosDelMapa.ts`): cuántos de los casos de la base están en el mapa y por qué quedan
  // fuera los demás, con los números que el motor publica. Con un motor anterior, la base de la pregunta, como antes.
  const deCobertura = !!t && t.cifra?.tipo === "cobertura";
  const delMotor = t ? notasDeCasosDelMapa(t.cuentas, nombre, deCobertura) : null;
  const suman = delMotor ? delMotor.join(". ") || null : deCobertura && r?.base != null && r.base > 0 ? `Suman ${formatoCasos(r.base)}` : null;
  const pie = t
    ? [
        sinCifraElegida
          ? null
          : vigente === "casos" || t.cifra?.tipo === "cobertura"
          ? enCasos(vigente, t)
            ? `Casos por ${nombre}`
            : `Porcentaje de la muestra por ${nombre}`
          : `${pregunta}, sobre la base de cada ${nombre}`,
        suman,
        // En la cobertura todas las áreas comparten la base de la tabla: la nota de base pequeña del resultado basta.
        // Con más de tres áreas el pie solo las contaría, y la leyenda ya las cuenta junto a su trama: no se repite.
        notaDeBasePequenaDelPie(t, vigente, r?.base, contexto.minimo.insuficiente),
        notaSinArea(t, contexto.geo),
      ]
        .filter(Boolean)
        .join(". ")
    : null;
  const ordenadas = t ? ordenDeLaLista(t.areas, vigente, t, contexto.minimo.insuficiente) : [];
  const clases = t ? clasesDelTerritorio(t, vigente, contexto.minimo.insuficiente) : [];
  const conFiltro = corteDesdeContexto(bloque, contexto).aplica.length > 0 || contexto.filtro.length > 0;
  // El título de partida nombra lo que el mapa muestra: los casos de cada área o su porcentaje de la muestra.
  const tituloDePartida = t && t.cifra?.tipo === "cobertura" ? (enCasos(vigente, t) ? "Casos" : "Distribución de la muestra") : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} pie={pie} avisos={r?.avisos} flotante={detalle} tituloDePartida={tituloDePartida}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          if (!t) return <EstadoPorCompletar titulo="Sin territorio" instruccion="El estudio no declara su pregunta territorial en Datos." modo={contexto.modo} />;
          if (contexto.errorDeGeo) return <EstadoError titulo="No se pudo dibujar el mapa" mensaje={contexto.errorDeGeo} />;
          if (contexto.geo === null) return <EstadoVacio titulo="Sin contornos" detalle="Los contornos de las áreas no llegaron a la vista." />;
          if (contexto.geo === undefined) return <EstadoVacio titulo="Cargando el mapa" detalle="Los contornos de las áreas todavía no llegan." />;
          return (
            <>
              <div className="tb-mapa-cabeza">
                {/* En una lámina el mapa queda en la cifra: sin selector de medida. */}
                {deResultado && contexto.modo !== "lamina" ? (
                  <div className="tb-mapa-medida" role="radiogroup" aria-label="Medida del mapa" data-exportar="no">
                    {(
                      [
                        ["casos", "Casos"],
                        ["cifra", rotuloDeLaMedida(t.cifra)],
                      ] as const
                    ).map(([k, l]) => (
                      <button key={k} type="button" role="radio" aria-checked={vigente === k} className={vigente === k ? "is-activo" : undefined} onClick={() => setMedida(k)}>
                        {l}
                      </button>
                    ))}
                  </div>
                ) : null}
                <Leyenda t={t} medida={vigente} contexto={contexto} burbujas={esDeBurbujas(bloque)} conContexto={hayContexto(contexto.geo, t)} clases={clases} conFiltro={conFiltro} />
              </div>
              <Dibujo
                bloque={bloque}
                r={res}
                t={t}
                geo={contexto.geo}
                contexto={contexto}
                medida={vigente}
                clases={clases}
                resaltado={resaltado}
                puedeResaltar={!!alResaltar}
                marca={marca}
              />
              <TablaEquivalente
                titulo={`Áreas de mayor a menor`}
                columnas={["Área", vigente === "casos" ? "Casos" : "Cifra"]}
                filas={ordenadas.map((a) => [nombreDelArea(a), textoDelArea(a, vigente, t, contexto.minimo)])}
              />
              {/* Dónde se elige la opción lo dice una sola vez el aviso del pie, solo en el editor (`causas.ts`). */}
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
