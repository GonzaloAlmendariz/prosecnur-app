// Cabecera de la ficha (C11, C19, C20): el sello, el tipo (que se cambia aquí mismo, avisando si la lista queda sin
// uso), dónde está la pieza, su código y las acciones: mover, duplicar, llevar a otra sección y eliminar.

import { Fragment, useRef, useState, type CSSProperties } from "react";
import { esMetadato } from "../../kit/tiposPregunta";
import { ArrowRightLeft, ChevronDown, CirclePlay, Copy } from "../../../../vendor/lucide-react";
import { Sello, TIPOS_PREGUNTA, TONO_FAMILIA, tipoPregunta } from "../../kit";
import { referenciasRotasAlEliminar, seccionesDestino, type SeccionDestino } from "../../state/accionesConstructor";
import { corto } from "../../kit/CuerpoPanelMarca";
import { etiquetaDeGrupo } from "../../logic";
import type { DatosFicha } from "./tiposFicha";
import { MenuFlotante } from "./MenuFlotante";
import { BotonEliminarFicha } from "./BotonEliminarFicha";
import { aparienciaActiva, listaQueSePierde } from "./modeloFicha";
import { cambiarALikert, quitarLikert } from "./cambiarALikert";
import { baseVisible, cambiarTipoConOrden, cambioTocaOrden } from "../../ordenTabla/modeloOrdenTabla";
import type { BuilderNode, BuilderStructure } from "../../types";

/** "Escala Likert" en el menú del tipo: una selección única con la apariencia likert (pedido de Gonzalo, 2026-12-08). */
export const LIKERT = "likert";

/** Tipos a los que puede pasar una pregunta, nota o cálculo (las secciones cambian en «Se repite»). */
const CAMBIABLES = TIPOS_PREGUNTA.filter((t) => t.grupo !== "metadato" && (t.grupo !== "estructura" || t.base === "note" || t.base === "calculate"));

export type CabeceraFichaProps = {
  node: BuilderNode;
  /** Dónde está: «Pregunta 12 · en «Datos del hogar»». */
  posicion: string;
  usosDeLaLista: number;
  destinos: SeccionDestino[];
  onTipo?: (base: string) => void;
  onDuplicar: () => void;
  onMoverASeccion: (fila: number | null) => void;
  onEliminar: () => void;
  /** Otras filas que citan la pieza: el botón Eliminar armado lo advierte. */
  referencias?: number;
  /** Códigos de la pieza y, si es una sección, de lo que contiene. */
  codigos?: readonly string[];
  /** Abre Probar formulario en esta pregunta (2026-12-07): ver cómo la llena el encuestado sin buscarla. */
  onProbar?: () => void;
};

