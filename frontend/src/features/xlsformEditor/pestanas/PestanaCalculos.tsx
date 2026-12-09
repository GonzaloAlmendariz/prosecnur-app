import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Pencil, Plus } from "../../../vendor/lucide-react";
import { enriquecerAlcance, type LogicScope } from "../logic";
import { repeticionDirecta } from "../logic/repeticiones";
import { DONDE_SE_USA, indiceDeUsos } from "../logic/usos";
import { leerRegla } from "../reglas/leerRegla";
import { EditorFormula } from "./EditorFormula";
import { nombresDelFormulario } from "../kit/formulaAlEscribir";
import { stripMarkdown } from "../helpers/markdown";
import type { BuilderStructure, XlsformEditorSheet } from "../types";
import { CampoCodigo } from "../canvas/ficha/CampoCodigo";
import { CampoTexto } from "../canvas/ficha/piezasFicha";
import { etiquetaEscrita } from "../canvas/ficha/modeloFicha";
import { PanelCard, QuestionToken, ReadsAs, Segmented, TypeIcon, type SegmentedOption } from "../kit";
import { EditarEnConstructor } from "../shell/EditarEnConstructor";
import { PestanaReglas, type ReglaListaGrupo } from "./PestanaReglas";
import { calculosDelFormulario } from "./reglasModel";
import { lecturasDe } from "./probarVueltas";
import { despuesDeAlCrear, reubicacionNecesaria } from "./ubicacionCalculo";
import { AvisoUbicacionCalculo } from "./AvisoUbicacionCalculo";
import { EtiquetaLegible, LecturaPiezas } from "./LecturaPiezas";
import { etiquetaPlana, textoLegible } from "./variablesLegibles";
import { fragmentoDe, insertarEnCursor, type Funcion } from "./catalogoModelo";
import { ProbarCalculo } from "./ProbarCalculo";
import { CatalogoFunciones } from "./CatalogoFunciones";
import { CalculationRecipePanel } from "../canvas/constructor/CalculoRepeticionPaneles";
import { ArmadorCalculo } from "./armadorCalculo/ArmadorCalculo";
import { deFormula } from "./armadorCalculo/modeloCalculo";
import { valoresDeEjemplo } from "../cuestionario/ejemploSorteo";
import { agruparEnFamilias, tituloFamilia } from "./familiasCalculo";
import { EditorCalculoPiezas } from "./piezas/EditorPiezas";
import { hayBorrador, useBorradores } from "./piezas/borradores";
import { contextoDesdeFormulario } from "./piezas/contextoFormulario";
import { modelo } from "./piezas/modelo";

import { EstadoChip } from "../../../components/EstadoChip";
import { EstadoVacio } from "../../../components/EstadoVacio";
// Pestaña Cálculos (revamp 2026-10-16): cada `calculate` del formulario con su fórmula leída
// en español, de qué respuestas sale y quién lo usa después.

export type PestanaCalculosProps = {
  structure: BuilderStructure | null;
  scope: LogicScope;
  seleccionada: string | null;
  onSeleccionar: (variable: string | null) => void;
  onEditar: (rowIndex: number) => void;
  onCampo: (rowIndex: number, field: string, value: string) => void;
  catalogs: { listName: string; items: { name: string; label: string }[] }[];
  /**
   * M5: crea un cálculo y lo deja abierto aquí (cada pestaña deja crear lo que muestra). H28: recibe la fila después de
   * la cual va (la del cálculo que se está viendo); null, al final del formulario. Ver `ubicacionCalculo.ts`.
   */
  onNuevo?: (despuesDeFila: number | null, celdas?: Record<string, string>) => string | null | void;
  /** H28: mueve la fila del cálculo justo después de `despuesDeFila`. Sin él, el aviso dice dónde moverlo a mano. */
  onMover?: (rowIndex: number, despuesDeFila: number) => void;
  /** E19-3: escribe lo que arma el armador por intención (fórmula y filas auxiliares); devuelve el motivo si no pudo. */
  onArmar?: (rowIndex: number, formula: string, auxiliares: { name: string; calculation: string }[]) => string | null;
  /** Raíz de la instancia (settings name), para las rutas con filtro de una repetición del armador por piezas. */
  raizFormulario?: string | null;
  /** Vuelve a Restricciones con la pregunta desde la que se abrió este cálculo. */
  onIrCon?: (pestana: "restricciones", foco: string) => void;
  /** Hoja survey: el código se renombra aquí contando sus referencias, como en la ficha (M6, capacitación 2026-12-03). */
  survey?: XlsformEditorSheet | null;
};

