/**
 * Arnés de las escenas de los recorridos (solo desarrollo): dibuja cada escena del recorrido sintético
 * (`escenasDelArnes.ts`) con el escenario real (`escenas/Escenario`), quieto y sin backend, para revisar en
 * pantalla las once composiciones, las clases, la capa de presentación, "comparar por" y los estados sin datos.
 *
 * Se abre con `vite` en `/src/features/dashboard/tablero/arnes/escenas.html`. Dirección: `?estilo=sala` (o
 * cualquier otro estilo), `?paleta=vino` (una paleta del recorrido), `?forma=revista` (la forma de portada, separador y cierre), `?ancho=640` (ancho de cada escena, por defecto 960) y `?escena=comparar` para una sola.
 * `window.__arnes.medir()` devuelve la medición de cada escena con bloques (`medirEscenas.ts`).
 */

import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "../../../../app/tokens.css";
import "../../../../app/tokens-datos.css";
import "../../../../app/movimiento.css";
import "../../../../app/tipografia.css";
import "../bloques/bloques.css";
import "../bloques/animacion/animacion.css";
import "../lector/publicado/tema.css";
import "../vista/laminas.css";
import "./arnes.css";
import "./arnesEscenas.css";
import { Escenario } from "../escenas/Escenario";
import { ESTILOS_RECORRIDO, FORMAS_RECORRIDO, PALETAS_RECORRIDO, type EstiloRecorrido, type FormaRecorrido, type PaletaRecorrido } from "../modelo/tipos";
import { ESCENAS_DEL_ARNES, fuenteDelArnes } from "./escenasDelArnes";
import { medirEscenas, type MedidaDeEscena } from "./medirEscenas";

declare global {
  interface Window {
    __arnesEscenas?: { medir: () => MedidaDeEscena[]; listo: boolean };
  }
}

const q = new URLSearchParams(window.location.search);
const estilo: EstiloRecorrido = (ESTILOS_RECORRIDO as readonly string[]).includes(q.get("estilo") ?? "") ? (q.get("estilo") as EstiloRecorrido) : "editorial";
const ancho = Math.max(320, Number(q.get("ancho")) || 960);
const sola = q.get("escena");
const paleta = (PALETAS_RECORRIDO as readonly string[]).includes(q.get("paleta") ?? "") ? (q.get("paleta") as PaletaRecorrido) : undefined;
const forma = (FORMAS_RECORRIDO as readonly string[]).includes(q.get("forma") ?? "") ? (q.get("forma") as FormaRecorrido) : undefined;
const fuente = fuenteDelArnes(estilo, paleta, forma);
const escenas = ESCENAS_DEL_ARNES;

function ArnesDeEscenas() {
  useEffect(() => {
    // Las escenas se ajustan a sus cajas tras pintar; la medición se ofrece después.
    const t = window.setTimeout(() => {
      window.__arnesEscenas = { medir: () => medirEscenas(document), listo: true };
    }, 400);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <main className="arnes arnes-esc">
      {escenas.map((e, i) =>
        sola && sola !== e.id ? null : (
          <figure key={e.id} className="arnes-esc-caso" style={{ width: ancho }}>
            <figcaption>
              {String(i + 1).padStart(2, "0")} {e.clase ?? e.composicion ?? ""}: {e.id}
            </figcaption>
            <Escenario fuente={fuente} escenas={escenas} indice={i} movimientoReducido quieto />
          </figure>
        ),
      )}
    </main>
  );
}

const raiz = document.getElementById("arnes");
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <ArnesDeEscenas />
    </StrictMode>,
  );
}
