/**
 * Tema y colores del tablero en el inspector sin selección (prototipo `16-temas` y
 * `22-v14-maq-despues-inspector-temas`): el modo claro u oscuro, que se aplica en el
 * lienzo, en la Vista previa y en el tablero publicado, y la entrada a Colores por
 * lista con la franja de cada lista.
 */

import { useInRouterContext } from "react-router-dom";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { Palette } from "../../../../vendor/lucide-react";
import { PANEL_PALETAS } from "../../panelesDashboard";
import { editarDocumento } from "../datos/editarDocumento";
import { conModoDeTema, modoDelTema, MODOS_DE_TEMA, type ModoDeTema } from "../lector/publicado/temaDelTablero";
import { coloresDeLista, listasDeLaFuente } from "../modelo/paletas";
import type { FuenteDelTablero, Tablero } from "../modelo/tipos";
import { SeccionDelInspector } from "./inspector/SeccionDelInspector";
import type { CSSProperties } from "react";

const muestra = (token: string): CSSProperties => ({ "--tb-color": `var(${token})` }) as CSSProperties;

/** Entrada a Colores por lista: abre el panel direccionable `?panel=paletas`. */
function BotonColores({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero | null }) {
  const panel = usePanelDireccionable(PANEL_PALETAS);
  const listas = fuente ? listasDeLaFuente(fuente, tablero.escalas).slice(0, 2) : [];
  return (
    <button type="button" className="tablero-temas-colores" onClick={panel.abrir}>
      <Palette size={15} aria-hidden="true" />
      <span>Colores por lista</span>
      <span className="tablero-temas-franjas" aria-hidden="true">
        {listas.map((l) => {
          const c = coloresDeLista(tablero.paletas, l.lista, l.opciones, l.escala);
          return (
            <span key={l.lista} className="tablero-colores-franja">
              {l.opciones.slice(0, 5).map((o) => <i key={o.codigo} style={muestra(c[o.codigo].token)} />)}
            </span>
          );
        })}
      </span>
    </button>
  );
}

export function Temas({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero | null }) {
  // El panel vive en la dirección: fuera de un router (una prueba suelta del inspector) no hay a dónde abrirlo.
  const conDireccion = useInRouterContext();
  const modo = modoDelTema(tablero.tema);
  const poner = (m: ModoDeTema) => editarDocumento((d) => ({ ...d, tema: conModoDeTema(d.tema, m) }));
  return (
    <SeccionDelInspector titulo="Tema" resumen={modo === "oscuro" ? "Oscuro" : "Claro"}>
      <div
        className="tablero-temas"
        role="radiogroup"
        aria-label="Modo del tablero"
        data-qa-geometry-group="tablero/inspector/temas"
        data-qa-geometry-contract="equal"
        onKeyDown={(e) => {
          // Flechas como en cualquier grupo de opciones: pasan al otro modo y lo enfocan.
          if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
          e.preventDefault();
          const otro: ModoDeTema = modo === "claro" ? "oscuro" : "claro";
          poner(otro);
          e.currentTarget.querySelector<HTMLButtonElement>(`[data-modo="${otro}"]`)?.focus();
        }}
      >
        {MODOS_DE_TEMA.map(([clave, nombre]) => (
          <button
            key={clave}
            type="button"
            role="radio"
            aria-checked={modo === clave}
            tabIndex={modo === clave ? 0 : -1}
            data-modo={clave}
            className={`tablero-tema${modo === clave ? " is-activo" : ""}`}
            onClick={() => poner(clave)}
          >
            <span className="tablero-tema-muestra" data-tb-tema={clave} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="tablero-tema-nombre">{nombre}</span>
          </button>
        ))}
      </div>
      {conDireccion ? <BotonColores tablero={tablero} fuente={fuente} /> : null}
    </SeccionDelInspector>
  );
}
