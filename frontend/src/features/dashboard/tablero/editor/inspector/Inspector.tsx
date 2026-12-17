/**
 * Inspector del editor de Diseño (prototipo aprobado, `editor.js`, `inspector`).
 *
 * Props: `ZonaDelEditorProps` de `EditorDiseno` (carril A), que lo monta dentro
 * de su `<aside aria-label="Inspector">`, más `cargas`:
 * - `tablero`, `pagina`, `fuente`: el documento, la página abierta y las
 *   preguntas del estudio;
 * - `cargas`: las cargas de esa página, las mismas que dibuja el lienzo
 *   (`useResultados`). La galería de tipos pinta con ellas el bloque
 *   seleccionado y no pide nada nuevo a R. Sin ellas, las miniaturas se
 *   dibujan como cargando.
 *
 * Lee la selección de `useSeleccionStore`. Sin selección muestra el tablero y la página; con un
 * bloque, sus grupos Datos y Formato; con varios, la lista (duplicar, borrar y
 * alinear están en la barra del lienzo).
 */

import { useMemo } from "react";
import { useInRouterContext } from "react-router-dom";
import { Panel } from "../../../../../components/Panel";
import { tituloDelBloque } from "../../bloques/BloqueMarco";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { CATALOGO } from "../../modelo/catalogo";
import { ProveedorDeBase } from "../../estado/baseVigente";
import { useCapas, useFuenteDeBase } from "../../estado/useBases";
import { baseDeLectura, baseDePagina, rotulosDelBloque } from "../../modelo/bases";
import { contextoDeBloque, etiquetasDeCategorias, type BasesDeLaVista, type CargaDeBloque } from "../../modelo/contratoVista";
import { InspectorBloque } from "./InspectorBloque";
import { InspectorTablero, type InspectorTableroProps } from "./InspectorTablero";
import { conEscalasConfirmadas, porNombre } from "./modeloInspector";
import type { ZonaDelEditorProps } from "../EditorDiseno";
import { usePanelDireccionable } from "../../../../../lib/navegacion/paneles";
import { PANEL_APARIENCIA } from "../../../panelesDashboard";
import { GaleriaDeApariencia } from "../apariencia/GaleriaDeApariencia";
import "./inspector.css";
import { escalasDeAnalitica } from "../../modelo/operaciones";

export type InspectorProps = ZonaDelEditorProps & {
  cargas?: Readonly<Record<string, CargaDeBloque>>;
  /** Bases del estudio (contrato E3, sección 15). Sin ellas, todo es de una sola base. */
  bases?: BasesDeLaVista;
};

/**
 * Sin selección: el inspector del tablero o, con `?panel=apariencia`, la galería de formatos en su lugar. Elegir un
 * bloque cierra la galería (lo hace la galería al ver la selección).
 */
function TableroOFormato({ tablero, pagina, fuente }: InspectorTableroProps) {
  const apariencia = usePanelDireccionable(PANEL_APARIENCIA);
  return apariencia.abierto ? (
    <GaleriaDeApariencia tablero={tablero} fuente={fuente} alCerrar={apariencia.cerrar} panelProps={apariencia.props} />
  ) : (
    <InspectorTablero tablero={tablero} pagina={pagina} fuente={fuente} />
  );
}

const CARGANDO: CargaDeBloque = { estado: "cargando" };

const SIN_CARGAS: Readonly<Record<string, CargaDeBloque>> = {};

export default function Inspector({ tablero: documento, pagina: paginaAbierta, fuente: fuenteDePagina, cargas = SIN_CARGAS, bases }: InspectorProps) {
  const ids = useSeleccionStore((s) => s.ids);
  // Los paneles viven en la dirección: fuera de un router (una prueba suelta del inspector) no hay galería.
  const conDireccion = useInRouterContext();
  // La página vigente del documento (la de las props puede ser de un render anterior).
  const pagina = documento.paginas.find((p) => p.id === paginaAbierta.id) ?? null;
  const seleccion = pagina ? pagina.bloques.filter((b) => ids.includes(b.id)) : [];
  // El inspector de un bloque trabaja en la base del bloque: la suya o la de su página.
  const basePagina = baseDePagina(documento, pagina, bases?.activa);
  const base = seleccion.length === 1 ? baseDeLectura(documento, pagina, seleccion[0], bases?.activa) : basePagina;
  const fuentePropia = useFuenteDeBase(base);
  const fuente = base === basePagina ? fuenteDePagina : fuentePropia;
  const capas = useCapas(documento, base);
  const escalas = useMemo(() => escalasDeAnalitica(fuente), [fuente]);
  const variables = useMemo(() => porNombre(conEscalasConfirmadas(fuente?.variables ?? [], escalas)), [fuente, escalas]);
  let contenido;
  if (seleccion.length === 1 && pagina) {
    const b = seleccion[0];
    contenido = (
      <ProveedorDeBase base={base}>
      <InspectorBloque
        key={b.id}
        bloque={b}
        tablero={documento}
        fuente={variables}
        carga={cargas[b.id] ?? CARGANDO}
        contexto={contextoDeBloque({
          tablero: documento,
          filtro: [],
          modo: "editor",
          movimientoReducido: true,
          pagina,
          bloque: b,
          bases,
          categorias: etiquetasDeCategorias(fuente?.variables ?? []),
        })}
      />
      </ProveedorDeBase>
    );
  } else if (seleccion.length > 1 && pagina) {
    contenido = (
      <>
        <header className="tablero-insp-cab">
          <span className="tablero-insp-cab-textos">
            <span className="tablero-insp-cab-meta">Selección</span>
            <strong className="tablero-insp-cab-tit">{`${seleccion.length} bloques`}</strong>
          </span>
        </header>
        <div className="tablero-insp-cuerpo">
          <ul className="tablero-insp-items" data-qa-geometry-group="tablero/inspector/seleccion" data-qa-geometry-contract="intrinsic" aria-label="Bloques seleccionados">
            {seleccion.map((b) => (
              <li key={b.id} className="tablero-insp-item" data-qa-geometry-member>
                <span className="tablero-insp-item-texto">{tituloDelBloque(b, rotulosDelBloque(documento, pagina, b, bases?.activa))}</span>
                <small>{CATALOGO[b.tipo].nombre}</small>
              </li>
            ))}
          </ul>
        </div>
      </>
    );
  } else if (conDireccion) {
    contenido = <TableroOFormato tablero={documento} pagina={pagina} fuente={fuente} />;
  } else {
    contenido = <InspectorTablero tablero={documento} pagina={pagina} fuente={fuente} />;
  }
  return (
    <Panel noPadding className="tablero-insp">
      {contenido}
    </Panel>
  );
}
