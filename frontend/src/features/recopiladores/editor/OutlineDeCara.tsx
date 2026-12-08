import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import type { CollectionBlockType, CollectionMaterialBlock } from "../../../api/recopiladores";
import { AlertCircle, Plus, X } from "../../../vendor/lucide-react";
import { rotuloDeBloque } from "../bloquesDeMaterial";
import { iconoDeBloqueDeFicha } from "./iconosDeBloque";
import { subtituloDelBloque } from "../outlineDelBloque";
import { notasDe, type NotasDeBloque } from "./modeloEditor";

type Props = {
  /** "Ficha de campo, frente", "Croquis" */
  titulo: string;
  blocks: readonly CollectionMaterialBlock[];
  seleccion: string | null;
  onSeleccionar: (blockId: string) => void;
  /** Bloques que llena la unidad (para el punto de procedencia). */
  deLaUnidad: ReadonlySet<string>;
  notas: Map<string, NotasDeBloque>;
  tiposAgregables: readonly CollectionBlockType[];
  onAgregar: (type: CollectionBlockType) => void;
};

/** La línea de estado de una fila: lo más grave primero. */
function subtituloDeFila(block: CollectionMaterialBlock, rotulo: string, notas: NotasDeBloque): { texto: string; tono: "problema" | "nota" | "neutro" } {
  if (notas.problemas.length) return { texto: notas.problemas[0], tono: "problema" };
  if (notas.noDibujado) return { texto: notas.noDibujado, tono: "nota" };
  if (notas.avisos.length) return { texto: notas.avisos[0], tono: "nota" };
  return { texto: subtituloDelBloque(block.text, rotulo), tono: "neutro" };
}

/**
 * El menú del "+": los tipos que se pueden sembrar en esta cara, con el mismo
 * ícono que tendrá su fila. Exportado para probarlo sin abrir el popover.
 */
export function MenuDeBloquesDeFicha({
  tipos,
  onElegir,
}: {
  tipos: readonly CollectionBlockType[];
  onElegir: (type: CollectionBlockType) => void;
}) {
  return (
    <ul className="rec-ed-menu-bloques" aria-label="Tipos de bloque">
      {tipos.map((type) => {
        const Icono = iconoDeBloqueDeFicha(type);
        return (
          <li key={type}>
            <button type="button" className="rec-ed-menu-bloque" onClick={() => onElegir(type)}>
              <span className="rec-ed-fila-icono"><Icono size={13} aria-hidden /></span>
              <span>{rotuloDeBloque(type)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Los bloques de la cara activa, en el orden de la receta, con la gramática de
 * la lista del correo: ícono por tipo, rótulo y resumen. Cada fila elige el
 * mismo bloque que su zona en la página; el punto dice si lo llena la unidad
 * (acento) o es texto fijo (neutro).
 */
export function OutlineDeCara({
  titulo,
  blocks,
  seleccion,
  onSeleccionar,
  deLaUnidad,
  notas,
  tiposAgregables,
  onAgregar,
}: Props) {
  const [agregando, setAgregando] = useState(false);
  return (
    <section className="rec-ed-columna rec-ed-outline" aria-label="Bloques de la cara">
      <header className="rec-ed-columna-cabecera rec-ed-outline-cabecera">
        <span className="rec-ed-outline-titulo">
          <span className="rec-ed-sobre">{titulo}</span>
          <strong>{blocks.length === 1 ? "Un bloque" : `${blocks.length.toLocaleString("es-PE")} bloques`}</strong>
        </span>
        {tiposAgregables.length ? (
          <Popover.Root open={agregando} onOpenChange={setAgregando}>
            <Popover.Trigger asChild>
              <button
                type="button"
                className="rec-ed-icono-btn"
                aria-label="Añadir bloque a esta cara"
                title="Añadir un bloque"
              >
                {agregando ? <X size={14} aria-hidden /> : <Plus size={14} aria-hidden />}
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content side="right" align="start" sideOffset={8} collisionPadding={12} className="rec-ed-menu-pop" aria-labelledby="rec-ed-menu-titulo">
                <span id="rec-ed-menu-titulo" className="rec-ed-sobre">Añadir a esta cara</span>
                <MenuDeBloquesDeFicha
                  tipos={tiposAgregables}
                  onElegir={(type) => { onAgregar(type); setAgregando(false); }}
                />
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        ) : null}
      </header>
      <ol
        className="rec-ed-filas"
        data-qa-geometry-group="material-editor-outline"
        data-qa-geometry-contract="equal"
      >
        {blocks.map((block) => {
          const rotulo = rotuloDeBloque(block.type);
          const deEsta = notasDe(notas, block.block_id);
          const sub = subtituloDeFila(block, rotulo, deEsta);
          const elegida = seleccion === block.block_id;
          const Icono = iconoDeBloqueDeFicha(block.type);
          const deUnidad = deLaUnidad.has(block.block_id);
          return (
            <li key={block.block_id}>
              <button
                type="button"
                className={[
                  "rec-ed-fila",
                  elegida ? "is-elegida" : "",
                  deEsta.problemas.length ? "is-problema" : "",
                  deEsta.noDibujado ? "is-no-dibujado" : "",
                ].filter(Boolean).join(" ")}
                aria-current={elegida ? "true" : undefined}
                title={sub.texto ? `${rotulo}: ${sub.texto}` : rotulo}
                onClick={() => onSeleccionar(block.block_id)}
              >
                <span className="rec-ed-fila-icono"><Icono size={13} aria-hidden /></span>
                <span className="rec-ed-fila-texto">
                  <span className="rec-ed-fila-rotulo">{rotulo}</span>
                  <small className={`rec-ed-fila-sub is-${sub.texto ? sub.tono : "neutro"}`}>
                    {sub.texto || (deUnidad ? "Lo llena cada unidad" : "Texto fijo")}
                  </small>
                </span>
                {deEsta.problemas.length ? (
                  <span className="rec-ed-fila-alerta"><AlertCircle size={14} aria-hidden /><span className="pulso-sr-only"> (con problema)</span></span>
                ) : (
                  <span
                    className={`rec-ed-procedencia${deUnidad ? " is-unidad" : ""}`}
                    aria-hidden
                  />
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
