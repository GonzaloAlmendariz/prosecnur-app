/**
 * Arnés del barrido de bloques (solo desarrollo): un tipo de bloque o una forma comparada (`formasDelBarrido.tsx`), con
 * un contenido de la matriz (`datosDelBarrido.ts`), en cada tamaño pedido y en uno de sus tres lugares: la rejilla de
 * la página (columnas por filas), una celda de medida fija en píxeles o el lugar de una escena, con su escala ajustada
 * como en Presentar (`ajustarEscena`). Con las hojas reales y sin backend.
 *
 * Se abre con `vite` en `/src/features/dashboard/tablero/arnes/barrido.html`. Dirección: `?forma=dona` (o
 * `cmp_puntos`…), `?contenido=bajo` (`medio`, `alto`, `largo`, `especial`), `?tema=oscuro`, `?reparto=tabla` y uno de:
 * `?rejilla=12x6,6x6&pagina=1340`, `?px=900x460,640x460` o `?escena=foco,entera,uno,dos,tres`.
 * Para medir los límites de un tipo: `?cantidad=9` (categorías), `?series=4` y `?crudo=1` (sin la puerta de capacidad).
 * `?modo=editor` dibuja la rejilla y la celda fija como las ve quien arma.
 * `window.__barrido.medir()` devuelve la medición de cada celda (`medir.ts`).
 */

