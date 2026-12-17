/**
 * Tema y colores del tablero en el inspector sin selección (prototipo `16-temas` y
 * `22-v14-maq-despues-inspector-temas`): el modo claro u oscuro, que se aplica en el
 * lienzo, en la Vista previa y en el tablero publicado; la animación con que un gráfico
 * pasa a sus grupos al comparar (`tema.animacion_comparar`, contrato E3, 22.2; la app y el
 * tablero publicado animan igual), con una línea que dice qué hace la elegida, y la entrada a
 * Colores por lista con la franja de cada lista.
 *
 * Los dos controles hablan como el resto del panel: el modo es un segmentado y la
 * entrada a los colores, una fila que abre su diálogo, como las de los filtros.
 */

import { useEffect, useMemo, useRef } from "react";
import { useInRouterContext } from "react-router-dom";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../../components/PulsoField";
import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { ChevronRight, Palette } from "../../../../vendor/lucide-react";
import { PANEL_APARIENCIA, PANEL_PALETAS } from "../../panelesDashboard";
import { editarDocumento } from "../datos/editarDocumento";
import { modoDelTema } from "../lector/publicado/temaDelTablero";
import { animacionAlComparar } from "../modelo/normalizar";
import { coloresDeLista, listasDeLaFuente } from "../modelo/paletas";
import { ANIMACION_COMPARAR_DE_PARTIDA, type AnimacionComparar, type FuenteDelTablero, type Tablero } from "../modelo/tipos";
import { Segmentado } from "./controles/Segmentado";
import { SeccionDelInspector } from "./inspector/SeccionDelInspector";
import type { CSSProperties } from "react";
import { useCapasVigentes } from "../estado/baseVigente";
import { formatosDisponibles, idDeLaPaletaVigente, idDelFormatoVigente, paletasDisponibles } from "./apariencia/catalogo";
import { CATALOGO_DE_FORMATOS, CATALOGO_DE_PALETAS } from "./apariencia/fuentes";
import { DemoDeAnimacion } from "./apariencia/DemoDeAnimacion";
import { MiniaturaDeFormato } from "./apariencia/MiniaturaDeFormato";
import { usePreviaDeApariencia } from "./apariencia/usePreviaDeApariencia";
import "./apariencia/apariencia.css";
import { escalasDeAnalitica } from "../modelo/operaciones";

const muestra = (token: string): CSSProperties => ({ "--tb-color": `var(${token})` }) as CSSProperties;

/** Las tres animaciones al comparar, con su rótulo. El valor guardado no lleva tilde. */
export const ANIMACIONES_AL_COMPARAR: readonly (readonly [AnimacionComparar, string])[] = [
  ["vuelo", "Vuelo"],
  ["division", "División"],
  ["fundido", "Fundido"],
];

/**
 * Qué hace cada animación, bajo el selector: el movimiento no se ve desde el inspector (`escenas/partir.ts`). Con
 * movimiento reducido del sistema o con muchas marcas, cualquiera se funde.
 */
export const DESCRIPCION_DE_ANIMACION: Readonly<Record<AnimacionComparar, string>> = {
  vuelo: "El total se parte en piezas y cada una vuela a su grupo.",
  division: "El total se corta en su sitio y cada parte va al largo de su grupo.",
  fundido: "El gráfico sin comparar se apaga y aparece el comparado.",
};

/** `tema` con otra animación al comparar. La de partida no se escribe: ausente vale "vuelo" (contrato E3, 22.2). */
export function conAnimacionAlComparar(tema: Tablero["tema"], a: AnimacionComparar): Tablero["tema"] {
  const { animacion_comparar: _anterior, ...resto } = tema;
  return a === ANIMACION_COMPARAR_DE_PARTIDA ? resto : { ...resto, animacion_comparar: a };
}

/** Entrada a Colores por lista: abre el panel direccionable `?panel=paletas`. */
function FilaDeColores({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero | null }) {
  const capas = useCapasVigentes(tablero);
  const panel = usePanelDireccionable(PANEL_PALETAS);
  const listas = fuente ? listasDeLaFuente(fuente, escalasDeAnalitica(fuente)) : [];
  const primera = listas[0];
  const colores = primera ? coloresDeLista(capas.paletas, primera.lista, primera.opciones, primera.escala, primera.ordinal) : null;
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

/**
 * El formato vigente en pequeño, con su nombre, el modo y la paleta, y la entrada a la galería (`?panel=apariencia`),
 * donde se elige con la página a la vista. Al volver de la galería el foco regresa a este botón.
 */
function FormatoVigente({ tablero }: { tablero: Tablero }) {
  const panel = usePanelDireccionable(PANEL_APARIENCIA);
  const boton = useRef<HTMLButtonElement | null>(null);
  const formatos = useMemo(() => formatosDisponibles(CATALOGO_DE_FORMATOS), []);
  const paletas = useMemo(() => paletasDisponibles(CATALOGO_DE_PALETAS), []);
  const formato = formatos.find((f) => f.id === idDelFormatoVigente(tablero.tema, formatos)) ?? formatos[0];
  const paleta = paletas.find((p) => p.id === idDeLaPaletaVigente(tablero.tema, paletas)) ?? paletas[0];
  const modo = modoDelTema(tablero.tema) === "oscuro" ? "Oscuro" : "Claro";
  useEffect(() => {
    if (!usePreviaDeApariencia.getState().volverAlFoco) return;
    usePreviaDeApariencia.getState().marcarRegreso(false);
    boton.current?.focus({ preventScroll: false });
  }, []);
  return (
    <div className="tablero-apa-actual">
      <div className="tablero-apa-actual-fila">
        <MiniaturaDeFormato tema={tablero.tema} titulo={tablero.identidad.titulo || "Tablero sin título"} />
        <span className="tablero-apa-actual-textos">
          <span className="tablero-apa-actual-nombre">{formato.nombre}</span>
          <span className="tablero-apa-actual-detalle">{`${modo}, paleta ${paleta.nombre}`}</span>
        </span>
      </div>
      <PulsoButton ref={boton} variant="secondary" size="accion" onClick={panel.abrir}>
        <Palette size={14} aria-hidden="true" />
        Cambiar formato
      </PulsoButton>
    </div>
  );
}

export function Temas({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero | null }) {
  // Los paneles viven en la dirección: fuera de un router (una prueba suelta del inspector) no hay a dónde abrirlos.
  const conDireccion = useInRouterContext();
  const modo = modoDelTema(tablero.tema);
  const animacion = animacionAlComparar(tablero.tema);
  const ponerAnimacion = (a: AnimacionComparar) => editarDocumento((d) => ({ ...d, tema: conAnimacionAlComparar(d.tema, a) }));
  return (
    <SeccionDelInspector icono={Palette} titulo="Apariencia" resumen={modo === "oscuro" ? "Tema oscuro" : "Tema claro"}>
      {conDireccion ? <FormatoVigente tablero={tablero} /> : null}
      <PulsoFieldRow geometryGroup="dashboard/tablero/editor/apariencia" ariaLabel="Apariencia del tablero" role="group">
        <PulsoField label="Animación al comparar" hint={DESCRIPCION_DE_ANIMACION[animacion]} group>
          <Segmentado valor={animacion} opciones={ANIMACIONES_AL_COMPARAR} alCambiar={ponerAnimacion} etiqueta="Animación al comparar" />
          <DemoDeAnimacion animacion={animacion} />
        </PulsoField>
      </PulsoFieldRow>
      {conDireccion ? <FilaDeColores tablero={tablero} fuente={fuente} /> : null}
    </SeccionDelInspector>
  );
}
