// Pestaña «Listas de opciones» (2026-10-16). Pedido de Gonzalo: «el catálogo de opciones no tiene su subtab propio
// como debería sino un sideover que aún le falta mucho para verse profesional». Reúne lo que vivía en dos paneles —el
// editor de listas (sideover) y «Listas de opciones» (diálogo de escalas repetidas)— en el mismo marco que
// Restricciones y Cálculos: las listas a la izquierda, sus opciones al centro y, al lado, dónde se usa y si se repite.
// La lista elegida vive en `?foco=` (su código): enlazable.

import { stripMarkdown } from "../helpers/markdown";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Library, List, ListChecks, Plus } from "../../../vendor/lucide-react";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import type { BuilderStructure, CatalogSummary } from "../types";
import { PanelCard, QuestionToken } from "../kit";
import { TituloLegible } from "../kit/CuerpoPanelMarca";
import { PestanaReglas } from "../pestanas/PestanaReglas";
import { columnasExtra, conValorExtra, valorExtra } from "./columnasExtra";
import { EditorLista } from "./EditorLista";
import { useListasOpciones } from "../listas/useListasOpciones";
import { gruposDeListas, nombreDeOrigen, nombreLegible, origenDeLista, usosDeLista, usosPorLista } from "./opcionesModel";
import { tomarFocoListaNueva } from "./focoListaNueva";
import { agregarOpcion, crearLista, moverOpcion, nombreUnificadoCorto, totalListas } from "./edicionOpciones";
import { escalaParecida, usarEscala } from "./escalaParecida";
import { PreguntaDeLaLista, preguntaSiguiente } from "./PreguntaDeLaLista";
import { findVarReferences, SURVEY_COLUMNS_WITH_VAR_REFS } from "../parsing/sheetUtils";
import { UnificarListas } from "./UnificarListas";
import { useAnchoCompacto } from "./useAnchoCompacto";
import "./opciones.css";
import { PulsoButton } from "../../../components/PulsoButton";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { BancoListas } from "../banco/BancoListas";
import { agregarListas, listasDeEntrada, type IdBanco } from "../banco/modeloBanco";
import { PANEL_BANCO_LISTAS } from "../banco/panelBanco";
import { useDatosBanco } from "../banco/useDatosBanco";

export type PestanaOpcionesProps = {
  workbook: XlsformEditorWorkbook;
  onWorkbookChange: (next: XlsformEditorWorkbook) => void;
  structure: BuilderStructure | null;
  catalogs: CatalogSummary[];
  seleccionada: string | null;
  onSeleccionar: (listName: string) => void;
  onCrear: () => void;
  onRename: (currentListName: string, nextListName: string) => void;
  onAddChoice: (listName: string) => void;
  onChoiceChange: (rowIndex: number, next: { label: string; name: string }) => void;
  onChoiceRemove: (rowIndex: number) => void;
  onChoiceMove: (listName: string, fromRowIndex: number, toRowIndex: number) => void;
  onDeleteCatalog: (listName: string) => void;
  onIrAPregunta: (name: string) => void;
  /** Código de la pregunta desde cuya ficha se abrió la lista. */
  preguntaDeOrigen?: string | null;
  /** Abre Filtros con "Nuevo filtro" en cascada para esa pregunta: la columna de filtro se crea ahí. */
  onFiltrar?: (pregunta: string) => void;
};

