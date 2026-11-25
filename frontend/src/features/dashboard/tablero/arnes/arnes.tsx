/**
 * Arnés de robustez de los bloques (solo desarrollo): dibuja un tipo de bloque, con datos sintéticos, en cada
 * tamaño de celda de la matriz, con los componentes y las hojas de estilo reales de la página, del lienzo y de
 * las láminas. Se abre con `vite` en `/src/features/dashboard/tablero/arnes/index.html`; no forma parte de la
 * navegación ni de ningún paquete.
 *
 * Dirección: `?tipo=barras&n=12&largo=largo&series=3&modo=lector&tema=claro&ancho=1100`. Con `n=todos` dibuja
 * todos los números de categorías y los dos largos de rótulo; con `columnas=1`, la página de una columna del
 * teléfono, donde cada bloque mide lo que su contenido pide. Con `modo=lamina&escena=cierre`, la lámina de cierre con
 * la ficha técnica de 6, 10 y 14 filas (`cierre.tsx`). `window.__arnes.medir()` devuelve la medición de cada celda
 * (`medir.ts`). Con `geo=lima`, `peru`, `capital` o `metropoli`, los mapas llevan contornos reales (`mapasReales.ts`), y con
 * `filtro=si`, un filtro del lector.
 */

import { StrictMode, useLayoutEffect, useRef, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import "../../../../app/tokens.css";
import "../../../../app/tokens-datos.css";
import "../../../../app/movimiento.css";
import "../../../../app/tipografia.css";
import "../bloques/bloques.css";
import "../bloques/animacion/animacion.css";
import "../lector/publicado/lector.css";
import "../lector/publicado/tema.css";
import "../tablero.css";
import "../vista/laminas.css";
import "./arnes.css";
import { componenteDe } from "../bloques/registro";
import type { ModoDeVista } from "../modelo/contratoVista";
import { ajustarLamina } from "../vista/Lamina";
import {
  CATEGORIAS_DEL_ARNES,
  comparaSeries,
  contextoDelArnes,
  piezaDelArnes,
  TIPOS_DEL_ARNES,
  varia,
  type CasoDelArnes,
  type LargoDeRotulo,
  type TipoDelArnes,
} from "./datosDelArnes";
import { ALTO_DEL_VECINO, altoEnPx, anchoEnPx, celdaDe, LUGARES_DE_LAMINA, NOMBRE_DE_TAMANO, TAMANOS, type Tamano } from "./matriz";
import { medirHoja, medirRejillas, type MedidaDeCelda } from "./medir";
import { igualarFilas, reflujo } from "../modelo/rejilla";
import type { ColumnasDeRejilla } from "../modelo/contratoVista";
import type { Posicion } from "../modelo/tipos";
import { EscenaDeCierre, FILAS_DE_CIERRE } from "./cierre";
import { MAPAS_REALES, type MapaReal } from "./mapasReales";

declare global {
  interface Window {
    __arnes?: { medir: () => MedidaDeCelda[]; listo: boolean };
  }
}

type Modo = ModoDeVista;

const q = new URLSearchParams(window.location.search);
const tipo = (TIPOS_DEL_ARNES as readonly string[]).includes(q.get("tipo") ?? "") ? (q.get("tipo") as TipoDelArnes) : "barras";
const modo: Modo = q.get("modo") === "editor" ? "editor" : q.get("modo") === "lamina" ? "lamina" : "lector";
const tema = q.get("tema") === "oscuro" ? "oscuro" : "claro";
const anchoDePagina = Math.max(480, Number(q.get("ancho")) || 1100);
const series = Math.min(6, Math.max(2, Number(q.get("series")) || 3));
const unaColumna = q.get("columnas") === "1" && modo === "lector";
const escenaDeCierre = q.get("escena") === "cierre" && modo === "lamina";
const soloTamanos = (q.get("tamanos") ?? "").split(",").filter((t): t is Tamano => (TAMANOS as readonly string[]).includes(t));
const reparto = q.get("reparto") === "concentrado" ? "concentrado" : "parejo";
/** `geo=lima`, `peru` o `capital`: el mapa con contornos reales (`mapasReales.ts`). */
const geoReal = (MAPAS_REALES as readonly string[]).includes(q.get("geo") ?? "") ? (q.get("geo") as MapaReal) : undefined;
const escenaDeFila = q.get("escena") === "fila" && modo === "lector";
const columnasDeFila: ColumnasDeRejilla = q.get("columnas") === "6" ? 6 : 12;
/** `igualar=no`: la página sin filas que cierran, para ver el medidor en rojo. */
const sinIgualar = q.get("igualar") === "no";
/** `filtro=si`: los mapas con contornos reales llevan un filtro del lector (menos casos y el filtro en el contexto). */
const filtrado = q.get("filtro") === "si";

function casos(): CasoDelArnes[] {
  const todos = q.get("n") === "todos";
  const ns = todos ? (varia(tipo) ? [...CATEGORIAS_DEL_ARNES] : [5]) : [Number(q.get("n")) || 5];
  const largos: LargoDeRotulo[] = todos ? ["corto", "largo"] : [q.get("largo") === "largo" ? "largo" : "corto"];
  const ss = todos && comparaSeries(tipo) ? [2, 6] : [series];
  return ns.flatMap((n) => largos.flatMap((largo) => ss.map((s) => ({ tipo, categorias: n, largo, series: s, reparto, geo: geoReal, filtrado }))));
}

const claveDe = (c: CasoDelArnes, lugar: string) => `${c.tipo}|${c.categorias}|${c.largo}|${c.series}|${lugar}|${modo}|${tema}|${modo === "lamina" ? 1280 : anchoDePagina}${c.reparto === "concentrado" ? "|concentrado" : ""}${c.geo ? `|${c.geo}` : ""}${c.filtrado ? "|filtro" : ""}`;

/** El bloque de un caso, con el contexto del modo. */
function Pieza({ caso, ancho, alto }: { caso: CasoDelArnes; ancho?: number; alto?: number }) {
  const pieza = piezaDelArnes(caso);
  const Componente = componenteDe(pieza.bloque.tipo);
  // El bloque declara el tamaño de su celda, como en una página real.
  const bloque = ancho && alto ? { ...pieza.bloque, posicion: { col: 0, fila: 0, ancho, alto } } : pieza.bloque;
  return <Componente bloque={bloque} carga={{ estado: "listo", resultado: pieza.resultado }} contexto={contextoDelArnes(modo, pieza.contexto)} resaltado={null} />;
}

/** Vecino más alto: un bloque de barras con muchas filas, del alto que fija la fila compartida. */
function Vecino() {
  return <Pieza caso={{ tipo: "barras", categorias: 12, largo: "corto", series: 2 }} ancho={4} alto={ALTO_DEL_VECINO} />;
}

/** Una celda de la matriz dentro de una página real de 12 columnas (lector) o del lienzo (editor). */
function Escena({ caso, tamano }: { caso: CasoDelArnes; tamano: Tamano }) {
  const celda = celdaDe(caso.tipo, tamano);
  const ancho = unaColumna ? 12 : celda.ancho;
  const alto = celda.alto;
  const px = { ancho: anchoEnPx(ancho, anchoDePagina), alto: altoEnPx(alto) };
  const conVecino = tamano === "vecino" && !unaColumna;
  const anchoDeEscena = conVecino ? anchoEnPx(Math.min(12, ancho + 4), anchoDePagina) : px.ancho;
  const posicion = { gridColumn: unaColumna ? "1 / span 1" : `1 / span ${ancho}`, gridRow: `1 / span ${alto}` } as CSSProperties;
  const datos = { "data-arnes-clave": claveDe(caso, tamano), "data-arnes-ancho": Math.round(px.ancho), "data-arnes-alto": px.alto };
  const vecino = { gridColumn: `${ancho + 1} / span ${Math.min(4, 12 - ancho)}`, gridRow: `1 / span ${alto}` } as CSSProperties;
  return (
    <figure className="arnes-escena" style={{ width: anchoDeEscena }}>
      <figcaption>
        {NOMBRE_DE_TAMANO[tamano]}, {ancho} por {alto}
      </figcaption>
      <div className="arnes-recorte" style={{ width: anchoDeEscena, minHeight: px.alto }}>
        <i className="arnes-declarado" style={{ width: px.ancho, height: px.alto }} />
        {modo === "editor" ? (
          <div className="tb-tablero tb-pagina" data-modo="editor" style={{ width: anchoDePagina }}>
            <div className="tablero-lienzo-rejilla">
              <div className="tablero-celda" style={posicion} {...datos}>
                <div className="tablero-celda-contenido">
                  <Pieza caso={caso} ancho={ancho} alto={alto} />
                </div>
              </div>
              {conVecino && ancho < 12 ? (
                <div className="tablero-celda" style={vecino}>
                  <div className="tablero-celda-contenido">
                    <Vecino />
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="tb-pagina" data-columnas={unaColumna ? 1 : 12} data-modo="lector" data-movimiento="reducido" style={{ width: anchoDePagina }}>
            <div className="tb-rejilla" style={{ "--tb-columnas": unaColumna ? 1 : 12 } as CSSProperties}>
              <div className="tb-celda" style={posicion} {...datos}>
                <Pieza caso={caso} ancho={ancho} alto={alto} />
              </div>
              {conVecino && ancho < 12 ? (
                <div className="tb-celda" style={vecino}>
                  <Vecino />
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </figure>
  );
}

/** Un lugar de lámina con el bloque real, agrandado y ajustado como lo hace `Lamina`. */
function EscenaDeLamina({ caso, lugar }: { caso: CasoDelArnes; lugar: (typeof LUGARES_DE_LAMINA)[number] }) {
  return (
    <figure className="arnes-escena" style={{ width: lugar.ancho }}>
      <figcaption>
        {lugar.nombre}, {lugar.ancho} por {lugar.alto} px
      </figcaption>
      <div className="tb-tablero tb-lam arnes-lam" data-estilo="editorial">
        <div className="tb-lam-slot" style={{ width: lugar.ancho, height: lugar.alto }} data-arnes-clave={claveDe(caso, lugar.clave)} data-arnes-ancho={lugar.ancho} data-arnes-alto={lugar.alto}>
          <div className="tb-lam-bloque" data-tipo={piezaDelArnes(caso).bloque.tipo} data-zoom={1.25} style={{ "--lam-zoom": 1.25 } as CSSProperties}>
            <Pieza caso={caso} />
          </div>
        </div>
      </div>
    </figure>
  );
}

/**
 * Una página con filas de bloques de alturas distintas, repartida como la reparte `PaginaRender`: reflujo a las
 * columnas pedidas y filas que cierran (`igualarFilas`). Con `columnas=6`, tres tercios pasan a dos y uno.
 */
const BLOQUES_DE_FILA: readonly { id: string; caso: CasoDelArnes; posicion: Posicion }[] = [
  { id: "f1", caso: { tipo: "barras", categorias: 4, largo: "corto", series: 2 }, posicion: { col: 0, fila: 0, ancho: 4, alto: 6 } },
  { id: "f2", caso: { tipo: "dona", categorias: 2, largo: "corto", series: 2 }, posicion: { col: 4, fila: 0, ancho: 4, alto: 8 } },
  { id: "f3", caso: { tipo: "tabla", categorias: 3, largo: "corto", series: 2 }, posicion: { col: 8, fila: 0, ancho: 4, alto: 5 } },
  { id: "f4", caso: { tipo: "texto", categorias: 2, largo: "corto", series: 2 }, posicion: { col: 0, fila: 8, ancho: 4, alto: 3 } },
  { id: "f5", caso: { tipo: "cifra", categorias: 2, largo: "corto", series: 2 }, posicion: { col: 4, fila: 8, ancho: 4, alto: 4 } },
  { id: "f6", caso: { tipo: "ranking", categorias: 5, largo: "corto", series: 2 }, posicion: { col: 8, fila: 8, ancho: 4, alto: 7 } },
  // Tres tercios iguales: a 6 columnas pasan a dos y uno.
  { id: "f7", caso: { tipo: "barras", categorias: 3, largo: "corto", series: 2 }, posicion: { col: 0, fila: 15, ancho: 4, alto: 6 } },
  { id: "f8", caso: { tipo: "dona", categorias: 2, largo: "corto", series: 2 }, posicion: { col: 4, fila: 15, ancho: 4, alto: 6 } },
  { id: "f9", caso: { tipo: "multiple", categorias: 5, largo: "corto", series: 2 }, posicion: { col: 8, fila: 15, ancho: 4, alto: 6 } },
];

function EscenaDeFila() {
  // `fila=tercios`: solo los tres tercios iguales, como la página del estudio real a 1024 px.
  const bloques = q.get("fila") === "tercios" ? BLOQUES_DE_FILA.filter((b) => ["f7", "f8", "f9"].includes(b.id)).map((b) => ({ ...b, posicion: { ...b.posicion, fila: 0 } })) : BLOQUES_DE_FILA;
  const repartidos = reflujo(bloques, columnasDeFila);
  const puestos = sinIgualar ? repartidos : igualarFilas(repartidos);
  return (
    <section className="arnes-caso">
      <h2>
        Filas de alturas distintas, {columnasDeFila} columnas, {anchoDePagina} px
      </h2>
      <div className="tb-pagina" data-columnas={columnasDeFila} data-modo="lector" data-movimiento="reducido" style={{ width: anchoDePagina }}>
        <div className="tb-rejilla" style={{ "--tb-columnas": columnasDeFila } as CSSProperties} data-arnes-rejilla={`fila|${columnasDeFila}|${anchoDePagina}`}>
          {puestos.map(({ id, caso, posicion: p }) => (
            <div
              key={id}
              className="tb-celda"
              style={{ gridColumn: `${p.col + 1} / span ${p.ancho}`, gridRow: `${p.fila + 1} / span ${p.alto}` }}
              data-arnes-clave={`fila|${id}|${caso.tipo}|${columnasDeFila}|${anchoDePagina}`}
              data-arnes-ancho={Math.round(anchoEnPx(p.ancho * (12 / columnasDeFila), anchoDePagina))}
              data-arnes-alto={altoEnPx(p.alto)}
            >
              <Pieza caso={caso} ancho={p.ancho} alto={p.alto} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Hoja() {
  const raiz = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (modo === "lamina" && raiz.current) ajustarLamina(raiz.current);
    window.__arnes = { medir: () => [...medirHoja(document), ...medirRejillas(document)], listo: true };
    document.documentElement.dataset.arnesListo = "si";
  }, []);
  const tamanos = soloTamanos.length ? soloTamanos : [...TAMANOS];
  if (escenaDeFila) {
    return (
      <div ref={raiz} className="arnes" data-tb-tema={tema} data-modo={modo}>
        <EscenaDeFila />
      </div>
    );
  }
  if (escenaDeCierre) {
    return (
      <div ref={raiz} className="arnes" data-modo={modo}>
        <section className="arnes-caso">
          <h2>ficha_tecnica en la lámina de cierre, {tema}</h2>
          <div className="arnes-escenas">
            {FILAS_DE_CIERRE.map((n) => (
              <EscenaDeCierre key={n} filas={n} clave={`cierre|${n}|${tema}`} estilo={tema === "oscuro" ? "sala" : "editorial"} />
            ))}
          </div>
        </section>
      </div>
    );
  }
  return (
    <div ref={raiz} className="arnes" data-tb-tema={tema} data-modo={modo}>
      {casos().map((caso) => (
        <section key={`${caso.categorias}-${caso.largo}-${caso.series}`} className="arnes-caso">
          <h2>
            {caso.tipo}, {caso.geo ? `contornos de ${caso.geo}` : `${caso.categorias} categorías`}, rótulo {caso.largo}
            {comparaSeries(caso.tipo) ? `, ${caso.series} series` : ""}, {modo}, {tema}
          </h2>
          <div className="arnes-escenas">
            {modo === "lamina"
              ? LUGARES_DE_LAMINA.map((lugar) => <EscenaDeLamina key={lugar.clave} caso={caso} lugar={lugar} />)
              : tamanos.map((t) => <Escena key={t} caso={caso} tamano={t} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

const destino = document.getElementById("arnes");
if (destino) {
  createRoot(destino).render(
    <StrictMode>
      <Hoja />
    </StrictMode>,
  );
}
