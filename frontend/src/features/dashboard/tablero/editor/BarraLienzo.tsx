/**
 * Barra del lienzo, fuera del área de bloques (prototipo, `pintarBarra`): a la
 * izquierda la página o lo seleccionado, con sus acciones a la vista; a la derecha,
 * lo que el lienzo le pase en `extremo` (el zoom). Nunca tapa el contenido de un bloque.
 *
 * - Sin selección: el nombre de la página y cuántos bloques tiene.
 * - Un bloque: el ícono de su tipo, su título y su tamaño en celdas ("5 × 10"); tipo de
 *   gráfico, editar título y formato; duplicar, borrar y más opciones.
 * - Varios: cuántos, alinear, igualar, repartir, duplicar y borrar.
 *
 * A poca altura (`ALTURA_BAJA`) la barra se funde con la fila de pestañas de página:
 * `EditorDiseno` le da una ranura en esa fila (`RanuraDeLaBarra`) y la barra se dibuja
 * allí. Sin selección no repite la página, que ya nombra la pestaña activa. Bajo 1280 px
 * de ancho no se funde: la columna del lienzo no tiene sitio para las pestañas y la
 * barra de un bloque elegido juntas, y la barra se pintaba sobre el inspector.
 */

import { createContext, useContext, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { nombreDeAtajo } from "../../../../lib/teclado";
import {
  BarChartHorizontal,
  ChartColumnStacked,
  CircleDot,
  ClipboardList,
  Columns3,
  Copy,
  FileText,
  Filter,
  GitCompare,
  GitMerge,
  Globe2,
  Grid3x3,
  ChartColumn,
  Hash,
  Image,
  Layers,
  LayoutGrid,
  Lightbulb,
  ListChecks,
  ListOrdered,
  MapPin,
  MoreHorizontal,
  Pencil,
  Radar,
  ScatterChart,
  SlidersHorizontal,
  Table,
  Trash2,
  TrendingUp,
  Type,
  type LucideIcon,
} from "../../../../vendor/lucide-react";
import { CATALOGO } from "../modelo/catalogo";
import { ALINEACIONES, type Alineacion } from "../modelo/operaciones";
import type { Bloque, Pagina, TipoBloque } from "../modelo/tipos";
import { abrirGaleriaDeTipos, ATAJO_DE_TIPOS } from "./galeria/panelDeTipos";
import { ICONO_ALINEACION, ROTULO_ALINEACION, tieneGaleriaDeTipos } from "./MenuBloque";

/**
 * Ventana en que la barra del lienzo se funde con la fila de pestañas (E19): baja, y con ancho para las dos. La hoja
 * sigue a `data-barra`, que sale de esta consulta.
 */
export const ALTURA_BAJA = "(max-height: 720px) and (min-width: 1280px)";

/** La ranura de la fila de pestañas donde se dibuja la barra a poca altura. `null`: la barra va en el lienzo. */
export const RanuraDeLaBarra = createContext<HTMLElement | null>(null);

/** El ícono de cada tipo de bloque, como en la barra del prototipo. */
export const ICONO_DE_TIPO: Record<TipoBloque, LucideIcon> = {
  cifra: Hash,
  fila_cifras: Columns3,
  barras: BarChartHorizontal,
  multiple: ListChecks,
  escala: ChartColumnStacked,
  ranking: ListOrdered,
  cruce: GitMerge,
  mapa_calor: Grid3x3,
  radar: Radar,
  texto: Type,
  hallazgo: Lightbulb,
  imagen: Image,
  tabla: Table,
  ficha_tecnica: ClipboardList,
  corte: Filter,
  comparar: GitCompare,
  dona: CircleDot,
  lineas: TrendingUp,
  dispersion: ScatterChart,
  mapa_cobertura: MapPin,
  mapa_resultado: Globe2,
  areas: ListOrdered,
  histograma: ChartColumn,
};

export type BarraLienzoProps = {
  pagina: Pagina;
  /** Los bloques seleccionados de esta página. */
  seleccion: readonly Bloque[];
  titulo: (b: Bloque) => string;
  alEditarTitulo: (id: string) => void;
  alFormato: () => void;
  alDuplicar: () => void;
  alBorrar: () => void;
  alAlinear: (a: Alineacion) => void;
  alMenu: (lugar: DOMRect) => void;
  /** Lo que va al extremo derecho de la barra (el zoom del lienzo). */
  extremo?: ReactNode;
};

const ICONO = 14;

export function BarraLienzo({ pagina, seleccion, titulo, alEditarTitulo, alFormato, alDuplicar, alBorrar, alAlinear, alMenu, extremo }: BarraLienzoProps) {
  const mas = useRef<HTMLButtonElement | null>(null);
  const ranura = useContext(RanuraDeLaBarra);
  const solo = seleccion.length === 1 ? seleccion[0] : null;
  const acciones = (
    <>
      <span className="tablero-barra-lienzo-sep" aria-hidden="true" />
      <PulsoButton variant="icon" size="sm" aria-label="Duplicar" ayuda="Duplicar" atajo={nombreDeAtajo("D")} onClick={alDuplicar}>
        <Copy size={ICONO} aria-hidden="true" />
      </PulsoButton>
      <PulsoButton variant="icon" size="sm" className="is-peligro" aria-label="Borrar" ayuda="Borrar" atajo="Supr" onClick={alBorrar}>
        <Trash2 size={ICONO} aria-hidden="true" />
      </PulsoButton>
    </>
  );

  let contenido: ReactNode = null;
  if (solo) {
    const tipo = CATALOGO[solo.tipo];
    const Icono = ICONO_DE_TIPO[solo.tipo];
    contenido = (
      <>
        <span className="tablero-barra-lienzo-sel">
          <span className="tablero-barra-lienzo-tipo" role="img" aria-label={tipo.nombre} title={tipo.nombre}>
            <Icono size={ICONO} aria-hidden="true" />
          </span>
          <strong>{titulo(solo)}</strong>
          <small>{`${solo.posicion.ancho} × ${solo.posicion.alto}`}</small>
        </span>
        <span className="tablero-barra-lienzo-sep" aria-hidden="true" />
        {tieneGaleriaDeTipos(solo) ? (
          <PulsoButton
            variant="icon"
            size="sm"
            aria-label="Tipo de gráfico"
            aria-haspopup="dialog"
            ayuda="Tipo de gráfico"
            atajo={ATAJO_DE_TIPOS}
            onClick={abrirGaleriaDeTipos}
          >
            <LayoutGrid size={ICONO} aria-hidden="true" />
          </PulsoButton>
        ) : null}
        <PulsoButton variant="icon" size="sm" aria-label="Editar título" ayuda="Editar título" atajo="Enter" onClick={() => alEditarTitulo(solo.id)}>
          <Pencil size={ICONO} aria-hidden="true" />
        </PulsoButton>
        <PulsoButton variant="icon" size="sm" aria-label="Formato" ayuda="Formato" onClick={alFormato}>
          <SlidersHorizontal size={ICONO} aria-hidden="true" />
        </PulsoButton>
        {acciones}
        <PulsoButton
          ref={mas}
          variant="icon"
          size="sm"
          aria-label="Más opciones"
          aria-haspopup="menu"
          ayuda="Más opciones"
          onClick={() => mas.current && alMenu(mas.current.getBoundingClientRect())}
        >
          <MoreHorizontal size={ICONO} aria-hidden="true" />
        </PulsoButton>
      </>
    );
  } else if (seleccion.length > 1) {
    contenido = (
      <>
        <span className="tablero-barra-lienzo-sel">
          <Layers size={ICONO} aria-hidden="true" />
          <strong>{formatoConteoDe(seleccion.length, "bloque seleccionado", "bloques seleccionados")}</strong>
        </span>
        <span className="tablero-barra-lienzo-sep" aria-hidden="true" />
        {ALINEACIONES.map((a) => {
          const Icono = ICONO_ALINEACION[a];
          return (
            <PulsoButton key={a} variant="icon" size="sm" aria-label={ROTULO_ALINEACION[a]} ayuda={ROTULO_ALINEACION[a]} onClick={() => alAlinear(a)}>
              <Icono size={ICONO} aria-hidden="true" />
            </PulsoButton>
          );
        })}
        {acciones}
      </>
    );
  } else if (!ranura) {
    contenido = (
      <span className="tablero-barra-lienzo-sel is-pagina">
        <FileText size={ICONO} aria-hidden="true" />
        <strong>{pagina.nombre || "Página sin nombre"}</strong>
        <small>{formatoConteoDe(pagina.bloques.length, "bloque")}</small>
      </span>
    );
  }

  // Fundida y sin nada que mostrar: la fila de pestañas queda sola.
  if (ranura && contenido === null && !extremo) return null;

  const barra = (
    <div
      className={`tablero-barra-lienzo${ranura ? " is-fundida" : ""}`}
      role="group"
      aria-label={solo ? "Bloque seleccionado" : seleccion.length > 1 ? "Bloques seleccionados" : "Página"}
    >
      {contenido}
      {extremo ? <span className="tablero-barra-lienzo-extremo">{extremo}</span> : null}
    </div>
  );
  return ranura ? createPortal(barra, ranura) : barra;
}