export function CabeceraFicha({ node, posicion, usosDeLaLista, destinos, onTipo, onDuplicar, onMoverASeccion, onEliminar, referencias = 0, codigos, onProbar }: CabeceraFichaProps) {
  const base = node.kind === "repeat" ? "begin_repeat" : node.kind === "section" ? "begin_group" : baseVisible(node);
  const tipo = tipoPregunta(base);
  const [menu, setMenu] = useState<"tipo" | "mover" | null>(null);
  const [pendiente, setPendiente] = useState<string | null>(null);
  const botonTipo = useRef<HTMLButtonElement | null>(null);
  const botonMover = useRef<HTMLButtonElement | null>(null);
  const cerrar = () => setMenu(null);
  const pierde = pendiente ? listaQueSePierde(node, pendiente, usosDeLaLista) : null;

  const esLikert = base === "select_one" && aparienciaActiva(base, node.appearance) === "likert";
  const elegirTipo = (nuevo: string) => {
    setMenu(null);
    if (nuevo === LIKERT ? esLikert : nuevo === base && !esLikert) return;
    if (listaQueSePierde(node, nuevo === LIKERT ? "select_one" : nuevo, usosDeLaLista)) setPendiente(nuevo);
    else onTipo?.(nuevo);
  };

  return (
    <header className="xfh-cab">
      <Sello baseType={base} size={44} />
      <div className="xfh-cab__txt">
        {onTipo ? (
          <span className="xfh-cab__tipo-wrap">
            <button
              ref={botonTipo}
              type="button"
              className="xfh-cab__tipo"
              style={{ "--xfh-c": TONO_FAMILIA[tipo.familia] } as CSSProperties}
              aria-haspopup="menu"
              aria-expanded={menu === "tipo"}
              title="Cambiar el tipo"
              onClick={() => setMenu((m) => (m === "tipo" ? null : "tipo"))}
            >
              {esLikert ? "Escala Likert" : tipo.nombre}
              <ChevronDown size={12} aria-hidden="true" />
            </button>
            {menu === "tipo" ? (
              <MenuFlotante ancla={botonTipo} etiqueta="Cambiar el tipo" onCerrar={cerrar}>
                {CAMBIABLES.map((t) => (
                  <Fragment key={t.base}>
                    <button type="button" role="menuitemradio" aria-checked={t.base === base && !esLikert} className="xfh-menu__item" onClick={() => elegirTipo(t.base)}>
                      <Sello baseType={t.base} size={18} />
                      <span>{t.nombre}</span>
                    </button>
                    {t.base === "select_one" ? (
                      <button type="button" role="menuitemradio" aria-checked={esLikert} className="xfh-menu__item" onClick={() => elegirTipo(LIKERT)}>
                        <Sello baseType="select_one" size={18} />
                        <span>Escala Likert</span>
                      </button>
                    ) : null}
                  </Fragment>
                ))}
              </MenuFlotante>
            ) : null}
          </span>
        ) : (
          <span className="xfh-cab__tipo is-fijo" style={{ "--xfh-c": TONO_FAMILIA[tipo.familia] } as CSSProperties}>{tipo.nombre}</span>
        )}
        <span className="xfh-cab__pos">{posicion}</span>
      </div>
      <div className="xfh-cab__der">
        {node.name ? <code className="xfh-cab__code" title="Código en la base">{node.name}</code> : null}
        <div className="xfh-cab__acc" role="group" aria-label="Acciones">
          {/* Sin ↑ ↓ (decisión de Gonzalo, 2026-11-01): el orden se cambia con un solo gesto, el asa de la
              Estructura o Alt+↑ / Alt+↓ en su fila, como desde 45b5cc1a4. */}
          {onProbar ? <button type="button" className="xfh-icono" onClick={onProbar} aria-label="Probar esta pregunta" title="Probar esta pregunta"><CirclePlay size={14} aria-hidden="true" /></button> : null}
          <button type="button" className="xfh-icono" onClick={onDuplicar} aria-label="Duplicar" title="Duplicar"><Copy size={14} aria-hidden="true" /></button>
          <span className="xfh-cab__mover">
            <button
              ref={botonMover}
              type="button"
              className="xfh-icono"
              disabled={destinos.length === 0}
              aria-haspopup="menu"
              aria-expanded={menu === "mover"}
              aria-label="Mover a otra sección"
              title="Mover a otra sección"
              onClick={() => setMenu((m) => (m === "mover" ? null : "mover"))}
            >
              <ArrowRightLeft size={14} aria-hidden="true" />
            </button>
            {menu === "mover" ? (
              <MenuFlotante ancla={botonMover} etiqueta="Mover a otra sección" onCerrar={cerrar} alinear="fin">
                <span className="xfh-menu__tit" aria-hidden="true">Mover al final de</span>
                {destinos.map((d) => (
                  <button
                    key={d.rowIndex ?? "raiz"}
                    type="button"
                    role="menuitem"
                    className="xfh-menu__item"
                    style={{ paddingInlineStart: `${10 + Math.min(d.profundidad, 4) * 12}px` }}
                    onClick={() => { setMenu(null); onMoverASeccion(d.rowIndex); }}
                  >
                    <Sello baseType="begin_group" size={16} />
                    <span>{d.etiqueta}</span>
                  </button>
                ))}
              </MenuFlotante>
            ) : null}
          </span>
          <BotonEliminarFicha onEliminar={onEliminar} referencias={referencias} codigos={codigos} />
        </div>
      </div>
      {pierde && pendiente ? (
        <div className="xfh-cab__aviso" role="alert">
          <p>
            Al pasar a "{tipoPregunta(pendiente).nombre}" la pregunta deja de usar la lista <code className="xfh-code">{pierde.lista}</code>.{" "}
            {pierde.quedaSinUso ? "Ninguna otra pregunta la usa, pero sigue en Listas de opciones." : `La siguen usando ${usosDeLaLista - 1} preguntas.`}
          </p>
          <div className="xfh-cab__aviso-acc">
            <button type="button" className="xfh-boton is-primario" onClick={() => { onTipo?.(pendiente); setPendiente(null); }}>Cambiar a {tipoPregunta(pendiente).nombre}</button>
            <button type="button" className="xfh-boton" onClick={() => setPendiente(null)}>Cancelar</button>
          </div>
        </div>
      ) : null}
    </header>
  );
}

