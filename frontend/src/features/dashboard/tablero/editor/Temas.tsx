/**
 * Tema y colores del tablero en el inspector sin selección (prototipo `16-temas` y
 * `22-v14-maq-despues-inspector-temas`): el modo claro u oscuro, que se aplica en el
 * lienzo, en la Vista previa y en el tablero publicado, y la entrada a Colores por
 * lista con la franja de cada lista.
 *
 * Los dos controles hablan como el resto del panel: el modo es un segmentado y la
 * entrada a los colores, una fila que abre su diálogo, como las de los filtros.
 */

import { useInRouterContext } from "react-router-dom";
import { PulsoField } from "../../../../components/PulsoField";
import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { ChevronRight, Palette } from "../../../../vendor/lucide-react";
import { PANEL_PALETAS } from "../../panelesDashboard";
import { editarDocumento } from "../datos/editarDocumento";
import { conModoDeTema, modoDelTema, MODOS_DE_TEMA, type ModoDeTema } from "../lector/publicado/temaDelTablero";
import { coloresDeLista, listasDeLaFuente } from "../modelo/paletas";
import type { FuenteDelTablero, Tablero } from "../modelo/tipos";
import { Segmentado } from "./controles/Segmentado";
import { SeccionDelInspector } from "./inspector/SeccionDelInspector";
import type { CSSProperties } from "react";
import { useCapasVigentes } from "../estado/baseVigente";

const muestra = (token: string): CSSProperties => ({ "--tb-color": `var(${token})` }) as CSSProperties;

/** Entrada a Colores por lista: abre el panel direccionable `?panel=paletas`. */
function FilaDeColores({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero | null }) {
  const capas = useCapasVigentes(tablero);
  const panel = usePanelDireccionable(PANEL_PALETAS);
  const listas = fuente ? listasDeLaFuente(fuente, capas.escalas) : [];
  const primera = listas[0];
  const colores = primera ? coloresDeLista(capas.paletas, primera.lista, primera.opciones, primera.escala) : null;
  return (
    <TarjetaAccionable as="div" variante="fila" className="tablero-insp-enlace">
      <Palette size={14} aria-hidden="true" />
      <AccionPrincipal className="tablero-accion tablero-insp-enlace-nombre" onClick={panel.abrir}>
        Colores por lista
      </AccionPrincipal>
      {primera && colores ? (
        <span className="tablero-colores-franja" aria-hidden="true">
          {primera.opciones.slice(0, 5).map((o) => <i key={o.codigo} style={muestra(colores[o.codigo].token)} />)}
        </span>
      ) : null}
      <ChevronRight className="tablero-insp-enlace-flecha" size={14} aria-hidden="true" />
    </TarjetaAccionable>
  );
}

export function Temas({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero | null }) {
  // El panel vive en la dirección: fuera de un router (una prueba suelta del inspector) no hay a dónde abrirlo.
  const conDireccion = useInRouterContext();
  const modo = modoDelTema(tablero.tema);
  const poner = (m: ModoDeTema) => editarDocumento((d) => ({ ...d, tema: conModoDeTema(d.tema, m) }));
  return (
    <SeccionDelInspector icono={Palette} titulo="Apariencia" resumen={modo === "oscuro" ? "Tema oscuro" : "Tema claro"}>
      <PulsoField label="Tema" group>
        <Segmentado valor={modo} opciones={MODOS_DE_TEMA} alCambiar={poner} etiqueta="Tema del tablero" />
      </PulsoField>
      {conDireccion ? <FilaDeColores tablero={tablero} fuente={fuente} /> : null}
    </SeccionDelInspector>
  );
}
