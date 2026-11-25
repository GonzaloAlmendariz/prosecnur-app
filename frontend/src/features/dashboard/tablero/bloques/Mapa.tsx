/**
 * Mapa del territorio: cobertura (los casos de cada área) y resultado (la
 * opción, la agrupación o el promedio de una pregunta en cada área), relleno o
 * con burbujas (prototipo aprobado, `bloques.js`, `mapa`;
 * `22-v18-lec-hab-mapa-leyenda`, `-mapa-burbujas`, `-mapa-zoom`).
 *
 * - La geometría llega en el contexto (`contexto.geo`: `GET /geo` en la app,
 *   `recursos/geo.json` en el visor) y se dibuja en SVG propio con la
 *   proyección de `modelo/proyeccion.ts`. El lienzo toma todo el espacio de su
 *   celda y la proyección encuadra las áreas del estudio en él, centradas; las
 *   áreas de alrededor llenan lo que sobra, tenues.
 * - El color va por clases que separan (`mapaClases.ts`): una sola área muy alta
 *   no deja a las demás del mismo tono. Un área con base pequeña no entra en las
 *   clases: se dibuja con trama y va después en la lista.
 * - Sin números sobre el mapa: se rotulan con nombre y cifra solo las primeras
 *   áreas que caben sin pisar a otra (nunca un área sin cifra o con cero), y la
 *   lista de al lado trae las 10 primeras y "Otras (N)", que se despliega. Pasar o
 *   enfocar una fila de la lista resalta su área y la rotula; un área demasiado
 *   chica para verse lleva una llamada en su centro.
 * - La escala, el norte y los botones de acercar van dentro del lienzo, en sus
 *   esquinas, en una franja que la proyección deja libre: no tapan ningún área.
 * - Zoom con la rueda, los botones y el teclado (+, -, 0 y flechas), arrastre
 *   para desplazar y doble clic para acercar un área.
 *
 * No calcula ninguna cifra. Sin store: lo comparten la app y el visor.
 */

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as EventoDePuntero } from "react";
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
import type { AreaDelResultado, Bloque, CifraDelMapa, Resultado, TerritorioDelResultado } from "../modelo/tipos";
import { BloqueMarco, corteDesdeContexto, rotuloCortoDe, segunCarga, textoDelAspecto } from "./BloqueMarco";
import { esEnunciado, rotuloCorto } from "../modelo/rotulos";
import { formatoCasos, formatoEntero } from "../modelo/formato";
import { useDetalleDelBloque, resaltada, type PropsDeMarca, type MarcaDelDetalle } from "./detalleDelBloque";
import { EstadoError, EstadoPorCompletar, EstadoVacio } from "./estados";
import { TablaEquivalente } from "./Tabla";
import { useReordenFilas } from "./animacion/useReordenFilas";
import { claseDe, clasesDelMapa, colorDeTono, esBasePequena, esClaseCero, ordenDeLaLista, PRIMERAS_DEL_MAPA, textoDeClase, umbralDeBasePequena, type ClaseDelMapa } from "./mapaClases";
import { TEXTO_AREA_EXCLUIDA } from "./causas";
import {
  celdaDelArea,
  codigosDelArea,
  codigosMarcados,
  cuentasDelTerritorio,
  enCasos,
  nombreDelArea,
  notaDeBasePequena,
  puestoDelArea,
  textoDeAreas,
  textoDelArea as textoDelAreaPublicada,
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

/** La cifra del área en palabras; un área excluida de los cruces se nombra así, ni "Sin casos" ni sin dato (M4). */
const textoDelArea = (a: AreaDelResultado, medida: MedidaDelMapa, t: TerritorioDelResultado, minimo: ContextoDeBloque["minimo"]): string =>
  a.estado === "excluida" ? TEXTO_AREA_EXCLUIDA : textoDelAreaPublicada(a, medida, t, minimo);

const W = ANCHO_DEL_MAPA;
/** Alto de la franja de la escala y los botones, en píxeles de pantalla: la proyección la deja libre abajo. */
const FRANJA_PX = 40;
/** Lado en pantalla por debajo del cual un área del estudio lleva una llamada para verse. */
const LADO_VISIBLE_PX = 12;

/** Forma del mapa: áreas rellenas o burbujas sobre el centro de cada área (`aspecto.modo_mapa`). */
export const esDeBurbujas = (b: Bloque) => textoDelAspecto(b.aspecto, "modo_mapa") === "burbujas";

/** Caja de un área en el lienzo, para acercarla con doble clic y para rotularla. */
function cajaEnLienzo(a: AreaDelMapa, p: Proyeccion) {
  const c = cajaDeAnillos(a.anillos);
  if (!c) return null;
  return { x0: p.x(c[0]), y0: p.y(c[3]), x1: p.x(c[2]), y1: p.y(c[1]) };
}

/** Alto del lienzo en unidades del dibujo para la razón de la caja en pantalla (de 1 a 2 hasta 2 a 1). */
export function altoDelLienzo(anchoPx: number, altoPx: number): number {
  if (!(anchoPx > 0) || !(altoPx > 0)) return 450;
  return Math.round(Math.min(2, Math.max(0.5, altoPx / anchoPx)) * W);
}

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

function Dibujo({ bloque, r, t, geo, contexto, medida, clases, resaltado, puedeResaltar, marca }: CuerpoProps) {
  const [zoom, setZoom] = useState<Zoom>(ZOOM_INICIAL);
  const [enfocada, setEnfocada] = useState<string | null>(null);
  // Área elegida al pulsarla (o al pulsar su fila): su nombre, su cifra y su base quedan en la ficha de abajo.
  const [elegida, setElegida] = useState<string | null>(null);
  const [abierta, setAbierta] = useState(false);
  const marco = useRef<HTMLDivElement>(null);
  const filasDeLista = useRef(new Map<string, HTMLElement>());
  const arrastre = useRef<{ x: number; y: number } | null>(null);
  const [caja, setCaja] = useState({ w: 0, h: 0 });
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

  // Medidas del lienzo en pantalla: el dibujo toma su razón, así llena la celda a todo el ancho, en dos tercios o en mitad.
  useEffect(() => {
    const el = marco.current;
    if (!el) return undefined;
    const medir = () => setCaja((c) => (c.w === el.clientWidth && c.h === el.clientHeight ? c : { w: el.clientWidth, h: el.clientHeight }));
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = altoDelLienzo(caja.w, caja.h);
  const unidad = caja.w > 0 ? W / caja.w : 1;
  const franja = FRANJA_PX * unidad;
  // Encuadre a las áreas del estudio con margen, en el lienzo sin la franja de abajo: llenan el espacio y quedan centradas.
  const p = useMemo(
    () => proyectar(vistaDelEstudio(geo, new Set(porUbigeo.keys()), 0.04) ?? cajaDeAnillos(geo.areas.flatMap((a) => a.anillos)) ?? [-1, -1, 1, 1], W, Math.max(1, H - franja)),
    [geo, porUbigeo, H, franja],
  );
  const caminos = useMemo(() => new Map(geo.areas.map((a) => [a.ubigeo, caminoDeAnillos(a.anillos, p)])), [geo.areas, p]);
  // Contornos de las áreas del estudio en el lienzo, con el zoom: los rótulos se ubican contra ellos.
  const formasEnLienzo: FormasDelLienzo = useMemo(
    () =>
      new Map(
        geo.areas
          .filter((a) => a.estudio && porUbigeo.has(a.ubigeo))
          .map((a) => [
            a.ubigeo,
            a.anillos.map((r) => {
              const out: number[] = [];
              for (let i = 0; i + 1 < r.length; i += 2) {
                const q = conZoom(zoom, p.x(r[i]), p.y(r[i + 1]));
                out.push(q.x, q.y);
              }
              return out;
            }),
          ]),
      ),
    [geo.areas, porUbigeo, p, zoom],
  );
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
  const estudio = geo.areas.filter((a) => a.estudio && porUbigeo.has(a.ubigeo));
  const contextoDelMapa = geo.areas.filter((a) => !(a.estudio && porUbigeo.has(a.ubigeo)));
  // Cuántas áreas: la cuenta del motor, la misma en todos los bloques de la variable.
  const cuentas = cuentasDelTerritorio(t);
  const titulo = `Mapa de ${textoDeAreas(cuentas.areas_dibujadas)}`;
  const variable = t.variable;
  const valores = t.areas.map((a) => valorDelArea(a, medida, t)).filter((v): v is number => v !== null);
  const maxBurbuja = valores.length ? Math.max(...valores) : 0;
  const barra = barraDeEscala(p, zoom.k, W);
  const geoDe = useMemo(() => new Map(geo.areas.map((a) => [a.ubigeo, a])), [geo.areas]);
  const estaResaltada = (x: AreaDelResultado) => enfocada === x.ubigeo || elegida === x.ubigeo || codigosDelArea(x).some((c) => resaltada(resaltado, variable, c));

  const area = (a: AreaDelMapa) => {
    const x = porUbigeo.get(a.ubigeo);
    if (!x) return null;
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
    const cajaDelArea = cajaEnLienzo(a, p);
    const estilo: CSSProperties | undefined =
      tono !== null && tono > 0 ? ({ "--tb-mapa-tono": colorDeTono(tono) } as CSSProperties) : chica && !burbujas ? { fill: `url(#${idTrama})` } : undefined;
    return (
      <path
        // Una sola clave por área: con otro filtro el nodo sigue y su color pasa del tono anterior al nuevo (`fill`).
        key={a.ubigeo}
        className={clasesCss.join(" ")}
        d={caminos.get(a.ubigeo)}
        style={estilo}
        vectorEffect="non-scaling-stroke"
        data-ancla={x.codigo}
        role="img"
        aria-label={`${nombreDelArea(x)}: ${textoDelArea(x, medida, t, contexto.minimo)}`}
        onDoubleClick={cajaDelArea && !quieto ? () => setZoom(encuadrar(cajaDelArea, W, H)) : undefined}
        // El foco y el Enter de la marca (`detalleDelBloque`) llevan al mismo clic: elegir el área.
        data-clic-delegado="el área toma el foco y el Enter de su marca"
        onClick={quieto ? undefined : () => setElegida((e) => (e === x.ubigeo ? null : x.ubigeo))}
        onMouseEnter={() => setEnfocada(x.ubigeo)}
        onMouseLeave={() => setEnfocada((e) => (e === x.ubigeo ? null : e))}
        {...marca({ celda, resultado, categoria: puedeResaltar ? { variable, codigo: x.codigo } : null })}
      />
    );
  };

  // Sin la opción que colorea el mapa, cada área diría "Sin cifra elegida": la leyenda ya lo dice una vez.
  const sinCifra = t.cifra === null && medida === "cifra";
  const cifraDe = (x: AreaDelResultado) => (sinCifra ? "" : textoDelArea(x, medida, t, contexto.minimo));
  const lista = ordenDeLaLista(t.areas, medida, t, insuficiente);
  const centroEnLienzo = (x: AreaDelResultado) => {
    const a = geoDe.get(x.ubigeo);
    // Sin punto de rótulo, el centro de su caja.
    const k = a && !(x.centro ?? a.centro) ? cajaDeAnillos(a.anillos) : null;
    const c = x.centro ?? a?.centro ?? (k ? ([(k[0] + k[2]) / 2, (k[1] + k[3]) / 2] as const) : null);
    return a && c ? conZoom(zoom, p.x(c[0]), p.y(c[1])) : null;
  };
  const cajaConZoom = (x: AreaDelResultado): CajaDelLienzo | null => {
    const a = geoDe.get(x.ubigeo);
    const c = a ? cajaEnLienzo(a, p) : null;
    if (!c) return null;
    const q0 = conZoom(zoom, c.x0, c.y0);
    const q1 = conZoom(zoom, c.x1, c.y1);
    return { x0: q0.x, y0: q0.y, x1: q1.x, y1: q1.y };
  };
  // Rótulos: las primeras áreas de la lista con cifra mayor que cero y base suficiente, con nombre y cifra, dentro
  // de su área si caben o a un lado; la que no cabe sin pisar a otra no se rotula (está en la lista). En una lámina,
  // ninguno: la lista basta y los rótulos se montaban al escalar.
  const rotulables = quieto
    ? []
    : lista.slice(0, PRIMERAS_DEL_MAPA).filter((x) => {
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
    return cajaDelRotulo ? [{ clave: x.ubigeo, numero: i + 1, centro, caja: cajaDelRotulo, nombre: nombreDelArea(x), texto: cifraDe(x) }] : [];
  });
  // La franja de abajo (escala y botones) y la esquina del norte quedan reservadas: ningún rótulo las pisa.
  // Las demás áreas del estudio tampoco se tapan: un rótulo va dentro de la suya o en un lugar sin áreas.
  // Con el contorno de cada área (no su caja) se rotula en el mar o sobre el contexto sin tapar otra área del estudio.
  const reservadas: CajaDelLienzo[] = [
    { x0: 0, y0: H - franja, x1: W, y1: H },
    { x0: W - 34 * unidad, y0: 0, x1: W, y1: 40 * unidad },
  ];
  const formas = burbujas ? undefined : formasEnLienzo;
  const ubicados = ubicarRotulos(anclas, caja.w, W, H, burbujas ? [...reservadas, ...t.areas.flatMap((x) => [cajaConZoom(x)].filter((c): c is CajaDelLienzo => c !== null))] : reservadas, burbujas, formas);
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
  // Áreas de la lista demasiado chicas para verse en pantalla (una capital dentro del país): una llamada en su centro.
  const diminutas = caja.w > 0 && !burbujas
    ? lista.slice(0, PRIMERAS_DEL_MAPA).flatMap((x) => {
        const c = cajaConZoom(x);
        const centro = centroEnLienzo(x);
        if (!c || !centro || valorDelArea(x, medida, t) === null) return [];
        const lado = Math.max(c.x1 - c.x0, c.y1 - c.y0) / unidad;
        return lado < LADO_VISIBLE_PX ? [{ x, centro, tono: tonoDelArea(x, l) }] : [];
      })
    : [];
  // Ficha del área elegida: la que el lector pulsó o, si no hay, la que el filtro marca; el puntero la cambia mientras pasa.
  const deLaFicha = (enfocada ? porUbigeo.get(enfocada) : undefined) ?? (elegida ? porUbigeo.get(elegida) : undefined) ?? t.areas.find(estaMarcada) ?? null;
  const puestoDeLaFicha = deLaFicha ? lista.indexOf(deLaFicha) : -1;
  const largoDeEscala = caja.w > 0 ? `${((barra.largo / W) * caja.w).toFixed(1)}px` : pct(barra.largo);
  const primeras = lista.slice(0, PRIMERAS_DEL_MAPA);
  const otras = lista.slice(PRIMERAS_DEL_MAPA);
  useReordenFilas(filasDeLista, (abierta ? lista : primeras).map((x) => x.ubigeo), contexto.movimientoReducido || quieto, { conEntradas: true });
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
    // La fila se enfoca con el teclado y lleva el detalle y el resaltado de las demás marcas; además rotula su área.
    const m = quieto ? null : marca({ celda, resultado, categoria: puedeResaltar ? { variable, codigo: x.codigo } : null });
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
        <i className={`tb-mapa-muestra${chica ? " is-trama" : ""}${tono === 0 ? " is-cero" : ""}`} style={tono !== null && tono > 0 ? ({ "--tb-mapa-tono": colorDeTono(tono) } as CSSProperties) : undefined} aria-hidden="true" />
        <span title={nombreDelArea(x)}>{nombreDelArea(x)}</span>
        {sinCifra ? null : <span>{cifraEnLaLista(chica, x.base, cifraDe(x))}</span>}
      </li>
    );
  };
  return (
    <div className="tb-mapa">
      <div className="tb-mapa-marco">
        <div
          ref={marco}
          className={`tb-mapa-lienzo${zoom.k > 1 ? " is-acercado" : ""}`}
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
              {/* Contexto desvanecido hacia el borde (prototipo, `tb-desv`): las áreas de alrededor ubican sin competir. */}
              <radialGradient id={`${idDesvanecido}-g`} cx="50%" cy="50%" r="62%">
                <stop offset="50%" stopOpacity="1" />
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
              <g>{estudio.map(area)}</g>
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
            {/* Guías de los rótulos que van fuera de su área, en el lienzo ya con el zoom. */}
            <g className="tb-mapa-guias" aria-hidden="true">
              {guias.map((g) => (
                <line key={g.clave} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
          </svg>
          <div className="tb-mapa-rotulos" aria-hidden="true" data-qa-geometry-group="mapa-rotulos" data-qa-geometry-contract="intrinsic">
            {diminutas.map(({ x, centro, tono }) => (
              <span
                key={`llamada-${x.ubigeo}`}
                className={`tb-mapa-llamada${estaResaltada(x) ? " is-resaltada" : ""}`}
                data-ancla={x.codigo}
                style={{ left: pct(centro.x), top: pctY(centro.y), ...(tono !== null ? { "--tb-mapa-tono": colorDeTono(tono) } : {}) } as CSSProperties}
              />
            ))}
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
          <span className="tb-mapa-norte" aria-hidden="true">
            <i />N
          </span>
          {/* Franja de abajo, que la proyección deja libre: escala, ficha del área elegida y botones, sin pisarse. */}
          <div className="tb-mapa-franja">
            <div className="tb-mapa-escala" aria-hidden="true">
              <span>{`${barra.km} km`}</span>
              <i style={{ width: largoDeEscala }} />
            </div>
            {quieto ? null : (
              <p className="tb-mapa-ficha" role="status" aria-live="polite" data-exportar="no">
                {deLaFicha ? (
                  <>
                    {puestoDeLaFicha >= 0 && valorDelArea(deLaFicha, medida, t) !== null ? (
                      <b className="tb-mapa-ficha-puesto">{medida === "cifra" ? puestoDelArea(deLaFicha, puestoDeLaFicha) : puestoDeLaFicha + 1}</b>
                    ) : null}
                    <span className="tb-mapa-ficha-nombre" title={nombreDelArea(deLaFicha)}>{nombreDelArea(deLaFicha)}</span>
                    {sinCifra ? null : <b className="tb-mapa-ficha-cifra">{cifraDe(deLaFicha)}</b>}
                    {/* La base del área, salvo en la cobertura, donde es la de toda la tabla. */}
                    {t.cifra?.tipo !== "cobertura" && medida === "cifra" && deLaFicha.base !== null && deLaFicha.base > 0 ? (
                      <span className="tb-mapa-ficha-base">{`Base: ${formatoCasos(deLaFicha.base)}`}</span>
                    ) : null}
                  </>
                ) : null}
              </p>
            )}
            {/* En una lámina el mapa no se manipula: sin acercar ni alejar. */}
            {!conBotones ? null : (
              <div className="tb-mapa-controles" data-exportar="no">
                {zoom.k > 1 ? (
                  <button type="button" className="tb-lector-boton tb-mapa-ver-todo" onClick={() => setZoom(ZOOM_INICIAL)}>
                    Ver todo
                  </button>
                ) : null}
                <button type="button" className="tb-lector-boton" aria-label="Alejar" title="Alejar" disabled={zoom.k <= 1} onClick={() => setZoom((z) => zoomEn(z, 1 / 1.5, W / 2, H / 2, W, H))}>
                  <Minus size={14} aria-hidden="true" />
                </button>
                <button type="button" className="tb-lector-boton" aria-label="Acercar" title="Acercar" onClick={() => setZoom((z) => zoomEn(z, 1.5, W / 2, H / 2, W, H))}>
                  <Plus size={14} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      {lista.length ? (
        <div className="tb-mapa-lado">
          <ol
            className="tb-mapa-numeros"
            aria-label={`Áreas de mayor a menor, ${cuentas.areas_dibujadas} en total`}
            style={{ "--tb-mapa-filas": abierta ? lista.length : primeras.length, "--tb-mapa-filas-mitad": Math.ceil((abierta ? lista.length : primeras.length) / 2) } as CSSProperties}
          >
            {primeras.map(filaDeLista)}
            {abierta ? otras.map((x, i) => filaDeLista(x, i + PRIMERAS_DEL_MAPA)) : null}
          </ol>
          {otras.length ? (
            quieto ? (
              <p className="tb-mapa-otras-texto">{`Otras (${otras.length})`}</p>
            ) : (
              <button type="button" className="tb-mapa-otras" aria-expanded={abierta} onClick={() => setAbierta((a) => !a)}>
                {abierta ? `Solo las ${PRIMERAS_DEL_MAPA} primeras` : `Otras (${otras.length})`}
              </button>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Leyenda por clases: una muestra por clase con las cifras que reúne, y los estados que el mapa tiene. */
function Leyenda({ t, medida, contexto, burbujas, conContexto, clases, conFiltro }: { t: TerritorioDelResultado; medida: MedidaDelMapa; contexto: ContextoDeBloque; burbujas: boolean; conContexto: boolean; clases: ClaseDelMapa[]; conFiltro: boolean }) {
  const insuficiente = contexto.minimo.insuficiente;
  const conValor = t.areas.filter((a) => valorDelArea(a, medida, t) !== null);
  const mayor = ordenDeLaLista(conValor, medida, t, insuficiente)[0];
  const sinCasos = t.areas.some((a) => a.estado === "sin_casos");
  const sinDato = t.areas.some((a) => a.estado !== "sin_casos" && a.estado !== "excluida" && valorDelArea(a, medida, t) === null);
  const excluidas = t.areas.some((a) => a.estado === "excluida");
  const chicas = t.areas.some((a) => esBasePequena(a, medida, t, insuficiente));
  const suficientes = sinEscalaDeColor(t, medida, insuficiente);
  const cuantasChicas = t.areas.filter((a) => esBasePequena(a, medida, t, insuficiente)).length;
  const casos = enCasos(medida, t);
  // Los ceros de los casos o de la cobertura son áreas sin casos: una sola entrada con las áreas sin casos.
  const ceroSinCasos = casos || t.cifra?.tipo === "cobertura";
  const textoSinCasos = conFiltro ? "Sin casos con este filtro" : "Sin casos";
  const conCero = clases.some(esClaseCero);
  return (
    <ul className="tb-mapa-leyenda" aria-label="Leyenda">
      {burbujas && mayor ? (
        <li className="tb-mapa-ley-burbujas">
          <i aria-hidden="true" />
          <span>{`Tamaño: hasta ${textoDelArea(mayor, medida, t, contexto.minimo)}`}</span>
        </li>
      ) : (
        clases.map((c) =>
          esClaseCero(c) ? (
            <li key="cero">
              <i className="is-sin-casos" aria-hidden="true" />
              {ceroSinCasos ? textoSinCasos : textoDeClase(c, casos, t.cifra?.tipo === "promedio")}
            </li>
          ) : (
            <li key={`${c.desde}-${c.hasta}`} className="tb-mapa-ley-clase">
              <i style={{ "--tb-mapa-tono": colorDeTono(c.tono) } as CSSProperties} aria-hidden="true" />
              {textoDeClase(c, casos, t.cifra?.tipo === "promedio")}
            </li>
          ),
        )
      )}
      {suficientes !== null ? (
        <li className="tb-mapa-ley-sin-escala">
          <i className="is-trama" aria-hidden="true" />
          {textoSinEscala(suficientes, umbralDeBasePequena(t, insuficiente))}
        </li>
      ) : chicas ? (
        <li>
          <i className="is-trama" aria-hidden="true" />
          {textoDeBasesPequenas(t.cuentas?.areas_base_pequena ?? cuantasChicas, t.cuentas?.areas_con_casos ?? conValor.length, umbralDeBasePequena(t, insuficiente))}
        </li>
      ) : null}
      {sinCasos && !(conCero && ceroSinCasos) ? (
        <li>
          <i className="is-sin-casos" aria-hidden="true" />
          {textoSinCasos}
        </li>
      ) : null}
      {excluidas ? (
        <li>
          <i className="is-sin-dato" aria-hidden="true" />
          {TEXTO_AREA_EXCLUIDA}
        </li>
      ) : null}
      {sinDato ? (
        <li>
          <i className="is-sin-dato" aria-hidden="true" />
          {t.cifra === null && medida === "cifra" ? "Sin cifra elegida" : `Sin dato: menos de ${contexto.minimo.suprimir} casos o una cifra que permitiría deducir otra`}
        </li>
      ) : null}
      {/* Solo si el mapa dibuja áreas de alrededor: la leyenda nombra lo que se ve. */}
      {conContexto ? (
        <li>
          <i className="is-contexto" aria-hidden="true" />
          Fuera del estudio
        </li>
      ) : null}
    </ul>
  );
}

/** ¿El mapa dibuja áreas fuera del estudio? Las del contorno que no son del estudio o no traen resultado. */
function hayContexto(geo: GeoDelTablero, t: TerritorioDelResultado): boolean {
  const conResultado = new Set(t.areas.map((a) => a.ubigeo));
  return geo.areas.some((a) => !(a.estudio && conResultado.has(a.ubigeo)));
}

/** Categorías del estudio que no están en el mapa, por su nombre: "Fuera del mapa: Lima provincias, En el extranjero". */
export function notaSinArea(t: TerritorioDelResultado): string | null {
  if (!t.sin_area.length) return null;
  const nombres = t.sin_area.map((s) => s.etiqueta?.trim() || s.codigo);
  const lista = nombres.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
  return `Fuera del mapa: ${lista}`;
}

/**
 * Áreas con cifra y base suficiente, cuando son menos de dos y hay alguna con base pequeña: entonces no hay escala de
 * color que comparar (decisión conservadora del 2026-11-25). El mapa va sin clases, todas las áreas con la trama de la
 * base pequeña y la lista con sus casos; la leyenda lo dice. `null` si el mapa sí lleva clases.
 */
export function sinEscalaDeColor(t: TerritorioDelResultado, medida: MedidaDelMapa, insuficiente: number): number | null {
  const conValor = t.areas.filter((a) => valorDelArea(a, medida, t) !== null);
  if (!conValor.some((a) => esBasePequena(a, medida, t, insuficiente))) return null;
  const suficientes = conValor.filter((a) => !esBasePequena(a, medida, t, insuficiente)).length;
  return suficientes < 2 ? suficientes : null;
}

/** Lo que dice la leyenda de un mapa sin escala de color: cuántas áreas llegan al umbral. */
export function textoSinEscala(suficientes: number, umbral: number): string {
  const casos = `${formatoEntero(umbral)} casos`;
  return suficientes === 0 ? `Sin escala de color: ningún área llega a ${casos}` : `Sin escala de color: solo 1 área llega a ${casos}`;
}

/** Clases de color de las áreas con cifra y base suficiente (`mapaClases.ts`); ninguna sin escala (`sinEscalaDeColor`). */
export function clasesDelTerritorio(t: TerritorioDelResultado, medida: MedidaDelMapa, insuficiente: number): ClaseDelMapa[] {
  if (sinEscalaDeColor(t, medida, insuficiente) !== null) return [];
  const valores = t.areas.filter((a) => !esBasePequena(a, medida, t, insuficiente)).map((a) => valorDelArea(a, medida, t)).filter((v): v is number => v !== null);
  // Un promedio de 0 es una cifra más: solo los conteos y los porcentajes llevan la clase de los ceros.
  return clasesDelMapa(valores, 5, medida === "casos" || t.cifra?.tipo !== "promedio");
}

/**
 * Lo que la lista dice de un área: su cifra o, si su base es pequeña, sus casos ("1 caso"). Un "100.0 %" con 1 caso se
 * leía como resultado; la trama de la muestra ya marca la base pequeña (2026-11-25).
 */
export function cifraEnLaLista(chica: boolean, base: number | null, cifra: string): string {
  return chica && base !== null ? formatoCasos(base) : cifra;
}

/**
 * Entrada de la leyenda para la base pequeña: con la cuenta cuando son más de la mitad de las áreas. Las cuentas salen
 * de `territorio.cuentas` (`areas_base_pequena` sobre `areas_con_casos`) y, en un motor anterior, de las áreas que llegan.
 */
export function textoDeBasesPequenas(chicas: number, total: number, umbral: number): string {
  return total > 0 && chicas * 2 > total ? `${formatoEntero(chicas)} de ${formatoEntero(total)} áreas con menos de ${formatoEntero(umbral)} casos` : `Base de menos de ${formatoEntero(umbral)} casos`;
}

/** Nombre del botón de la cifra en el conmutador del mapa: la medida, igual en cualquier ancho. */
export function rotuloDeLaMedida(cifra: CifraDelMapa): string {
  return cifra?.tipo === "promedio" ? "Promedio" : "Porcentaje";
}

export function Mapa({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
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
  const pie = t
    ? [
        sinCifraElegida
          ? null
          : vigente === "casos" || t.cifra?.tipo === "cobertura"
          ? enCasos(vigente, t)
            ? `Casos por ${nombre}`
            : `Porcentaje de la muestra por ${nombre}`
          : `${pregunta}, sobre la base de cada ${nombre}`,
        // En la cobertura todas las áreas comparten la base de la tabla: la nota de base pequeña del resultado basta.
        notaDeBasePequena(t.areas.filter((a) => a.base !== r?.base), umbralDeBasePequena(t, contexto.minimo.insuficiente)),
        notaSinArea(t),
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
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pie} avisos={r?.avisos} flotante={detalle} tituloDePartida={tituloDePartida}>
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