/** Cabecera armada con los datos comunes de la ficha. */
export function CabeceraDesdeDatos({ datos, posicion, conTipo }: { datos: DatosFicha; posicion: string; conTipo: boolean }) {
  const { node, structure, usosPorLista, acciones } = datos;
  const destinos = structure ? seccionesDestino(structure, node.rowIndex) : [];
  return (
    <CabeceraFicha
      node={node}
      posicion={posicion}
      usosDeLaLista={usosPorLista.get(node.typeInfo.listName) ?? 0}
      destinos={destinos}
      onTipo={conTipo ? (nuevo) => {
        // Entrar o salir de "Ordenar opciones" (tabla de lugares) conserva la lista y escribe o borra `pulso_orden*`.
        if (nuevo === LIKERT) acciones.editarFormulario((d) => { cambiarALikert(d, node.rowIndex); });
        else if (cambioTocaOrden(node, nuevo)) acciones.editarFormulario((d) => { cambiarTipoConOrden(d.survey, node.rowIndex, nuevo); });
        else if (nuevo === "select_one" && node.typeInfo.base === "select_one") acciones.editarFormulario((d) => { quitarLikert(d, node.rowIndex); });
        else acciones.tipo(nuevo);
      } : undefined}
      onDuplicar={acciones.duplicar}
      onMoverASeccion={acciones.moverASeccion}
      onEliminar={acciones.eliminar}
      referencias={datos.survey ? referenciasRotasAlEliminar(datos.survey, structure, node.rowIndex) : 0}
      codigos={codigosQueSeEliminan(node, structure)}
      onProbar={(node.kind !== "question" && node.kind !== "note") || !node.name || node.typeInfo.base === "hidden" || esMetadato(node.typeInfo.base) ? undefined : () => acciones.irPestana("probar", node.name)}
    />
  );
}

function codigosQueSeEliminan(node: BuilderNode, structure: BuilderStructure | null): string[] {
  const fin = structure?.sections.get(`section-${node.rowIndex}`)?.endRowIndex;
  if (fin == null) return node.name ? [node.name] : [];
  return structure!.outline.filter((n) => n.rowIndex > node.rowIndex && n.rowIndex < fin && n.name).map((n) => n.name);
}

/** «en «Datos del hogar»» para la sección que contiene la pieza; vacío si está fuera de toda sección. */
export function dondeEsta(node: BuilderNode, structure: BuilderStructure | null): string {
  if (!structure) return "";
  const propia = structure.sections.get(`section-${node.rowIndex}`);
  const id = propia ? propia.parentId : structure.rowToSectionId.get(node.rowIndex) ?? node.sectionId;
  const meta = id ? structure.sections.get(id) : undefined;
  if (!meta || meta.kind === "root") return "fuera de toda sección";
  return `en "${corto(etiquetaDeGrupo(meta, structure), 40)}"`;
}
