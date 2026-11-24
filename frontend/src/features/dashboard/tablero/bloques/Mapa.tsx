/**
 * Mapa del territorio: cobertura (los casos de cada área) y resultado (la
 * opción, la agrupación o el promedio de una pregunta en cada área), relleno o
 * con burbujas (prototipo aprobado, `bloques.js`, `mapa`;
 * `22-v18-lec-hab-mapa-leyenda`, `-mapa-burbujas`, `-mapa-zoom`).
 *
 * - La geometría llega en el contexto (`contexto.geo`: `GET /geo` en la app,
 *   `recursos/geo.json` en el visor) y se dibuja en SVG propio con la
 *   proyección de `modelo/proyeccion.ts`. Las áreas del estudio se colorean;
 *   las de contexto se dibujan tenues.
 * - Las cifras son las de `territorio.areas` del resultado: el valor de cada
 *   área y su base. En el modo de partida toda área con casos se colorea y la de
 *   base pequeña lo dice al pie; un área sin casos queda vacía y se dice; en el
 *   modo estricto un área sin dato se dibuja como tal, con su causa.
 * - En el mapa de resultado, el lector cambia entre la cifra y los casos de cada
 *   área (su base): los rellenos aparecen por opacidad y las burbujas cambian de
 *   tamaño con `transform`.
 * - Zoom con la rueda, los botones y el teclado (+, -, 0 y flechas), arrastre
 *   para desplazar y doble clic para acercar un área.
 * - Cada área se enfoca y responde a Enter y Espacio como al clic; el detalle
 *   del puntero y el resaltado son los de las demás marcas. Los rótulos son HTML
 *   sobre el dibujo (sin texto de SVG) y la tabla de áreas ordenadas es el
 *   equivalente completo para el lector de pantalla.
 *
 * No calcula ninguna cifra. Sin store: lo comparten la app y el visor.
 */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as EventoDePuntero } from "react";
