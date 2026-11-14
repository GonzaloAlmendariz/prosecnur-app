// Columna izquierda de la pestaña Láminas: el informe como documento (F6.1; dirección F6 §4.1 «Estructura»).
// Seleccionar escribe `foco=<slide.id>` (`../focoLamina.ts`); insertar, duplicar, mover y eliminar van en la barra de
// acciones de la lámina activa (`acciones`, ver AccionesLamina). «/» enfoca la búsqueda (useAtajosLaminas.ts).
// Cada fila se reordena arrastrando su asa, o con espacio y flechas sobre ella (ordenArrastre.ts, useOrdenLaminas.ts);
// las flechas Subir/Bajar de la barra de acciones y Alt+↑/↓ siguen como alternativa de un paso.

import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { DndContext } from "@dnd-kit/core";
import { SortableContext, useSortable } from "@dnd-kit/sortable";
import { ladoInsercion, sinDesplazar } from "./indicadorInsercion";
import { CSS } from "@dnd-kit/utilities";
import { ChevronRight, Presentation, Search, SearchX } from "../../../vendor/lucide-react";
import { CabeceraPanel } from "../../../components/CabeceraPanel";
import { PulsoButton } from "../../../components/PulsoButton";
import { IconoTipo } from "../iconos/IconoTipo";
import {
  contarLaminas,
  detalleDeFila,
  filtrarEstructura,
  type EstructuraInforme as Estructura,
  type LaminaEnEstructura,
  type NodoEstructura,
} from "./modeloEstructura";
import { ETIQUETA_ESTADO } from "./estadoLamina";
import { useLaminasUi, type ResumenLamina } from "./laminasStore";
import { ID_BUSQUEDA_ESTRUCTURA } from "./useAtajosLaminas";
import { AsaLamina } from "./AsaLamina";
import { idsVisiblesEstructura } from "./ordenArrastre";
import { nombreParaMover, useOrdenLaminas } from "./useOrdenLaminas";
import "./estructuraInforme.css";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { formatoConteo } from "../../../lib/formatoNumero";

export type MarcaValidacion = "error" | "warning";

type Props = {
  /** Cierra el lateral (la X de la cabecera). Ausente, no hay X: el lienzo vacío no tiene a quién ceder el ancho. */
  onCerrar?: () => void;
  /** Barra de acciones de la lámina activa (se monta bajo la búsqueda). */
  acciones?: ReactNode;
  estructura: Estructura;
  posicionActiva: number | null;
  onSeleccionar: (posicion: number) => void;
  /** Incidencias del validador del plan por id de lámina (las mismas reglas que bloquean exportar). */
  validacion: Record<string, MarcaValidacion>;
};

