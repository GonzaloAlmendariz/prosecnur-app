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
 * bloque, sus grupos Datos y Formato; con varios, la lista y las acciones
 * comunes.
 */

import { useMemo } from "react";
import { Panel } from "../../../../../components/Panel";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { Copy, Trash2 } from "../../../../../vendor/lucide-react";
import { tituloDelBloque } from "../../bloques/BloqueMarco";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { CATALOGO } from "../../modelo/catalogo";
import { contextoDeBloque, etiquetasDeCategorias, type CargaDeBloque } from "../../modelo/contratoVista";
import { borrarSeleccion, duplicarSeleccion } from "../accionesDelEditor";
import { InspectorBloque } from "./InspectorBloque";
import { InspectorTablero } from "./InspectorTablero";
import { conEscalasConfirmadas, porNombre } from "./modeloInspector";
import type { ZonaDelEditorProps } from "../EditorDiseno";
import "./inspector.css";

export type InspectorProps = ZonaDelEditorProps & {
  cargas?: Readonly<Record<string, CargaDeBloque>>;
};

const CARGANDO: CargaDeBloque = { estado: "cargando" };

const SIN_CARGAS: Readonly<Record<string, CargaDeBloque>> = {};

export default function Inspector({ tablero: documento, pagina: paginaAbierta, fuente, cargas = SIN_CARGAS }: InspectorProps) {
  const ids = useSeleccionStore((s) => s.ids);
  const escalas = documento.escalas;
  const variables = useMemo(() => porNombre(conEscalasConfirmadas(fuente?.variables ?? [], escalas)), [fuente, escalas]);
  // La página vigente del documento (la de las props puede ser de un render anterior).
  const pagina = documento.paginas.find((p) => p.id === paginaAbierta.id) ?? null;
  const seleccion = pagina ? pagina.bloques.filter((b) => ids.includes(b.id)) : [];
  let contenido;
  if (seleccion.length === 1 && pagina) {
    const b = seleccion[0];
    contenido = (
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
          categorias: etiquetasDeCategorias(fuente?.variables ?? []),
        })}
      />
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
                <span className="tablero-insp-item-texto">{tituloDelBloque(b, documento.rotulos)}</span>
                <small>{CATALOGO[b.tipo].nombre}</small>
              </li>
            ))}
          </ul>
          <div className="tablero-insp-acciones">
            <PulsoButton variant="secondary" size="sm" onClick={() => duplicarSeleccion(pagina.id)}>
              <Copy size={14} aria-hidden="true" />
              Duplicar
            </PulsoButton>
            <PulsoButton variant="secondary" size="sm" onClick={() => borrarSeleccion(pagina.id)}>
              <Trash2 size={14} aria-hidden="true" />
              Borrar
            </PulsoButton>
          </div>
        </div>
      </>
    );
  } else {
    contenido = <InspectorTablero tablero={documento} pagina={pagina} fuente={fuente} />;
  }
  return (
    <Panel noPadding className="tablero-insp">
      {contenido}
    </Panel>
  );
}