import { Minus, Plus } from "../../../../vendor/lucide-react";
import type { BloqueProps, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import { causaSinArea, NOMBRE_DEL_NIVEL, vistaDelEstudio, type AreaDelMapa, type GeoDelTablero, type MotivoSinArea } from "../modelo/geo";
import {
  ALTO_DEL_MAPA,
  ANCHO_DEL_MAPA,
  barraDeEscala,
  cajaDeAnillos,
  caminoDeAnillos,
  conZoom,
  desplazar,
  encuadrar,
  proyectar,
  radioDeBurbuja,
  tonoRelativo,
  ZOOM_INICIAL,
  zoomEn,
  type Proyeccion,
  type Zoom,
} from "../modelo/proyeccion";
import type { AreaDelResultado, Bloque, Resultado, TerritorioDelResultado } from "../modelo/tipos";
import { BloqueMarco, corteDesdeContexto, rotuloCortoDe, segunCarga, textoDelAspecto } from "./BloqueMarco";
import { esEnunciado, rotuloCorto } from "../modelo/rotulos";
import { useDetalleDelBloque, resaltada, type PropsDeMarca, type MarcaDelDetalle } from "./detalleDelBloque";
import { EstadoError, EstadoPorCompletar, EstadoVacio } from "./estados";
import { TablaEquivalente } from "./Tabla";
import {
  celdaDelArea,
  codigosMarcados,
  enCasos,
  nombreDelArea,
  notaDeBasePequena,
  ordenarAreas,
  textoDelArea,
  ubicarRotulos,
  valorDelArea,
  type AnclaDeRotulo,
  type CajaDelLienzo,
  type MedidaDelMapa,
} from "./territorio";

const W = ANCHO_DEL_MAPA;
const H = ALTO_DEL_MAPA;

/** Forma del mapa: áreas rellenas o burbujas sobre el centro de cada área (`aspecto.modo_mapa`). */
export const esDeBurbujas = (b: Bloque) => textoDelAspecto(b.aspecto, "modo_mapa") === "burbujas";

const pct = (x: number) => `${((x / W) * 100).toFixed(3)}%`;
const pctY = (y: number) => `${((y / H) * 100).toFixed(3)}%`;

/** Caja de un área en el lienzo, para acercarla con doble clic. */
function cajaEnLienzo(a: AreaDelMapa, p: Proyeccion) {
  const c = cajaDeAnillos(a.anillos);
  if (!c) return null;
  return { x0: p.x(c[0]), y0: p.y(c[3]), x1: p.x(c[2]), y1: p.y(c[1]) };
}

type CuerpoProps = {
  bloque: Bloque;
  r: Resultado;
  t: TerritorioDelResultado;
  geo: GeoDelTablero;
  contexto: ContextoDeBloque;
  medida: MedidaDelMapa;
  resaltado: Resaltado;
  puedeResaltar: boolean;
  marca: (m: MarcaDelDetalle, teclado?: boolean) => PropsDeMarca;
};

function Dibujo({ bloque, r, t, geo, contexto, medida, resaltado, puedeResaltar, marca }: CuerpoProps) {
  const [zoom, setZoom] = useState<Zoom>(ZOOM_INICIAL);
  const marco = useRef<HTMLDivElement>(null);
  const arrastre = useRef<{ x: number; y: number } | null>(null);
  const [anchoEnPantalla, setAnchoEnPantalla] = useState(0);
  const burbujas = esDeBurbujas(bloque);
  const porUbigeo = useMemo(() => new Map(t.areas.map((a) => [a.ubigeo, a])), [t.areas]);
  // Encuadre a las áreas del estudio con margen: llenan el lienzo y el contexto queda alrededor.
  const p = useMemo(
    () => proyectar(vistaDelEstudio(geo, new Set(porUbigeo.keys())) ?? cajaDeAnillos(geo.areas.flatMap((a) => a.anillos)) ?? [-1, -1, 1, 1]),
    [geo, porUbigeo],
  );
  const marcados = new Set(codigosMarcados(r, corteDesdeContexto(bloque, contexto).propios));
  const valores = t.areas.map((a) => valorDelArea(a, medida, t)).filter((v): v is number => v !== null);
  const min = valores.length ? Math.min(...valores) : 0;
  const max = valores.length ? Math.max(...valores) : 0;
  const caminos = useMemo(() => new Map(geo.areas.map((a) => [a.ubigeo, caminoDeAnillos(a.anillos, p)])), [geo.areas, p]);

  // Ancho del mapa en pantalla: decide cuánto lienzo ocupa cada rótulo.
  useEffect(() => {
    const el = marco.current;
    if (!el) return undefined;
    const medir = () => setAnchoEnPantalla(el.clientWidth);
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // En una lámina el mapa no se manipula: ni rueda, ni doble clic, ni teclas. En foco (`acercar`) se acerca solo con sus
  // botones y, acercado, se arrastra; al salir del foco vuelve a verse entero.
  const quieto = contexto.modo === "lamina";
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
      const caja = el.getBoundingClientRect();
      const px = ((e.clientX - caja.left) / Math.max(1, caja.width)) * W;
      const py = ((e.clientY - caja.top) / Math.max(1, caja.height)) * H;
      setZoom((z) => zoomEn(z, e.deltaY < 0 ? 1.25 : 0.8, px, py));
    };
    el.addEventListener("wheel", rueda, { passive: false });
    return () => el.removeEventListener("wheel", rueda);
  }, [quieto]);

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
    setZoom((z) => desplazar(z, dx, dy));
  };
  const soltar = () => {
    arrastre.current = null;
  };
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const paso = 40;
    const acciones: Record<string, () => Zoom> = {
      "+": () => zoomEn(zoom, 1.25, W / 2, H / 2),
      "=": () => zoomEn(zoom, 1.25, W / 2, H / 2),
      "-": () => zoomEn(zoom, 0.8, W / 2, H / 2),
      "0": () => ZOOM_INICIAL,
      ArrowLeft: () => desplazar(zoom, paso, 0),
      ArrowRight: () => desplazar(zoom, -paso, 0),
      ArrowUp: () => desplazar(zoom, 0, paso),
      ArrowDown: () => desplazar(zoom, 0, -paso),
    };
    const accion = acciones[e.key];
    if (!accion) return;
    e.preventDefault();
    setZoom(accion());
  };

  const estudio = geo.areas.filter((a) => a.estudio && porUbigeo.has(a.ubigeo));
  const contextoDelMapa = geo.areas.filter((a) => !(a.estudio && porUbigeo.has(a.ubigeo)));
  const titulo = `Mapa de ${estudio.length} ${estudio.length === 1 ? "área" : "áreas"}`;
  const variable = t.variable;
  const maxBurbuja = valores.length ? Math.max(...valores) : 0;
  const barra = barraDeEscala(p, zoom.k);

  const area = (a: AreaDelMapa) => {
    const x = porUbigeo.get(a.ubigeo);
    if (!x) return null;
    const v = valorDelArea(x, medida, t);
    const conColor = v !== null && !burbujas;
    const tono = v !== null ? Math.round(18 + tonoRelativo(v, min, max) * 82) : 0;
    const { celda, resultado } = celdaDelArea(x, medida, t, r);
    const clases = [
      "tb-mapa-area",
      conColor ? "tb-aparece" : "",
      burbujas ? "is-bajo-burbuja" : "",
      x.estado === "sin_casos" ? "is-sin-casos" : "",
      v === null && x.estado !== "sin_casos" ? "is-sin-dato" : "",
      x.base_pequena ? "is-base-pequena" : "",
      marcados.has(x.codigo) ? "is-marcada" : "",
      resaltada(resaltado, variable, x.codigo) ? "is-resaltada" : "",
    ].filter(Boolean);
    const caja = cajaEnLienzo(a, p);
    return (
      <path
        // La clave lleva la medida y el tono: el relleno nuevo aparece por opacidad (solo `opacity`).
        key={`${a.ubigeo}-${medida}-${tono}`}
        className={clases.join(" ")}
        d={caminos.get(a.ubigeo)}
        style={conColor ? ({ "--tb-calor": `${tono}%` } as CSSProperties) : undefined}
        vectorEffect="non-scaling-stroke"
        data-ancla={x.codigo}
        role="img"
        aria-label={`${nombreDelArea(x)}: ${textoDelArea(x, medida, t, contexto.minimo)}`}
        onDoubleClick={caja && !quieto ? () => setZoom(encuadrar(caja)) : undefined}
        {...marca({ celda, resultado, categoria: puedeResaltar ? { variable, codigo: x.codigo } : null })}
      />
    );
  };

  // Rótulos: de mayor a menor cifra, dentro de su área si cabe o a un lado; el que no cabe sin pisar a otro rótulo,
  // a otra área, a un número o a los controles va como su número del orden, con la lista debajo del mapa
  // (prototipo, "Números del mapa"). Las cajas se miden con el ancho del mapa en pantalla: en un bloque angosto el
  // mismo rótulo ocupa más lienzo.
  // Sin la opción que colorea el mapa, cada área diría "Sin cifra elegida": la leyenda ya lo dice una vez.
  const sinCifra = t.cifra === null && medida === "cifra";
  const cifraDe = (x: AreaDelResultado) => (sinCifra ? "" : textoDelArea(x, medida, t, contexto.minimo));
  const orden = ordenarAreas(t.areas, medida, t);
  const anclas = orden.flatMap((x, i): AnclaDeRotulo[] => {
    const a = geo.areas.find((g) => g.ubigeo === x.ubigeo);
    const c = x.centro ?? a?.centro;
    if (!a || !c || !porUbigeo.has(x.ubigeo)) return [];
    const centro = conZoom(zoom, p.x(c[0]), p.y(c[1]));
    if (centro.x < 0 || centro.x > W || centro.y < 0 || centro.y > H) return [];
    const v = burbujas ? valorDelArea(x, medida, t) : null;
    let caja: CajaDelLienzo;
    if (v !== null) {
      // Con burbujas el rótulo se ubica alrededor de la burbuja (prototipo, `-mapa-burbujas`).
      const radio = radioDeBurbuja(v, maxBurbuja) * zoom.k;
      caja = { x0: centro.x - radio, y0: centro.y - radio, x1: centro.x + radio, y1: centro.y + radio };
    } else {
      const enLienzo = cajaEnLienzo(a, p);
      if (!enLienzo) return [];
      const q0 = conZoom(zoom, enLienzo.x0, enLienzo.y0);
      const q1 = conZoom(zoom, enLienzo.x1, enLienzo.y1);
      caja = { x0: q0.x, y0: q0.y, x1: q1.x, y1: q1.y };
    }
    return [{ clave: x.ubigeo, numero: i + 1, centro, caja, nombre: nombreDelArea(x), texto: cifraDe(x) }];
  });
  // La escala y los controles van en su propia franja, debajo del lienzo: no tapan ningún área, así que ni los rótulos
  // ni los números tienen que esquivarlos.
  // En una lámina (W6) cada área lleva su número y la lista va debajo: los rótulos escritos se montaban entre sí al
  // escalar la lámina, y al imprimir la lista quedaba sobre el pie (X1).
  const ubicados =
    contexto.modo === "lamina"
      ? new Map(anclas.map((o) => [o.clave, { numero: o.numero, x: o.centro.x, y: o.centro.y }]))
      : ubicarRotulos(anclas, anchoEnPantalla, W, H, [], burbujas);
  const rotulos = orden.flatMap((x) => {
    const o = ubicados.get(x.ubigeo);
    return o ? [{ x, q: { x: o.x, y: o.y }, numero: o.numero }] : [];
  });
  const numerados = rotulos.filter((o) => o.numero !== null);
  // Un rótulo sobre su área lleva fondo propio: se lee igual sobre el tono más claro y el más saturado de la rampa.
  const dentroDeSuArea = (o: (typeof rotulos)[number]) => {
    const a = anclas.find((x) => x.clave === o.x.ubigeo);
    return !!a && o.q.x >= a.caja.x0 && o.q.x <= a.caja.x1 && o.q.y >= a.caja.y0 && o.q.y <= a.caja.y1;
  };
  const largoDeEscala = anchoEnPantalla > 0 ? `${((barra.largo / W) * anchoEnPantalla).toFixed(1)}px` : pct(barra.largo);
  return (
    <div className="tb-mapa">
      {/* El marco cede alto cuando el bloque es bajo; el lienzo conserva su proporción dentro (bloques.css). */}
      <div className="tb-mapa-marco">
      <div className="tb-mapa-caja">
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
        <svg viewBox={`0 0 ${W} ${H}`} focusable="false" role="group" aria-label={titulo}>
          <g className="tb-mapa-zoom" style={{ transform: `translate(${zoom.tx}px, ${zoom.ty}px) scale(${zoom.k})` }}>
            <g aria-hidden="true">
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
                    const tono = Math.round(18 + tonoRelativo(v, min, max) * 82);
                    const { celda, resultado } = celdaDelArea(ar, medida, t, r);
                    return (
                      <g key={ar.ubigeo} transform={`translate(${p.x(c[0]).toFixed(1)} ${p.y(c[1]).toFixed(1)})`}>
                        <circle
                          className={`tb-mapa-burbuja${resaltada(resaltado, variable, ar.codigo) ? " is-resaltada" : ""}`}
                          r={34}
                          style={{ transform: `scale(${(radio / 34).toFixed(4)})`, "--tb-calor": `${enCasos(medida, t, ar) ? 72 : tono}%` } as CSSProperties}
                          vectorEffect="non-scaling-stroke"
                          {...marca({ celda, resultado, categoria: puedeResaltar ? { variable, codigo: ar.codigo } : null }, false)}
                        />
                      </g>
                    );
                  })}
              </g>
            ) : null}
          </g>
        </svg>
        <div className="tb-mapa-rotulos" aria-hidden="true" data-qa-geometry-group="mapa-rotulos" data-qa-geometry-contract="intrinsic">
          {rotulos.map((o) =>
            o.numero === null ? (
              <span key={o.x.ubigeo} className={`tb-mapa-rot${dentroDeSuArea(o) ? " is-sobre-area" : ""}`} data-ancla={o.x.codigo} style={{ left: pct(o.q.x), top: pctY(o.q.y) }}>
                <b>{nombreDelArea(o.x)}</b>
                {sinCifra ? null : <small>{cifraDe(o.x)}</small>}
              </span>
            ) : (
              <span key={o.x.ubigeo} className="tb-mapa-numero" data-ancla={o.x.codigo} data-qa-geometry-capacity="owned" style={{ left: pct(o.q.x), top: pctY(o.q.y) }}>
                {o.numero}
              </span>
            ),
          )}
        </div>
      </div>
      <div className="tb-mapa-barra">
        <div className="tb-mapa-escala" aria-hidden="true">
          <span>{`${barra.km} km`}</span>
          <i style={{ width: largoDeEscala }} />
        </div>
        {/* En una lámina el mapa no se manipula: sin acercar ni alejar. */}
        {!conBotones ? null : (
          <div className="tb-mapa-controles" data-exportar="no">
            {zoom.k > 1 ? (
              <button type="button" className="tb-lector-boton tb-mapa-ver-todo" onClick={() => setZoom(ZOOM_INICIAL)}>
                Ver todo
              </button>
            ) : null}
            <button type="button" className="tb-lector-boton" aria-label="Alejar" title="Alejar" disabled={zoom.k <= 1} onClick={() => setZoom((z) => zoomEn(z, 1 / 1.5, W / 2, H / 2))}>
              <Minus size={14} aria-hidden="true" />
            </button>
            <button type="button" className="tb-lector-boton" aria-label="Acercar" title="Acercar" onClick={() => setZoom((z) => zoomEn(z, 1.5, W / 2, H / 2))}>
              <Plus size={14} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      </div>
      </div>
      {numerados.length ? (
        <ol className="tb-mapa-numeros" aria-label="Números del mapa" data-tb-lista="">
          {numerados.map((o) => (
            <li key={o.x.ubigeo}>
              <b>{o.numero}</b>
              <span title={nombreDelArea(o.x)}>{nombreDelArea(o.x)}</span>
              {sinCifra ? null : <span>{cifraDe(o.x)}</span>}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

/** Leyenda graduada: el menor y el mayor publicados con la rampa de color, y los estados que el mapa tiene. */
function Leyenda({ t, medida, contexto, burbujas, conContexto }: { t: TerritorioDelResultado; medida: MedidaDelMapa; contexto: ContextoDeBloque; burbujas: boolean; conContexto: boolean }) {
  const conValor = t.areas.filter((a) => valorDelArea(a, medida, t) !== null);
  const orden = ordenarAreas(conValor, medida, t);
  const mayor = orden[0];
  const menor = orden[orden.length - 1];
  const sinCasos = t.areas.some((a) => a.estado === "sin_casos");
  const sinDato = t.areas.some((a) => a.estado !== "sin_casos" && valorDelArea(a, medida, t) === null);
  return (
    <ul className="tb-mapa-leyenda" aria-label="Leyenda">
      {mayor && menor ? (
        burbujas ? (
          <li className="tb-mapa-ley-burbujas">
            <i aria-hidden="true" />
            <span>{`Tamaño: hasta ${textoDelArea(mayor, medida, t, contexto.minimo)}`}</span>
          </li>
        ) : valorDelArea(menor, medida, t) === valorDelArea(mayor, medida, t) ? (
          <li>
            <i className="tb-mapa-ley-pleno" aria-hidden="true" />
            {textoDelArea(mayor, medida, t, contexto.minimo)}
          </li>
        ) : (
          <li className="tb-mapa-ley-escala">
            <span>{textoDelArea(menor, medida, t, contexto.minimo)}</span>
            <i className="tb-mapa-rampa" aria-hidden="true" />
            <span>{textoDelArea(mayor, medida, t, contexto.minimo)}</span>
          </li>
        )
      ) : null}
      {sinCasos ? (
        <li>
          <i className="is-sin-casos" aria-hidden="true" />
          Sin casos con este filtro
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

const MOTIVOS: readonly MotivoSinArea[] = ["sin_ubigeo", "sin_poligono", "otro"];

/** Categorías del estudio que no están en el mapa, con su causa (avisos `categorias_sin_area` y `areas_sin_poligono`). */
function notaSinArea(t: TerritorioDelResultado): string | null {
  if (!t.sin_area.length) return null;
  const partes = t.sin_area.map((s) => {
    const motivo = MOTIVOS.find((m) => m === s.motivo) ?? "otro";
    return `${s.etiqueta?.trim() || s.codigo} (${causaSinArea(motivo).toLowerCase()})`;
  });
  return `Fuera del mapa: ${partes.join(", ")}`;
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
        notaDeBasePequena(t.areas.filter((a) => a.base !== r?.base), contexto.minimo.insuficiente),
        notaSinArea(t),
      ]
        .filter(Boolean)
        .join(". ")
    : null;
  const ordenadas = t ? ordenarAreas(t.areas, vigente, t) : [];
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
              {/* En una lámina el mapa queda en la cifra: sin selector de medida. */}
              {deResultado && contexto.modo !== "lamina" ? (
                <div className="tb-mapa-medida" role="radiogroup" aria-label="Medida del mapa" data-exportar="no">
                  {(
                    [
                      ["casos", "Casos"],
                      ["cifra", pregunta],
                    ] as const
                  ).map(([k, l]) => (
                    <button key={k} type="button" role="radio" aria-checked={vigente === k} className={vigente === k ? "is-activo" : undefined} onClick={() => setMedida(k)}>
                      {l}
                    </button>
                  ))}
                </div>
              ) : null}
              <Leyenda t={t} medida={vigente} contexto={contexto} burbujas={esDeBurbujas(bloque)} conContexto={hayContexto(contexto.geo, t)} />
              <Dibujo
                bloque={bloque}
                r={res}
                t={t}
                geo={contexto.geo}
                contexto={contexto}
                medida={vigente}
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