import { StrictMode, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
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
import "../escenas/escenario.css";
import "../escenas/foco.css";
import "./arnes.css";
import { esReparto, type Reparto } from "../bloques/comparado/reparto/reparto";
import { ajustarEscena } from "../escenas/EscenaDibujada";
import { ZONA } from "../escenas/reparto";
import type { ModoDeVista } from "../modelo/contratoVista";
import { CLAVES_DE_CONTENIDO, CONTENIDOS, type ClaveDeContenido } from "./datosDelBarrido";
import { dibujoDe, esComparada, FORMAS_DEL_BARRIDO, tipoDeBloque, type FormaDelBarrido } from "./formasDelBarrido";
import { altoEnPx, anchoEnPx } from "./matriz";
import { medirHoja, type MedidaDeCelda } from "./medir";

declare global {
  interface Window {
    __barrido?: { medir: () => MedidaDeCelda[]; listo: boolean };
  }
}

/** Lugares de una escena (1280 por 720), con la escala mayor de su composición (`escenas/reparto.ts`). */
export const LUGARES_DE_ESCENA = {
  foco: { nombre: "Foco", w: 1136, h: 464, zoom: 2.02 },
  entera: { nombre: "Lámina entera", w: 1120, h: 460, zoom: 2.02 },
  uno: { nombre: "Un gráfico", w: 909, h: 436, zoom: 2.02 },
  dos: { nombre: "Dos lado a lado", w: 548, h: 436, zoom: 1.73 },
  tres: { nombre: "Tres en fila", w: 361, h: 436, zoom: 1.44 },
} as const;
type LugarDeEscena = keyof typeof LUGARES_DE_ESCENA;
const ZOOM_MINIMO = 1.08;

const q = new URLSearchParams(window.location.search);
const forma = (FORMAS_DEL_BARRIDO as readonly string[]).includes(q.get("forma") ?? "") ? (q.get("forma") as FormaDelBarrido) : "barras";
const contenido = CONTENIDOS[(CLAVES_DE_CONTENIDO as readonly string[]).includes(q.get("contenido") ?? "") ? (q.get("contenido") as ClaveDeContenido) : "medio"];
const tema = q.get("tema") === "oscuro" ? "oscuro" : "claro";
const pagina = Math.max(480, Number(q.get("pagina")) || 1340);
const reparto: Reparto | null = esReparto(q.get("reparto")) ? (q.get("reparto") as Reparto) : null;
const pares = (clave: string) => (q.get(clave) ?? "").split(",").map((t) => t.split("x").map(Number)).filter((p): p is [number, number] => p.length === 2 && p.every((n) => n > 0));
const rejilla = pares("rejilla");
const px = pares("px");
const escena = (q.get("escena") ?? "").split(",").filter((l): l is LugarDeEscena => l in LUGARES_DE_ESCENA);
const cantidad = Math.max(0, Math.round(Number(q.get("cantidad")) || 0)) || null;
const series = Math.max(0, Math.round(Number(q.get("series")) || 0)) || null;
const crudo = q.get("crudo") === "1";
/** `?variante=columnas`: la variante del tipo (`modelo/varianteDeBloque.ts`); una que no es del tipo se ignora. */
const variante = q.get("variante");
/** `?modo=editor`: el bloque como lo ve quien arma (la frase de por qué se muestra en su alternativa). */
const modo: ModoDeVista = q.get("modo") === "editor" ? "editor" : "lector";
const medida = { cantidad, series, crudo, variante };
/** El contenido en la clave: con cantidades propias, las lleva escritas ("medio:n9s4"). */
const contenidoEnClave = `${contenido.clave}${cantidad || series ? `:n${cantidad ?? ""}s${series ?? ""}` : ""}${crudo ? ":crudo" : ""}${variante ? `:${variante}` : ""}`;

const claveDe = (lugar: string, tamano: string) => [forma, contenidoEnClave, lugar, tamano, tema, pagina, reparto ?? ""].join("|");

function Figura({ titulo, ancho, children }: { titulo: string; ancho: number; children: ReactNode }) {
  return (
    <figure className="arnes-escena" style={{ width: ancho }}>
      <figcaption>{titulo}</figcaption>
      {children}
    </figure>
  );
}

/** Una celda de la rejilla real de la página: `cols` columnas por `filas` filas. */
function EnRejilla({ cols, filas }: { cols: number; filas: number }) {
  const w = Math.round(anchoEnPx(cols, pagina));
  const h = altoEnPx(filas);
  const d = dibujoDe({ forma, contenido, modo, ancho: w, alto: h, reparto, celda: { ancho: cols, alto: filas }, ...medida });
  return (
    <Figura titulo={`${cols} por ${filas} (${w} por ${h} px)${d.regla === "no" ? `. Fuera de la regla: ${d.motivo ?? ""}` : ""}`} ancho={w}>
      <div className="arnes-recorte" style={{ width: w, minHeight: h }}>
        <i className="arnes-declarado" style={{ width: w, height: h }} />
        <div className="tb-pagina" data-columnas={12} data-modo="lector" data-movimiento="reducido" style={{ width: pagina }}>
          <div className="tb-rejilla" style={{ "--tb-columnas": 12 } as CSSProperties}>
            <div className="tb-celda" style={{ gridColumn: `1 / span ${cols}`, gridRow: `1 / span ${filas}` }} data-arnes-clave={claveDe("rejilla", `${cols}x${filas}`)} data-arnes-regla={d.regla ?? undefined} data-arnes-ancho={w} data-arnes-alto={h}>
              {d.nodo}
            </div>
          </div>
        </div>
      </div>
    </Figura>
  );
}

/** Una celda de medida fija, en píxeles. */
function EnPx({ w, h }: { w: number; h: number }) {
  return (
    <Figura titulo={`${w} por ${h} px`} ancho={w}>
      <div className="tb-pagina" data-modo="lector" data-movimiento="reducido" style={{ width: w }}>
        <div className="tb-celda" style={{ width: w, height: h, "--tb-alto-px": `${h}px`, "--tb-alto-min": `${h}px`, display: "flex" } as CSSProperties} data-arnes-clave={claveDe("px", `${w}x${h}`)} data-arnes-ancho={w} data-arnes-alto={h}>
          {dibujoDe({ forma, contenido, modo, ancho: w, alto: h, reparto, ...medida }).nodo}
        </div>
      </div>
    </Figura>
  );
}

/** El lugar de una escena, con el esqueleto que dibuja `EscenaDibujada` y `BloqueDeEscena`. */
function EnEscena({ lugar }: { lugar: LugarDeEscena }) {
  const l = LUGARES_DE_ESCENA[lugar];
  const d = dibujoDe({ forma, contenido, modo: "lamina", ancho: l.w, alto: l.h, reparto, ...medida });
  return (
    <Figura titulo={`${l.nombre}, ${l.w} por ${l.h}${d.regla === "no" ? `. Fuera de la regla: ${d.motivo ?? ""}` : ""}`} ancho={1280}>
      {/* `--k` es la escala del marco (`useEscala`): aquí la escena va a su tamaño, 1280 por 720. */}
      <div className="tb-esc-marco" data-movimiento="reducido" style={{ width: 1280, "--k": 1 } as CSSProperties}>
        <div className="tb-esc-capa">
          <div className="tb-tablero tb-lam tb-esc" data-estilo={tema === "oscuro" ? "sala" : "editorial"} data-margen="normal" data-tb-tema={tema === "oscuro" ? "oscuro" : undefined} data-composicion="uno-ancho" style={{ "--lam-ancho": "1280px", "--lam-alto": "720px" } as CSSProperties}>
            <div className="tb-esc-bloques">
              <div
                className="tb-esc-bloque tb-lam-slot is-grafico"
                style={{ left: ZONA.x + (ZONA.w - l.w) / 2, top: ZONA.y - (l.h - ZONA.h) / 2, width: l.w, height: l.h }}
                data-alto={l.h}
                data-zoom-max={l.zoom}
                data-zoom-min={ZOOM_MINIMO}
                data-forma-comparada={esComparada(forma) ? forma.slice(4) : undefined}
                data-arnes-clave={claveDe("escena", lugar)}
                data-arnes-regla={d.regla ?? undefined}
                data-arnes-ancho={l.w}
                data-arnes-alto={l.h}
              >
                <div className="tb-lam-bloque" data-tipo={tipoDeBloque(forma)} style={{ "--lam-zoom": l.zoom } as CSSProperties}>
                  {d.nodo}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Figura>
  );
}

function Hoja() {
  const raiz = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let vivo = true;
    const listo = () => {
      if (!vivo) return;
      raiz.current?.querySelectorAll<HTMLElement>(".tb-esc").forEach((e) => ajustarEscena(e));
      window.__barrido = { medir: () => medirHoja(document), listo: true };
      document.documentElement.dataset.arnesListo = "si";
    };
    // Las medidas dependen de la letra: se espera a las fuentes y a dos pinturas (los bloques miden tras dibujar).
    void document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(() => window.setTimeout(listo, 120))));
    return () => {
      vivo = false;
    };
  }, []);
  return (
    <div ref={raiz} className="arnes" data-tb-tema={tema} data-modo="lector">
      <section className="arnes-caso">
        <h2>
          {forma}, contenido {contenidoEnClave}, {tema}
          {reparto ? `, reparto ${reparto}` : ""}
        </h2>
        <div className="arnes-escenas">
          {rejilla.map(([c, f]) => (
            <EnRejilla key={`r${c}x${f}`} cols={c} filas={f} />
          ))}
          {px.map(([w, h]) => (
            <EnPx key={`p${w}x${h}`} w={w} h={h} />
          ))}
          {escena.map((l) => (
            <EnEscena key={l} lugar={l} />
          ))}
        </div>
      </section>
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