export function EstructuraInforme({ onCerrar, acciones, estructura, posicionActiva, onSeleccionar, validacion }: Props) {
  const consulta = useLaminasUi((s) => s.consulta);
  const setConsulta = useLaminasUi((s) => s.setConsulta);
  const cerrados = useLaminasUi((s) => s.cerrados);
  const alternarNodo = useLaminasUi((s) => s.alternarNodo);
  const fijarCerrados = useLaminasUi((s) => s.fijarCerrados);
  const resumenes = useLaminasUi((s) => s.resumenes);
  const busquedaRef = useRef<HTMLInputElement>(null);
  const cuerpoRef = useRef<HTMLElement>(null);

  // La lámina activa siempre a la vista en el árbol (al abrir por enlace o al avanzar con las flechas del visor).
  useEffect(() => {
    if (!posicionActiva) return;
    const fila = cuerpoRef.current?.querySelector<HTMLElement>(`[data-foco-lamina="${posicionActiva}"]`);
    fila?.scrollIntoView({ block: "nearest" });
  }, [posicionActiva]);

  const nodos = useMemo(() => filtrarEstructura(estructura, consulta), [estructura, consulta]);
  const plegables = useMemo(() => estructura.nodos.map((n) => n.id), [estructura]);
  const todoCerrado = plegables.length > 0 && plegables.every((id) => cerrados[id]);
  const buscando = consulta.trim() !== "";
  const orden = useOrdenLaminas(estructura.laminas);
  const visibles = useMemo(() => idsVisiblesEstructura(nodos, (id) => buscando || !cerrados[id]), [nodos, buscando, cerrados]);

  const fila = (l: LaminaEnEstructura, sangria: 0 | 1 | 2) => (
    <FilaLamina
      key={l.id}
      lamina={l}
      activa={l.posicion === posicionActiva}
      sangria={sangria}
      resumen={resumenes[l.id]}
      validacion={validacion[l.id]}
      onSeleccionar={onSeleccionar}
    />
  );

  return (
    <aside className="pulso-f6-estructura" aria-label="Estructura del informe">
      {/* Acabado W2-A: CabeceraPanel y la X del kit (antes un ícono de «plegar panel», un tercer dialecto de cierre). Sin
          `onCerrar` (el lienzo vacío) no hay X. R9-5: la cuenta va de subtítulo y «Cerrar todo» a la fila de la búsqueda;
          en la cabecera recortaban el título a «Estru…». */}
      <CabeceraPanel
        className="pulso-f6-estructura-cabecera"
        titulo="Estructura"
        subtitulo={`${formatoConteo(estructura.laminas.length)} ${estructura.laminas.length === 1 ? "lámina" : "láminas"}`}
        onCerrar={onCerrar}
        etiquetaCerrar="Cerrar la estructura"
      />
      <div className="pulso-f6-estructura-busca">
        <label className="pulso-f6-busca">
          <Search size={14} aria-hidden="true" />
          <span className="pulso-sr-only">Buscar lámina</span>
          <input
            ref={busquedaRef}
            id={ID_BUSQUEDA_ESTRUCTURA}
            aria-keyshortcuts="/"
            aria-label="Buscar lámina"
            type="search"
            value={consulta}
            placeholder="Buscar lámina…"
            onChange={(e) => setConsulta(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setConsulta(""); }}
          />
        </label>
        <PulsoButton variant="ghost" size="sm" onClick={() => fijarCerrados(todoCerrado ? [] : plegables)} disabled={!plegables.length}>
          {todoCerrado ? "Abrir todo" : "Cerrar todo"}
        </PulsoButton>
      </div>
      {acciones}
      <nav ref={cuerpoRef} className="pulso-f6-estructura-cuerpo" aria-label="Láminas del informe" data-qa-scroll-owner="estructura">
        {estructura.laminas.length === 0 ? (
          // 5 nov 2026 (pulido de UI): sin la guía; la da el lienzo de al lado, que repetía la misma frase.
          <EstadoVacio icono={<Presentation size={16} aria-hidden="true" />} titulo="Todavía no hay láminas" />
        ) : nodos.length === 0 ? (
          <EstadoVacio icono={<SearchX size={16} aria-hidden="true" />} titulo={`Ninguna lámina coincide con "${consulta.trim()}"`} />
        ) : (
          <DndContext {...orden}>
            <SortableContext items={visibles} strategy={sinDesplazar}>
              <ul className="pulso-f6-arbol" data-qa-geometry-group="graficos/f6-estructura-nodos" data-qa-geometry-contract="intrinsic">
                {nodos.map((nodo) => (
                  <NodoArbol
                    key={nodo.id}
                    nodo={nodo}
                    abierto={buscando || !cerrados[nodo.id]}
                    onAlternar={() => alternarNodo(nodo.id)}
                    fila={fila}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}
      </nav>
    </aside>
  );
}

function NodoArbol({ nodo, abierto, onAlternar, fila }: {
  nodo: NodoEstructura;
  abierto: boolean;
  onAlternar: () => void;
  fila: (l: LaminaEnEstructura, sangria: 0 | 1 | 2) => JSX.Element;
}) {
  const idHijos = `pulso-f6-nodo-${nodo.id}`;
  return (
    <li className={`pulso-f6-nodo is-${nodo.clase}${abierto ? " is-abierto" : ""}`}>
      <button
        type="button"
        className="pulso-f6-nodo-cabeza"
        aria-expanded={abierto}
        aria-controls={idHijos}
        onClick={onAlternar}
      >
        <ChevronRight size={14} aria-hidden="true" className="pulso-f6-nodo-chevron" />
        {nodo.clase === "capitulo" && <span className="pulso-f6-num">{nodo.numero}</span>}
        <span className="pulso-f6-nodo-titulo">{nodo.titulo}</span>
        <span className="pulso-f6-nodo-cuenta" aria-label={`${contarLaminas(nodo)} láminas`}>{contarLaminas(nodo)}</span>
      </button>
      {abierto && (
        <div id={idHijos} className="pulso-f6-nodo-hijos">
          {/* Filas de lámina: marco fijo de 52 px (C2), sea cual sea el título. */}
          <ul className="pulso-f6-filas" data-qa-geometry-group="graficos/f6-estructura-filas" data-qa-geometry-contract="equal">
            {nodo.clase === "bloque"
              ? nodo.laminas.map((l) => fila(l, 0))
              : [fila(nodo.separador, 1), ...nodo.laminas.map((l) => fila(l, 1))]}
          </ul>
          {nodo.clase === "capitulo" && nodo.subcapitulos.length > 0 && (
            <ul className="pulso-f6-filas" data-qa-geometry-group="graficos/f6-estructura-subcapitulos" data-qa-geometry-contract="intrinsic">
              {nodo.subcapitulos.map((s) => (
                <li key={s.id} className="pulso-f6-sub">
                  <div className="pulso-f6-sub-cabeza">
                    <span className="pulso-f6-num">{s.numero}</span>
                    <span className="pulso-f6-nodo-titulo">{s.titulo}</span>
                    <span className="pulso-f6-nodo-cuenta">{1 + s.laminas.length}</span>
                  </div>
                  <ul className="pulso-f6-filas pulso-f6-sub-filas" data-qa-geometry-group="graficos/f6-estructura-filas-sub" data-qa-geometry-contract="equal">
                    {fila(s.separador, 2)}
                    {s.laminas.map((l) => fila(l, 2))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

function FilaLamina({ lamina, activa, sangria, resumen, validacion, onSeleccionar }: {
  lamina: LaminaEnEstructura;
  activa: boolean;
  sangria: 0 | 1 | 2;
  resumen: ResumenLamina | undefined;
  validacion: MarcaValidacion | undefined;
  onSeleccionar: (posicion: number) => void;
}) {
  const punto = puntoDeEstado(resumen, validacion);
  const detalle = detalleDeFila(lamina);
  const detalleCompleto = `${detalle.texto}${detalle.mas > 0 ? ` y ${formatoConteo(detalle.mas)} más` : ""}`;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging, index, activeIndex, overIndex } = useSortable({ id: lamina.id });
  const estilo: CSSProperties = { transform: CSS.Translate.toString(transform), transition };
  // R5-7: las vecinas no se corren; la fila de destino marca dónde entra la lámina.
  const lado = ladoInsercion(index, activeIndex, overIndex);
  return (
    <li
      ref={setNodeRef}
      style={estilo}
      className={`pulso-f6-fila-ordenable is-sangria-${sangria}${isDragging ? " is-arrastrando" : ""}${lado ? ` is-destino-${lado}` : ""}`}
      data-qa-geometry-member
    >
      <AsaLamina ref={setActivatorNodeRef} donde="estructura" etiqueta={`Mover ${nombreParaMover(lamina)}`} {...attributes} {...listeners} />
      <button
        type="button"
        className={`pulso-f6-lamina is-sangria-${sangria}${activa ? " is-activa" : ""}`}
        aria-current={activa ? "true" : undefined}
        aria-label={`Lámina ${lamina.posicion}: ${lamina.titulo.replace(/[.\s]+$/, "")}. ${detalleCompleto}${detalle.conTipo ? `. ${lamina.tipoLabel}` : ""}. ${punto.texto}`}
        title={`${lamina.titulo}\n${detalleCompleto}`}
        data-foco-lamina={lamina.posicion}
        onClick={() => onSeleccionar(lamina.posicion)}
      >
        <span className="pulso-f6-lamina-pos" aria-hidden="true">{lamina.posicion}</span>
        {/* Hallazgo 5: el tipo de composición va en el ícono (su title); el subtítulo es de la pregunta. */}
        <span className="pulso-f6-lamina-tipo" title={lamina.tipoLabel}>
          <IconoTipo clase="lamina" tipo={lamina.tipo} size={20} />
        </span>
        <span className="pulso-f6-lamina-texto">
          <span className="pulso-f6-lamina-titulo">{lamina.titulo}</span>
          {/* X2 H3: la pregunta y "y N más" corren en el mismo renglón y bajan a un segundo si no caben; el conteo no
              reserva ancho fijo. El texto entero queda en el title de la fila. */}
          <span className="pulso-f6-lamina-detalle">
            <span className="pulso-f6-lamina-pregunta">{detalle.texto}</span>
            {detalle.mas > 0 && <span className="pulso-f6-lamina-mas">{` y ${formatoConteo(detalle.mas)} más`}</span>}
          </span>
        </span>
        {resumen && resumen.partes > 1 && (
          <span className="pulso-f6-lamina-partes" aria-hidden="true">×{resumen.partes}</span>
        )}
        <span className={`pulso-f6-punto is-${punto.clase}`} title={punto.texto} aria-hidden="true" />
      </button>
    </li>
  );
}

function puntoDeEstado(resumen: ResumenLamina | undefined, validacion: MarcaValidacion | undefined): { clase: string; texto: string } {
  if (validacion === "error") return { clase: "error", texto: "Tiene un problema que bloquea exportar" };
  if (resumen?.estado === "ruta_anterior") return { clase: "ruta-anterior", texto: "Sale como imagen" };
  if (validacion === "warning" || (resumen && resumen.avisos > 0)) return { clase: "aviso", texto: "Tiene avisos" };
  if (resumen?.estado) return { clase: resumen.estado === "sin_grafico" ? "sin-grafico" : "nativa", texto: ETIQUETA_ESTADO[resumen.estado] };
  return { clase: "sin-ver", texto: "Estado por conocer: se sabe al generar su vista" };
}