export function PestanaCalculos({ structure, scope: scopeBase, seleccionada, onSeleccionar, onEditar, onCampo, catalogs, onNuevo, onMover, onArmar, raizFormulario, onIrCon, survey = null }: PestanaCalculosProps) {
  const opcionesDe = useCallback((listName: string) => catalogs.find((c) => c.listName === listName)?.items ?? [], [catalogs]);
  // Con la estructura el motor cita grupos y repeticiones por su etiqueta (indexed-repeat, sum, join).
  const scope = useMemo(() => enriquecerAlcance(scopeBase, structure), [scopeBase, structure]);
  // «Lo usan» cuenta TODAS las columnas: también la etiqueta, la ayuda, los mensajes y las opciones (S1).
  const usos = useMemo(() => indiceDeUsos(structure, catalogs), [structure, catalogs]);
  // Valores de una entrevista de ejemplo para los cálculos que dependen de un sorteo.
  const ejemplo = useMemo(() => valoresDeEjemplo(structure?.outline ?? []), [structure]);
  const items = useMemo(
    () => calculosDelFormulario(structure).map((i) => ({ ...i, loUsan: usos.get(i.node.name) ?? [] })),
    [structure, usos],
  );
  const actual = items.find((i) => i.node.name === seleccionada) ?? items[0] ?? null;
  const porNombre = (name: string) => structure?.outline.find((n) => n.name === name) ?? null;
  const etiquetaDe = (name: string) => stripMarkdown(porNombre(name)?.label ?? "");
  const numero = (n: { paperNumber?: string; name: string }) => n.paperNumber || n.name;
  // Título: la etiqueta o, sin ella, el código UNA vez; debajo, qué hace la fórmula leída por el motor (S13: antes el
  // título repetía el código y el resumen era el mismo código otra vez).
  const grupos: ReglaListaGrupo[] = useMemo(() => {
    const etq = (name: string) => structure?.outline.find((n) => n.name === name)?.label ?? "";
    const item = (i: (typeof items)[number]) => {
      const leida = i.vacio ? null : leerRegla("calculation", i.node.calculation, i.node, scope);
      return {
        key: i.node.name, baseType: i.enPregunta ? i.node.typeInfo.base : "calculate", numero: "", titulo: i.node.label ? etiquetaPlana(i.node.label, etq) : i.node.name,
        resumen: i.vacio ? "Sin fórmula: quedará vacío" : leida && !leida.tecnica ? textoLegible(leida.piezas, etq) : "Fórmula que el editor no traduce",
        aviso: i.vacio,
      };
    };
    // Las fórmulas repetidas por tarea y perfil (un conjoint) se pliegan en una fila por familia (E10).
    const conFamilias = (lista: typeof items) =>
      agruparEnFamilias(lista, (i) => i.node.name).map((g) => {
        if (g.tipo === "suelto") return item(g.item);
        const miembros = g.items.map(item);
        return { ...miembros[0]!, titulo: tituloFamilia(g.clave, g.items.map((x) => x.node.name)), resumen: miembros[0]!.resumen, miembros };
      });
    const sorteado = (i: (typeof items)[number]) => ejemplo.sorteados.has(i.node.name);
    return [
      {
        titulo: "Selección aleatoria",
        nota: "Se calculan una vez por entrevista con números al azar: cada encuestado obtiene otro resultado.",
        items: conFamilias(items.filter((i) => !i.enPregunta && sorteado(i))),
      },
      { titulo: "En uso", items: conFamilias(items.filter((i) => !i.enPregunta && !sorteado(i) && i.loUsan.length > 0)) },
      { titulo: "Solo para la base", items: conFamilias(items.filter((i) => !i.enPregunta && !sorteado(i) && i.loUsan.length === 0)) },
      { titulo: "Preguntas con fórmula", items: items.filter((i) => i.enPregunta).map(item) },
    ];
  }, [items, scope, structure, ejemplo]);
  const lectura = useMemo(() => (actual && !actual.vacio ? leerRegla("calculation", actual.node.calculation, actual.node, scope) : null), [actual, scope]);
  const enPreguntas = items.filter((i) => i.enPregunta).length;
  // Con una fórmula a medio armar (se volvió de otra pestaña), el editor abre con ella.
  const conBorrador = (a: typeof actual) => !!a && hayBorrador("calculation", a.node.name, a.node.calculation);
  const [editando, setEditando] = useState(() => conBorrador(actual));
  const clave = actual?.node.rowIndex ?? -1;
  const [claveEditor, setClaveEditor] = useState(clave);
  // El borrador de la fórmula vive aquí: lo evalúa «Probar con respuestas» y el catálogo inserta en él.
  // `aplicado`: lo último que este editor guardó al escribir. Si la fórmula guardada cambia a otra cosa (Deshacer,
  // otra pestaña), el borrador se suelta; si no, volvería a guardarse tras la pausa y desharía el Deshacer.
  const [borrador, setBorrador] = useState<{ fila: number; texto: string; aplicado?: string } | null>(null);
  const guardada = actual?.node.calculation ?? "";
  const [guardadaVista, setGuardadaVista] = useState(guardada);
  if (guardadaVista !== guardada) {
    setGuardadaVista(guardada);
    if (borrador && guardada.trim() !== (borrador.aplicado ?? borrador.texto.trim())) setBorrador(null);
  }
  // E17: una fórmula que el armador sabe reescribir idéntica se edita también con él.
  const intencionGuardada = useMemo(() => (guardada.trim() ? deFormula(guardada) : null), [guardada]);
  // Armado de la fórmula (flujos 2026-12-07): con bloques, guiado por intención o escrita. Abre con bloques salvo que
  // la fórmula no se pueda leer como bloques.
  const legiblePiezas = useMemo(() => {
    if (!actual || !guardada.trim()) return true;
    return modelo.deXlsform(guardada.trim(), contextoDesdeFormulario(structure, actual.node, catalogs, "calculo", raizFormulario)) != null;
  }, [actual, guardada, structure, catalogs, raizFormulario]);
  const inicialForma = () => formaInicialCalculo(!guardada.trim(), !!intencionGuardada, legiblePiezas, conBorrador(actual), !!onArmar);
  const [forma, setForma] = useState<FormaCalculo>(inicialForma);
  const opcionesForma = opcionesFormaCalculo(!!onArmar);
  if (claveEditor !== clave) { setClaveEditor(clave); setEditando(conBorrador(actual)); setBorrador(null); setForma(inicialForma()); }
  // F20 de la auditoría: "Usar este ejemplo" crea el cálculo y lo abre con la fórmula del ejemplo escrita, para cambiar
  // sus variables por las del formulario. La fórmula queda como borrador: se guarda al escribir, como cualquier otra.
  const [semilla, setSemilla] = useState<Ejemplo & { nombre: string } | null>(null);
  if (semilla && actual && actual.node.name === semilla.nombre && claveEditor === clave && !(borrador && borrador.fila === clave)) {
    setEditando(true);
    setForma("expresion");
    setBorrador({ fila: clave, texto: semilla.formula });
  }
  // La etiqueta nace con la fila (una sola escritura): escribirla después pisaba la fila recién creada.
  const usarEjemplo = onNuevo
    ? (e: Ejemplo) => { const nombre = onNuevo(null, { label: e.titulo }); if (nombre) setSemilla({ ...e, nombre }); }
    : undefined;
  // "Abrir en Cálculos" desde una restricción deja dicho de dónde se vino: el botón vuelve a esa pregunta.
  const origen = useBorradores((s) => s.origen);
  const volverA = onIrCon && origen && actual && origen.calculo === actual.node.name ? origen : null;
  const preguntaOrigen = volverA ? porNombre(volverA.pregunta) : null;
  const nombreOrigen = volverA ? (preguntaOrigen?.label ? etiquetaPlana(preguntaOrigen.label, etiquetaDe) : volverA.pregunta) : "";
  const editorAbierto = Boolean(actual) && (editando || Boolean(actual?.vacio));
  const texto = borrador && borrador.fila === clave ? borrador.texto : guardada;
  const formulaPrueba = editorAbierto ? texto : guardada;
  const usaPrueba = useMemo(() => lecturasDe(formulaPrueba).filter((v) => v !== actual?.node.name), [formulaPrueba, actual?.node.name]);
  const nombres = useMemo(() => nombresDelFormulario(structure), [structure]);
  const campoRef = useRef<HTMLTextAreaElement | null>(null);
  const cursorPendiente = useRef<number | null>(null);
  useEffect(() => {
    if (!semilla || !actual || actual.node.name !== semilla.nombre) return;
    setSemilla(null);
    // El campo de la fórmula queda a la vista y con el cursor al final, listo para cambiar las variables.
    const campo = campoRef.current;
    if (campo) { campo.scrollIntoView({ block: "center" }); campo.focus(); campo.setSelectionRange(campo.value.length, campo.value.length); }
  }, [semilla, actual]);
  useLayoutEffect(() => {
    const c = cursorPendiente.current;
    if (c === null || !campoRef.current) return;
    cursorPendiente.current = null;
    campoRef.current.focus();
    campoRef.current.setSelectionRange(c, c);
  });
  const insertar = (f: Funcion) => {
    if (!actual) return;
    const campo = campoRef.current;
    const ini = campo ? campo.selectionStart : texto.length;
    const fin = campo ? campo.selectionEnd : texto.length;
    const r = insertarEnCursor(texto, ini, fin, fragmentoDe(f));
    setEditando(true);
    setBorrador({ fila: clave, texto: r.texto });
    cursorPendiente.current = r.cursor;
  };
  // El armador sube su fórmula como borrador: «Probar con respuestas» la evalúa mientras se arma.
  const alArmar = useCallback((f: string | null) => setBorrador(f ? { fila: clave, texto: f } : null), [clave]);
  // H28: la fórmula guardada que lee preguntas de más abajo se avisa; nunca se mueve sola.
  const reubicacion = useMemo(() => (actual && !actual.vacio ? reubicacionNecesaria(actual.node, actual.usa, structure) : null), [actual, structure]);
  const nuevo = onNuevo ? () => onNuevo(despuesDeAlCrear(actual?.node)) : undefined;
  const focoPerdido = seleccionada && actual && actual.node.name !== seleccionada
    ? <>No hay un cálculo llamado <code>{seleccionada}</code>: se muestra el primero de la lista.</>
    : null;

  return (
    <PestanaReglas
      titulo="Lista de cálculos"
      marca="calc"
      total={`${items.length} cálculo${items.length === 1 ? "" : "s"}${enPreguntas ? `, ${enPreguntas} en preguntas` : ""}`}
      aviso={focoPerdido}
      grupos={grupos}
      seleccionada={actual?.node.name ?? null}
      onSeleccionar={onSeleccionar}
      vacio={(
        <EstadoVacio
          tamano="normal"
          icono={<TypeIcon baseType="calculate" size={18} />}
          titulo="Sin cálculos"
          accion={nuevo ? <NuevoCalculo onNuevo={nuevo} /> : undefined}
        />
      )}
      vacioDetalle={<CalculosVacio onUsar={usarEjemplo} />}
      lateral={editorAbierto && forma !== "expresion" ? undefined : <CatalogoFunciones scope={scope} onInsertar={actual ? insertar : undefined} />}
      pie={nuevo ? <NuevoCalculo onNuevo={nuevo} /> : undefined}
    >
      {actual ? (
        <>
          {volverA && onIrCon ? (
            <button type="button" className="xfp-boton piezas-volver" title={`Volver a la restricción de ${nombreOrigen}`}
              onClick={() => { useBorradores.getState().fijarOrigen(null); onIrCon("restricciones", volverA.pregunta); }}>
              <ArrowLeft size={14} aria-hidden="true" /><span>Volver a la restricción de {nombreOrigen}</span>
            </button>
          ) : null}
          <div className="xfp-encabezado">
            <span className="xfp-encabezado__ruta">
              <TypeIcon baseType={actual.enPregunta ? actual.node.typeInfo.base : "calculate"} boxed /> {actual.enPregunta ? "Pregunta con fórmula" : "Cálculo"}
              {actual.node.label ? <code className="xfp-codigo">{actual.node.name}</code> : null}
            </span>
            <h2 className="xfp-encabezado__titulo">{actual.node.label ? <EtiquetaLegible texto={actual.node.label} etiquetaDe={etiquetaDe} /> : <code className="xfp-var is-codigo">{actual.node.name}</code>}</h2>
            <span className="xfp-encabezado__accion"><EditarEnConstructor onEditar={() => onEditar(actual.node.rowIndex)} que={`el cálculo ${actual.node.name}`} /></span>
          </div>
          {actual.enPregunta ? null : (
            // M6: el cálculo nuevo nace como calculo_N y sin etiqueta; se nombra aquí, sin pasar por el Constructor.
            <PanelCard title="Etiqueta y código">
              <div className="xfh-dos-campos">
                <CampoTexto etiqueta="Etiqueta" valor={etiquetaEscrita(survey, actual.node)} placeholder="Opcional"
                  onCambio={(v) => onCampo(actual.node.rowIndex, "label", v)} />
                <CampoCodigo valor={actual.node.name} survey={survey}
                  onCambio={(v) => { onCampo(actual.node.rowIndex, "name", v); onSeleccionar(v); }} />
              </div>
            </PanelCard>
          )}
          <PanelCard
            title="Fórmula"
            meta={<EstadoChip label={actual.vacio ? "vacía" : lectura?.tecnica ? "sin traducir" : "vigente"} tone={actual.vacio ? "neutral" : lectura?.tecnica ? "warn" : "success"} />}
            footer={actual.vacio ? undefined : (
              <button type="button" className="xfp-boton" aria-expanded={editando} onClick={() => { if (!editando) setForma(inicialForma()); setEditando((v) => !v); }}>
                <Pencil size={13} aria-hidden="true" /> {editando ? "Cerrar el editor" : "Editar la fórmula"}
              </button>
            )}
          >
            <div className="xfp-lectura-regla">
              <p className="xfp-lectura" data-qa-geometry-group="xlsform/lectura-regla" data-qa-geometry-contract="intrinsic">
                {actual.vacio
                  ? "Sin fórmula: la columna quedará vacía en la base."
                  : lectura?.tecnica
                    ? "El motor todavía no traduce esta fórmula: se calcula tal como está escrita."
                    : <LecturaPiezas piezas={lectura?.piezas ?? []} etiquetaDe={etiquetaDe} />}
              </p>
              {actual.enPregunta ? <p className="xfp-nota">La respuesta de esta pregunta sale de la fórmula: quien encuesta no la escribe.</p> : null}
              {reubicacion ? (
                <AvisoUbicacionCalculo r={reubicacion} structure={structure} etiquetaDe={etiquetaDe}
                  onMover={onMover ? () => onMover(actual.node.rowIndex, reubicacion.despuesDeFila) : undefined} />
              ) : null}
              {!actual.vacio && !editorAbierto ? (
                // Siempre a la vista: sin triángulo que despliega (E20).
                <div className="xfp-codigo-xls">
                  <span className="xfp-codigo-xls__rot">Expresión en XLSForm</span>
                  <code>{actual.node.calculation.trim()}</code>
                </div>
              ) : null}
            </div>
            {editorAbierto ? (
              <div className="xfp-editor-regla xfp-forma-editor">
                <div className="xfp-forma">
                  <span className="xfp-forma__rot">Armado</span>
                  <Segmented size="sm" aria-label="Armado de la fórmula" value={forma} options={opcionesForma} onChange={setForma} />
                </div>
                {forma === "guiado" && onArmar ? (
                  <>
                    {!actual.vacio && !intencionGuardada ? <p className="xfp-aviso" role="status">Esta fórmula no se arma aquí: al aplicar un cálculo, se reemplaza.</p> : null}
                    <ArmadorCalculo
                      key={`armador-${actual.node.rowIndex}`}
                      scope={scope}
                      nombre={actual.node.name}
                      vueltaPropia={repeticionDirecta(actual.node, structure)}
                      inicial={actual.vacio ? null : intencionGuardada}
                      onBorrador={alArmar}
                      onAplicar={(f, aux) => {
                        const motivo = onArmar(actual.node.rowIndex, f, aux);
                        if (!motivo) { setBorrador(null); setEditando(false); }
                        return motivo;
                      }}
                    />
                  </>
                ) : forma === "piezas" ? (
                  <EditorCalculoPiezas
                    key={`piezas-${actual.node.rowIndex}`}
                    node={actual.node}
                    structure={structure}
                    catalogs={catalogs}
                    raiz={raizFormulario}
                    formaExterna
                    enTexto={false}
                    onTexto={sinTexto}
                    onBorrador={alArmar}
                    onAbrirCalculo={onSeleccionar}
                    onCampo={(v) => { setEditando(true); onCampo(actual.node.rowIndex, "calculation", v); }}
                  />
                ) : (
                  <>
                    {actual.vacio ? (
                      <CalculationRecipePanel
                        expression={actual.node.calculation}
                        scope={scope}
                        onFieldChange={(field, value) => onCampo(actual.node.rowIndex, field, value)}
                      />
                    ) : null}
                    <EditorFormula
                      key={actual.node.rowIndex}
                      valor={guardada}
                      texto={texto}
                      campoRef={campoRef}
                      // Escribir abre el editor para quedarse: un cálculo nuevo deja de estar vacío al guardarse y,
                      // sin esto, el campo se cerraba en la primera pausa.
                      onTexto={(t) => { setEditando(true); setBorrador((b) => ({ fila: clave, texto: t, aplicado: b?.fila === clave ? b.aplicado : undefined })); }}
                      nombres={nombres}
                      onGuardar={(v) => { setEditando(true); setBorrador((b) => (b && b.fila === clave ? { ...b, aplicado: v } : b)); onCampo(actual.node.rowIndex, "calculation", v); }}
                    />
                  </>
                )}
              </div>
            ) : null}
          </PanelCard>
          {ejemplo.sorteados.has(actual.node.name) ? (
            <PanelCard title="En una entrevista de ejemplo" meta={<EstadoChip label="al azar" tone="neutral" />}>
              <p className="xfp-lectura">
                {ejemplo.valores[actual.node.name] !== undefined && ejemplo.valores[actual.node.name] !== ""
                  ? <>Vale <strong>{valorLegible(ejemplo.valores[actual.node.name]!)}</strong>. En otra entrevista puede salir otro valor.</>
                  : "En esta entrevista de ejemplo queda vacío."}
              </p>
            </PanelCard>
          ) : null}
          <ProbarCalculo key={actual.node.rowIndex} node={actual.node} formula={formulaPrueba} usa={usaPrueba} structure={structure} opcionesDe={opcionesDe} />
          <div className="xfp-fila2" data-qa-geometry-group="xlsform/calculos-fila" data-qa-geometry-contract="intrinsic">
            <PanelCard title="Usa" meta={actual.usa.length ? `${actual.usa.length}` : undefined} fill>
              {actual.usa.length ? (
                <div className="xfp-toks">
                  {actual.usa.map((v) => {
                    const n = porNombre(v);
                    return <QuestionToken key={v} baseType={n?.typeInfo.base ?? ""} label={n ? numero(n) : v} hint={pistaDistinta(n?.label ? etiquetaPlana(n.label, etiquetaDe) : "", n ? numero(n) : v)} variable={v} />;
                  })}
                </div>
              ) : <p className="xfp-nota">No lee ninguna respuesta.</p>}
            </PanelCard>
            <PanelCard title="Lo usan" meta={actual.loUsan.length ? `${actual.loUsan.length}` : undefined} fill>
              {actual.loUsan.length ? (
                <ul className="xfp-usos">
                  {actual.loUsan.map((u) => (
                    <li key={`${u.node.rowIndex}-${u.columna}-${u.opcion?.valor ?? ""}`}>
                      <QuestionToken baseType={u.node.typeInfo.base} label={numero(u.node)} hint={pistaDistinta(etiquetaPlana(u.node.label, etiquetaDe), numero(u.node))} variable={u.node.name} />
                      {/* M2: el sufijo es corto para no comerse el título; qué opción, en el tooltip y sin `${x}` crudo. */}
                      <span className="xfp-usos__col" title={u.opcion ? `Opción de la lista ${u.opcion.lista}: ${etiquetaPlana(u.opcion.etiqueta, etiquetaDe)}` : undefined}>
                        {DONDE_SE_USA[u.columna]}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="xfp-nota">Ninguna pregunta lo usa: solo queda como variable en la base.</p>}
            </PanelCard>
          </div>
        </>
      ) : null}
    </PestanaReglas>
  );
}

export type FormaCalculo = "guiado" | "piezas" | "expresion";

const sinTexto = () => {};

/** La forma en que abre el editor (Gonzalo, 07-12: los bloques son la forma principal): con bloques siempre que la
 * fórmula se pueda leer como bloques; el guiado solo se elige a mano, y la expresión queda para lo que no se lee. */
export function formaInicialCalculo(vacio: boolean, conIntencion: boolean, legiblePiezas: boolean, borradorPiezas: boolean, hayGuiado: boolean): FormaCalculo {
  if (borradorPiezas || vacio || legiblePiezas) return "piezas";
  if (hayGuiado && conIntencion) return "guiado";
  return "expresion";
}

function opcionesFormaCalculo(hayGuiado: boolean): SegmentedOption<FormaCalculo>[] {
  return [
    { value: "piezas", label: "Con bloques" },
    ...(hayGuiado ? [{ value: "guiado" as const, label: "Cálculo guiado" }] : []),
    { value: "expresion", label: "Expresión XLSForm" },
  ];
}

function NuevoCalculo({ onNuevo }: { onNuevo: () => void }) {
  return (
    <button type="button" className="xfp-nuevo" onClick={onNuevo}>
      <Plus size={14} aria-hidden="true" /> Nuevo cálculo
    </button>
  );
}

type Ejemplo = { titulo: string; formula: string; lee: string };

const EJEMPLOS: Ejemplo[] = [
  { titulo: "Tramo de edad", formula: "if(${edad} < 25, '18 a 24', '25 o más')", lee: "Agrupa la edad en tramos para cruzar resultados." },
  { titulo: "Índice promedio", formula: "round((${p8_1} + ${p8_2} + ${p8_3}) div 3, 1)", lee: "Resume una tabla de satisfacción en un solo número." },
  { titulo: "Cuántas marcó", formula: "count-selected(${servicios})", lee: "Cuenta las opciones elegidas en una pregunta múltiple." },
  { titulo: "Años desde el egreso", formula: "format-date(today(), '%Y') - ${anio_egreso}", lee: "Convierte un año en tiempo transcurrido." },
  { titulo: "Nombre completo", formula: "concat(${nombres}, ' ', ${apellidos})", lee: "Une dos textos para listados y fichas." },
  { titulo: "Duración", formula: "decimal-date-time(${fin}) - decimal-date-time(${inicio})", lee: "Mide cuánto tardó la entrevista." },
];

/**
 * Sin cálculos (F20 de la auditoría, 2026-12-09): la pestaña era una página de enseñanza y el vacío una línea a la
 * izquierda. Ahora el vacío son los ejemplos: cada uno crea el cálculo con su fórmula, y lo que es un cálculo cabe en
 * una línea.
 */
function CalculosVacio({ onUsar }: { onUsar?: (e: Ejemplo) => void }) {
  return (
    <>
      <div className="xfp-encabezado">
        <span className="xfp-encabezado__ruta"><TypeIcon baseType="calculate" boxed /> Cálculos</span>
        <h2 className="xfp-encabezado__titulo">Este formulario todavía no tiene cálculos</h2>
        <p className="xfp-encabezado__nota">Un cálculo se obtiene de otras respuestas, no se pregunta: queda como variable en la base y puede decidir qué preguntas aparecen.</p>
      </div>
      <PanelCard title="Cálculos frecuentes en encuestas" meta={`${EJEMPLOS.length} ejemplos`} fill flush>
        <ul className="xfp-ejemplos">
          {EJEMPLOS.map((e) => (
            <li key={e.titulo} className={onUsar ? "con-accion" : undefined}>
              <span className="xfp-ejemplos__titulo">{e.titulo}</span>
              <span className="xfp-ejemplos__lee">{e.lee}</span>
              <code className="xfp-ejemplos__formula">{e.formula}</code>
              {onUsar ? (
                <button type="button" className="xfp-ejemplos__usar" onClick={() => onUsar(e)} aria-label={`Usar el ejemplo "${e.titulo}"`}>
                  <Plus size={14} aria-hidden="true" /> Usar este ejemplo
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </PanelCard>
    </>
  );
}

/** Un número al azar se lee con tres decimales («0.232», no «0.231999499»); un texto o un entero, tal cual. */
export function valorLegible(valor: string): string {
  return /^-?\d+\.\d{4,}$/.test(valor) ? String(Math.round(Number(valor) * 1000) / 1000) : valor;
}

/** La etiqueta junto al código solo si dice algo más: un cálculo sin rótulo repetía su código dos veces. */
export function pistaDistinta(etiqueta: string, codigo: string): string | undefined {
  const e = etiqueta.trim();
  return e && e !== codigo.trim() ? e : undefined;
}
