/**
 * Arnés de las formas de los recorridos (solo desarrollo): la portada, un separador y el cierre de cada forma
 * (`modelo/formasDeRecorrido.ts`), en fila, con el escenario real y sin backend. El recorrido tiene cuatro secciones
 * para que el índice y el avance se vean llenos; el separador dibujado es el segundo.
 *
 * Se abre con `vite` en `/src/features/dashboard/tablero/arnes/formas.html`. Dirección: `?estilo=informe`,
 * `?paleta=vino`, `?ancho=420` (ancho de cada lámina) y `?forma=revista` para una sola.
 */

import { StrictMode } from "react";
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
import { NOMBRES_DE_FORMA } from "../modelo/formasDeRecorrido";
import { ESTILOS_RECORRIDO, FORMAS_RECORRIDO, PALETAS_RECORRIDO, type EstiloRecorrido, type Escena, type FormaRecorrido, type PaletaRecorrido, type Paso } from "../modelo/tipos";
import { ESCENAS_DEL_ARNES, fuenteDelArnes } from "./escenasDelArnes";

const q = new URLSearchParams(window.location.search);
const de = <T extends string>(lista: readonly T[], v: string | null): T | undefined => (lista as readonly string[]).includes(v ?? "") ? (v as T) : undefined;
const estilo: EstiloRecorrido = de(ESTILOS_RECORRIDO, q.get("estilo")) ?? "editorial";
const paleta: PaletaRecorrido | undefined = de(PALETAS_RECORRIDO, q.get("paleta"));
const sola = de(FORMAS_RECORRIDO, q.get("forma"));
const ancho = Math.max(240, Number(q.get("ancho")) || 420);

const delArnes = (id: string): Escena => ESCENAS_DEL_ARNES.find((e) => e.id === id) as Escena;
const portada = delArnes("clase_portada");
const separador = delArnes("clase_separador");
const cierre = delArnes("clase_cierre");
const contenido = ESCENAS_DEL_ARNES.filter((e) => !e.clase).slice(0, 6);
const sep = (id: string, titular: string): Escena => ({ ...separador, id, titular });
/** El recorrido: portada, cuatro secciones con láminas entre ellas y cierre. */
const ESCENAS: readonly Escena[] = [
  portada,
  sep("sep_1", "Perfil de quienes respondieron"),
  contenido[0],
  contenido[1],
  separador,
  contenido[2],
  contenido[3],
  sep("sep_3", "Calidad de la atención"),
  contenido[4],
  sep("sep_4", "Propuestas de mejora"),
  contenido[5],
  cierre,
];
const MOSTRADAS = [0, 4, ESCENAS.length - 1];

/** Un segundo logo sintético, el del cliente: la portada institucional pone uno a cada lado. */
const LOGO_CLIENTE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40" viewBox="0 0 120 40"><circle cx="20" cy="20" r="14" fill="none" stroke="dimgray" stroke-width="4"/><rect x="42" y="12" width="70" height="7" rx="3" fill="dimgray"/><rect x="42" y="23" width="48" height="6" rx="3" fill="darkgray"/></svg>',
  );

function fuenteDe(forma: FormaRecorrido) {
  const f = fuenteDelArnes(estilo, paleta, forma);
  const pasos = ESCENAS.map((e) => f.recorrido.pasos.find((p) => p.id === e.id) ?? ({ ...f.recorrido.pasos.find((p) => p.id === "clase_separador"), id: e.id, titular: e.titular } as Paso));
  const identidad = { ...f.tablero.identidad, logos: [...f.tablero.identidad.logos, { id: "logo_cliente", alt: "Logo del cliente" }] };
  return { ...f, tablero: { ...f.tablero, identidad }, imagenes: { ...f.imagenes, logo_cliente: LOGO_CLIENTE }, recorrido: { ...f.recorrido, pasos } };
}

function ArnesDeFormas() {
  return (
    <main className="arnes arnes-esc">
      {FORMAS_RECORRIDO.filter((f) => !sola || f === sola).map((forma) => {
        const fuente = fuenteDe(forma);
        return (
          <section key={forma} data-forma-arnes={forma}>
            <h2 className="arnes-esc-caso">{NOMBRES_DE_FORMA[forma]}</h2>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
              {MOSTRADAS.map((i) => (
                <figure key={i} className="arnes-esc-caso" style={{ width: ancho }}>
                  <Escenario fuente={fuente} escenas={ESCENAS} indice={i} movimientoReducido quieto />
                </figure>
              ))}
            </div>
          </section>
        );
      })}
    </main>
  );
}

const raiz = document.getElementById("arnes");
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <ArnesDeFormas />
    </StrictMode>,
  );
}