export function PestanaOpciones(p: PestanaOpcionesProps) {
  const control = useListasOpciones(p.workbook, p.onWorkbookChange);
  const repetidas = control.analisis.grupos;
  // Los usos salen de la estructura, no de `usageByCatalog`: así la lista y «Dónde se usa» dicen lo mismo.
  const usosLista = useMemo(() => usosPorLista(p.structure, p.catalogs), [p.structure, p.catalogs]);
  // Una lista no tiene tipo de pregunta: lleva un ícono de lista, no el de selección única o múltiple de su primer uso
  // (hallazgo 36, 2026-12-08).
  const grupos = useMemo(
    () => gruposDeListas(p.catalogs, usosLista, repetidas, p.structure)
      .map((g) => ({ ...g, items: g.items.map((it) => ({ ...it, icono: <List size={13} aria-hidden="true" /> })) })),
    [p.catalogs, usosLista, repetidas, p.structure]);
  // Sin `foco` (o con uno que ya no existe), la primera lista según el orden de los grupos.
  const primera = grupos.flatMap((g) => g.items)[0]?.key ?? null;
  const actual = p.catalogs.find((c) => c.listName === p.seleccionada) ?? p.catalogs.find((c) => c.listName === primera) ?? null;
  const origenActual = actual && actual.items.length === 0 ? origenDeLista(actual.listName, p.structure) : null;
  const usos = actual ? usosDeLista(p.structure, actual.listName) : [];
  const grupo = actual ? repetidas.find((g) => g.listas.includes(actual.listName)) ?? null : null;
  // Fila que debe tomar el foco tras agregar, crear o mover, y la frase que anuncia el movimiento.
  const [enfocar, setEnfocar] = useState<{ rowIndex: number; campo: "etiqueta" | "asa" } | null>(null);
  const [anuncio, setAnuncio] = useState("");
  const enfocado = useCallback(() => setEnfocar(null), []);
  // Lista recién creada desde la ficha de una pregunta: el cursor va al texto de su primera opción.
  const primeraOpcion = actual?.items[0]?.rowIndex;
  useEffect(() => {
    if (!actual || primeraOpcion == null) return;
    if (tomarFocoListaNueva(actual.listName)) setEnfocar({ rowIndex: primeraOpcion, campo: "etiqueta" });
  }, [actual?.listName, primeraOpcion]); // eslint-disable-line react-hooks/exhaustive-deps -- `actual` cambia de identidad en cada render
  const { workbook, onWorkbookChange } = p;
  const compacto = useAnchoCompacto();
  // El banco ocupa el lugar de la lista abierta. Elegir una lista (del riel o del banco) lo cierra y la abre; las dos
  // escrituras en la dirección van en renders seguidos, porque cada una parte de la dirección que lee.
  const banco = usePanelDireccionable(PANEL_BANCO_LISTAS);
  const datosBanco = useDatosBanco(banco.abierto);
  const [pendiente, setPendiente] = useState<string | null>(null);
  const { onSeleccionar: seleccionarEnPagina } = p;
  useEffect(() => {
    if (pendiente && !banco.abierto) { seleccionarEnPagina(pendiente); setPendiente(null); }
  }, [pendiente, banco.abierto, seleccionarEnPagina]);
  const onSeleccionar = useCallback((listName: string) => {
    if (banco.abierto) { setPendiente(listName); banco.cerrar(); } else seleccionarEnPagina(listName);
  }, [banco, seleccionarEnPagina]);
  const usarDelBanco = (id: IdBanco) => {
    const listas = listasDeEntrada(id, datosBanco.datos);
    if (!listas) return;
    const r = agregarListas(workbook, listas);
    // Si el formulario ya tenía todas, solo se abre la que estaba: no hay cambio que guardar.
    if (r.listas.some((l) => !l.reusada)) onWorkbookChange(r.workbook);
    onSeleccionar(r.listas[0]!.nombre);
  };

  // La opción nueva nace sin texto y con un código libre; el foco va a su texto (E2). Lo mismo con una lista nueva,
  // que además queda elegida: el riel la trae a la vista.
  const agregar = (listName: string) => {
    const r = agregarOpcion(workbook, listName);
    onWorkbookChange(r.workbook);
    setEnfocar({ rowIndex: r.rowIndex, campo: "etiqueta" });
  };
  // Enter en una opción (M5): la siguiente toma el foco; en la última se agrega otra. La opción nueva se crea después
  // del render en que llega el texto guardado al salir del campo, para no escribir sobre el libro anterior.
  const [agregarTras, setAgregarTras] = useState<string | null>(null);
  useEffect(() => {
    if (!agregarTras) return;
    setAgregarTras(null);
    agregar(agregarTras);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- corre una vez por pedido, con el libro ya actualizado
  }, [agregarTras]);
  const siguiente = (rowIndex: number) => {
    if (!actual) return;
    const i = actual.items.findIndex((it) => it.rowIndex === rowIndex);
    const vecina = i >= 0 ? actual.items[i + 1] : undefined;
    if (vecina) setEnfocar({ rowIndex: vecina.rowIndex, campo: "etiqueta" });
    else setAgregarTras(actual.listName);
  };
  const crear = () => {
    const r = crearLista(workbook, p.catalogs.map((c) => c.listName));
    onWorkbookChange(r.workbook);
    onSeleccionar(r.listName);
    setEnfocar({ rowIndex: r.rowIndex, campo: "etiqueta" });
  };
  const mover = (desde: number, hacia: number, conFoco: boolean) => {
    onWorkbookChange(moverOpcion(workbook, desde, hacia));
    if (conFoco) setEnfocar({ rowIndex: hacia, campo: "asa" });
  };
  const moverTecla = (rowIndex: number, delta: -1 | 1) => {
    if (!actual) return;
    const i = actual.items.findIndex((it) => it.rowIndex === rowIndex);
    const vecina = actual.items[i + delta];
    if (i < 0 || !vecina) { setAnuncio(delta < 0 ? "Ya es la primera opción." : "Ya es la última opción."); return; }
    mover(rowIndex, vecina.rowIndex, true);
    const texto = actual.items[i]!.label.trim() || actual.items[i]!.name;
    setAnuncio(`"${texto}" pasó a la posición ${i + delta + 1} de ${actual.items.length}.`);
  };

  const origenEnUso = usos.find((n) => n.name === p.preguntaDeOrigen) ?? null;
  // Cambiar los códigos de una lista que otra pregunta usa, o que una condición ya cita, cambiaría lo que significan.
  const listaPropia = usos.length <= 1
    && !usos.some((n) => findVarReferences(workbook.survey, n.name, SURVEY_COLUMNS_WITH_VAR_REFS).length > 0);
  const textos = actual?.items.map((it) => it.label).join("\n") ?? "";
  const escala = useMemo(() => (listaPropia ? escalaParecida(textos.split("\n")) : null), [listaPropia, textos]);

  const lateral = actual ? (
          <div className="xfo-lateral" data-qa-geometry-group="xlsform/opciones-lateral" data-qa-geometry-contract="intrinsic">
            <PanelCard title="Dónde se usa" meta={usos.length ? String(usos.length) : undefined}>
              {usos.length ? (
                <ul className="xfo-usos">
                  {usos.map((n, i) => (
                    <li key={`${n.name}-${i}`}>
                      <button type="button" className="xfo-uso" onClick={() => p.onIrAPregunta(n.name)}>
                        <QuestionToken baseType={n.typeInfo.base} label={n.paperNumber || n.name} hint={stripMarkdown(n.label)} variable={n.name} />
                      </button>
                      {n.choiceFilter ? <span className="xfo-uso-filtro">Con filtro de opciones</span> : p.onFiltrar ? (
                        <PulsoButton variant="secondary" size="sm" className="xfo-uso-filtrar" onClick={() => p.onFiltrar?.(n.name)}>Filtrar según otra respuesta</PulsoButton>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="xfo-nota">Ninguna pregunta la usa. Puedes borrarla o elegirla en una pregunta de selección.</p>
              )}
            </PanelCard>
            {grupo ? (
              <UnificarListas grupo={grupo} actual={actual.listName} propuesto={nombreUnificadoCorto(grupo, usosLista)} onUnificar={control.unificar} />
            ) : null}
            {control.aviso ? <p className="xfo-nota" role="status" aria-live="polite">{control.aviso}</p> : null}
          </div>
        ) : undefined;

  const nueva = (
    <div className="xfo-nuevas">
      <button type="button" className="xfo-nueva" onClick={crear}>
        <Plus size={14} aria-hidden="true" /> Nueva lista
      </button>
      <button type="button" className="xfo-nueva" aria-pressed={banco.abierto} onClick={banco.alternar}>
        <Library size={14} aria-hidden="true" /> Banco de listas
      </button>
    </div>
  );

  const bancoCard = (
    <PanelCard fill title="Banco de listas">
      <div {...banco.props}>
        <BancoListas estado={datosBanco} contexto="formulario" onElegir={usarDelBanco} />
      </div>
    </PanelCard>
  );

  return (
    <div className="xfo" data-audit-ready="xlsform-opciones">
      <PestanaReglas
        titulo="Listas"
        total={totalListas(p.catalogs)}
        grupos={grupos}
        seleccionada={banco.abierto ? null : actual?.listName ?? null}
        onSeleccionar={onSeleccionar}
        pie={nueva}
        vacio={<EstadoVacio tamano="normal" icono={<ListChecks size={18} />} titulo="Este formulario todavía no tiene listas" accion={nueva} />}
        vacioDetalle={banco.abierto ? bancoCard : <EstadoVacio icono={<Plus size={14} />} titulo="Crea la primera lista para las preguntas de selección" />}
        lateral={compacto || banco.abierto ? undefined : lateral}
      >
        {origenEnUso && !banco.abierto ? (
          <PreguntaDeLaLista pregunta={origenEnUso} siguiente={preguntaSiguiente(p.structure, origenEnUso.name)} onIrAPregunta={p.onIrAPregunta} />
        ) : null}
        {actual && escala && !banco.abierto ? (
          <div className="xfo-escala" role="group" aria-label="Escala parecida del banco">
            <span className="xfo-escala__txt">
              <b>{escala.entrada.titulo}</b>
              <span>{escala.opciones.map((o) => o.etiqueta).join(", ")}</span>
            </span>
            <PulsoButton variant="secondary" size="sm" title="Reemplaza las opciones escritas. Se puede deshacer." onClick={() => onWorkbookChange(usarEscala(workbook, actual.listName, escala))}>
              Usar esta escala
            </PulsoButton>
          </div>
        ) : null}
        {banco.abierto ? bancoCard : actual ? (
          // Una lista dinámica es una nota y su código: la tarjeta se ajusta a eso y el resto del alto queda en la
          // columna (M1). Una lista de choices llena la columna, que es donde crecen sus opciones.
          // El título es la lista (su código) y el subtítulo, lo que contiene.
          <PanelCard fill={!origenActual} title={
            <span className="xfo-titulo">
              <code title={actual.listName}>{origenActual?.tipo === "repeticion" ? origenActual.variable : actual.listName}</code>
              <span className="xfo-titulo__sub" title={(origenActual ? nombreDeOrigen(origenActual) : nombreLegible(actual.items, 6)).replace(/\$\{\s*([^}\s]+)\s*\}/g, "$1")}>
                <TituloLegible texto={origenActual ? nombreDeOrigen(origenActual) : nombreLegible(actual.items, 3)} />
              </span>
            </span>
          }>
            <EditorLista
              lista={actual}
              origen={origenActual}
              usos={usosLista[actual.listName] ?? 0}
              onRename={p.onRename}
              onAgregar={agregar}
              onSiguiente={siguiente}
              onCambio={p.onChoiceChange}
              onQuitar={p.onChoiceRemove}
              onMover={(_l, desde, hacia) => mover(desde, hacia, false)}
              onMoverTecla={moverTecla}
              enfocar={enfocar}
              onEnfocado={enfocado}
              anuncio={anuncio}
              onBorrarLista={p.onDeleteCatalog}
              extras={{
                columnas: columnasExtra(p.workbook.choices, actual.listName, p.workbook.survey),
                valor: (fila, col) => valorExtra(p.workbook.choices, fila, col),
                onCambio: (fila, col, v) => p.onWorkbookChange(conValorExtra(p.workbook, fila, col, v)),
              }}
            />
          </PanelCard>
        ) : null}
        {compacto && !banco.abierto ? lateral : null}
      </PestanaReglas>
    </div>
  );
}
