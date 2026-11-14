import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useEffect, useMemo, useState } from "react";

import { apiAnaliticaVariables, type VariableInstrumento } from "../../../../api/analitica";
import { apiAnaliticaDimensionesSugerir } from "../../../../api/dashboard";
import { Alert } from "../../../../components/Alert";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { PanelDeMesa } from "../../../../components/procesamiento/PanelDeMesa";
import { PulsoButton } from "../../../../components/PulsoButton";
import { ErrorBlock, LoadingBlock } from "../../../../components/States";
import { IconAI } from "../../../../lib/icons";
import { Layers, ListChecks, Plus } from "../../../../vendor/lucide-react";
import { ordenDeEntrada } from "../entradaEscalonada";
import { BloqueCard } from "../shared/BloqueCard";
import { CombinarVarsPanel } from "../shared/CombinarVarsPanel";
import { stripPrefijo, variantesNombre } from "../shared/displayVar";
import { VariableMeta, VariablePill } from "../shared/VariablePill";
import { useDimensionesWizardStore, type WizardStep } from "../store";

// Paso 3, bloques. A la izquierda, las preguntas de las listas activas que aún no
// están en un bloque (y los indicadores combinados); a la derecha, los bloques. Se
// arrastra una pregunta a un bloque; cada bloque da un puntaje de 0 a 100 que
// promedia sus preguntas. "Sugerir bloques" propone bloques desde los grupos del
// instrumento sin pisar los que ya existen.

export function Step3_Bloques({ onIrA }: { onIrA: (paso: WizardStep) => void }) {
  const draft = useDimensionesWizardStore((s) => s.draft);
  const setBloques = useDimensionesWizardStore((s) => s.setBloques);
  const asignarVarABloque = useDimensionesWizardStore((s) => s.asignarVarABloque);
  const desasignarVar = useDimensionesWizardStore((s) => s.desasignarVar);
  const setLabelIndicador = useDimensionesWizardStore((s) => s.setLabelIndicador);
  const freshVars = useDimensionesWizardStore((s) => s.freshVars);
  const freshBloques = useDimensionesWizardStore((s) => s.freshBloques);
  const varsFaltantesJson = useDimensionesWizardStore((s) => s.varsFaltantesJson);

  const [variables, setVariables] = useState<VariableInstrumento[] | null>(null);
  const [error, setError] = useState("");
  const [busySugerir, setBusySugerir] = useState(false);
  // Cuántos bloques nuevos trajo la última sugerencia; con 0 se dice por qué no cambió nada.
  const [sugeridos, setSugeridos] = useState<number | null>(null);
  // Bloque recién creado al que hay que auto-enfocar el input "etiqueta".
  // Lo limpiamos tras un tick para que no se re-enfoque en re-renders.
  const [bloqueAFocus, setBloqueAFocus] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiAnaliticaVariables()
      .then((r) => {
        if (!cancelled) setVariables(r.variables);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  // Mapa nombre → meta (para que las pills muestren label humano).
  // Acepta búsqueda por nombre crudo (`p12`) y por nombre prefijado
  // (`r100_p12`). Orden de prioridad para el label visible:
  //   1. `labels_indicadores` (etiqueta corta canónica, ej. "Confort")
  //   2. Etiqueta del subcriterio (para vars derivadas)
  //   3. Label largo del instrumento (texto de la pregunta completa)
  //   4. Fallback al nombre crudo
  const prefijo = draft.prefijo || "r100_";
  const varsMeta: Record<string, VariableMeta> = useMemo(() => {
    const m: Record<string, VariableMeta> = {};
    const labelCanonical = (rawName: string, prefName: string): string | undefined =>
      draft.labels_indicadores[rawName] ?? draft.labels_indicadores[prefName];

    // 1) Vars crudas del instrumento, ambas con y sin prefijo.
    (variables ?? []).forEach((v) => {
      const prefName = `${prefijo}${v.name}`;
      const labelFinal = labelCanonical(v.name, prefName) ?? v.label;
      m[v.name] = { name: v.name, label: labelFinal, seccion: v.list_name };
      m[prefName] = { name: prefName, label: labelFinal, seccion: v.list_name };
    });
    // 2) Subcriterios promediados con su etiqueta humana (también pueden
    //    tener override en labels_indicadores).
    draft.subcriterios.forEach((sc) => {
      const sinPrefijo = sc.nombre.replace(new RegExp(`^${prefijo}`), "");
      const labelFinal =
        labelCanonical(sinPrefijo, sc.nombre) ?? sc.etiqueta ?? sinPrefijo;
      const meta: VariableMeta = {
        name: sc.nombre,
        label: labelFinal,
        seccion: "subcriterio promediado",
      };
      m[sc.nombre] = meta;
      m[sinPrefijo] = { ...meta, name: sinPrefijo };
    });
    // 3) Vars del JSON sin coincidencia: igual aparecen como pill ⚠.
    varsFaltantesJson.forEach((v) => {
      if (!m[v]) m[v] = { name: v, label: v };
    });
    return m;
  }, [variables, varsFaltantesJson, draft.subcriterios, draft.labels_indicadores, prefijo]);

  // Variables disponibles para arrastrar = las que usan listas marcadas
  // en step 2, que aún no están asignadas a ningún bloque y no son fuente
  // de un subcriterio (porque ya viajan combinadas).
  const listasActivas = new Set(draft.listas_objetivo);
  const asignadas = new Set(
    draft.subindices.flatMap((b) =>
      b.vars.flatMap((v) => {
        const { conPrefijo, sinPrefijo } = variantesNombre(v, prefijo);
        return [conPrefijo, sinPrefijo];
      }),
    ),
  );
  // Vars que están dentro de algún subcriterio promediado: se ocultan
  // del pool — viajan al bloque dentro del indicador combinado.
  const fuentesDeSubcriterios = new Set(
    draft.subcriterios.flatMap((sc) =>
      sc.fuente.flatMap((f) => {
        const { conPrefijo, sinPrefijo } = variantesNombre(f, prefijo);
        return [conPrefijo, sinPrefijo];
      }),
    ),
  );
  const candidatasRaw = (variables ?? []).filter(
    (v) =>
      v.tipo === "select_one" &&
      listasActivas.has(v.list_name) &&
      !asignadas.has(v.name) &&
      !fuentesDeSubcriterios.has(v.name),
  );
  // Pool para combinar: TODAS las vars que usan listas activas (incluso
  // si ya están en subcriterios — el panel de combinar las maneja con
  // exclusión local). Para drag, solo las realmente disponibles.
  const varsAsignablesPool = (variables ?? [])
    .filter((v) => v.tipo === "select_one" && listasActivas.has(v.list_name))
    .map((v) => v.name);

  // Subcriterios "disponibles" = los que aún no están en ningún bloque.
  const subcriteriosCandidatos = draft.subcriterios.filter((sc) => {
    return !asignadas.has(sc.nombre) && !asignadas.has(stripPrefijo(sc.nombre, prefijo));
  });

  // Set de nombres de subcriterios (con y sin prefijo) para que las pills
  // dentro de bloques se pinten con variant esCombinado.
  const varsCombinadasSet = new Set(
    draft.subcriterios.flatMap((sc) => {
      const { conPrefijo, sinPrefijo } = variantesNombre(sc.nombre, prefijo);
      return [conPrefijo, sinPrefijo];
    }),
  );

  const faltantesSet = new Set(varsFaltantesJson);

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const activeData = active.data.current as { kind: string; name: string } | undefined;
    const overData = over.data.current as { kind: string; nombre: string } | undefined;
    if (!activeData || activeData.kind !== "variable") return;
    if (!overData || overData.kind !== "bloque") return;
    asignarVarABloque(activeData.name, overData.nombre);
  }

  function agregarBloque() {
    const idx = draft.subindices.length + 1;
    const nombre = `bloque_${idx}`;
    setBloques([
      ...draft.subindices,
      { nombre, etiqueta: "", vars: [] },
    ]);
    // Auto-focus al input del nuevo bloque para que el usuario nombre
    // el bloque inmediatamente — sin tener que descubrir que es editable.
    setBloqueAFocus(nombre);
    window.setTimeout(() => setBloqueAFocus(null), 100);
  }

  async function sugerirDesdeInstrumento() {
    setBusySugerir(true);
    setSugeridos(null);
    try {
      const r = await apiAnaliticaDimensionesSugerir();
      // Mergear con bloques actuales: si un bloque sugerido tiene el
      // mismo nombre que uno existente, NO sobrescribimos (preservamos
      // ediciones del usuario). Solo agregamos los nuevos.
      const existentes = new Set(draft.subindices.map((b) => b.nombre));
      const nuevos = r.bloques.filter((b) => !existentes.has(b.nombre));
      setBloques([...draft.subindices, ...nuevos]);
      setSugeridos(nuevos.length);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusySugerir(false);
    }
  }

  function eliminarBloque(nombre: string) {
    setBloques(draft.subindices.filter((b) => b.nombre !== nombre));
  }

  function renombrarBloque(nombre: string, etiqueta: string) {
    setBloques(draft.subindices.map((b) => (b.nombre === nombre ? { ...b, etiqueta } : b)));
  }

  const disponibles = candidatasRaw.length + subcriteriosCandidatos.length;

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="dimensiones-wizard-paso" data-columnas="2">
        <PanelDeMesa
          zona="asistente-preguntas"
          titulo="Preguntas sin bloque"
          icono={<ListChecks size={16} aria-hidden="true" />}
          conteo={variables ? disponibles : undefined}
          ocupado={!variables && !error}
        >
          {!variables && !error ? <LoadingBlock label="Leyendo las preguntas del instrumento" /> : null}
          {error && !variables ? (
            <div className="dimensiones-asistente-cuerpo">
              <ErrorBlock label="No se pudieron leer las preguntas" detail={error} />
            </div>
          ) : null}
          {variables ? (
            <div className="dimensiones-asistente-cuerpo">
              <CombinarVarsPanel variables={variables} varsAsignablesPool={varsAsignablesPool} />
              {disponibles === 0 ? (
                <SinPreguntas
                  hayListasActivas={listasActivas.size > 0}
                  hayVarsAsignadas={asignadas.size > 0}
                  hayVariablesEnInstrumento={variables.length > 0}
                  onVolverAListas={() => onIrA(2)}
                />
              ) : (
                <div className="dimensiones-preguntas-sueltas" aria-label="Preguntas sin bloque" role="group">
                  {/* Los indicadores combinados primero: son los que se arman aquí mismo. */}
                  {subcriteriosCandidatos.map((sc) => (
                    <VariablePill
                      key={sc.nombre}
                      meta={{
                        name: sc.nombre,
                        label:
                          draft.labels_indicadores[sc.nombre] ??
                          draft.labels_indicadores[stripPrefijo(sc.nombre, prefijo)] ??
                          sc.etiqueta ??
                          stripPrefijo(sc.nombre, prefijo),
                        seccion: "indicador combinado",
                      }}
                      esCombinado
                      prefijo={prefijo}
                      fresh={!!freshVars[sc.nombre]}
                      editableLabel
                      onLabelChange={(next) => setLabelIndicador(sc.nombre, next)}
                    />
                  ))}
                  {candidatasRaw.map((v) => (
                    <VariablePill
                      key={v.name}
                      meta={{
                        name: v.name,
                        label: draft.labels_indicadores[`${prefijo}${v.name}`] ?? draft.labels_indicadores[v.name] ?? v.label,
                        seccion: v.list_name,
                      }}
                      prefijo={prefijo}
                      fresh={!!freshVars[v.name]}
                      editableLabel
                      onLabelChange={(next) => setLabelIndicador(v.name, next)}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </PanelDeMesa>

        <PanelDeMesa
          zona="asistente-bloques"
          titulo="Bloques"
          icono={<Layers size={16} aria-hidden="true" />}
          conteo={draft.subindices.length}
          acciones={(
            <>
              <PulsoButton variant="secondary" size="sm" onClick={() => void sugerirDesdeInstrumento()} disabled={busySugerir}>
                <IconAI size={14} aria-hidden="true" /> {busySugerir ? "Sugiriendo" : "Sugerir bloques"}
              </PulsoButton>
              <PulsoButton variant="secondary" size="sm" onClick={agregarBloque}>
                <Plus size={14} aria-hidden="true" /> Agregar bloque
              </PulsoButton>
            </>
          )}
        >
          <div className="dimensiones-asistente-cuerpo">
            {error && variables ? <ErrorBlock label="No se pudieron sugerir bloques" detail={error} /> : null}
            {sugeridos === 0 ? (
              <Alert kind="info">Los grupos del instrumento no dan bloques nuevos.</Alert>
            ) : null}
            {draft.subindices.length === 0 ? (
              <EstadoVacio
                tamano="normal"
                icono={<Layers size={18} />}
                titulo="Sin bloques"
                descripcion="Agrega un bloque y arrastra hacia él las preguntas de la izquierda."
              />
            ) : (
              <ul
                className="dimensiones-bloques"
                aria-label="Bloques"
                data-qa-geometry-group="analitica/dimensiones-bloques"
                data-qa-geometry-contract="intrinsic"
              >
                {draft.subindices.map((b, i) => (
                  <li key={b.nombre} className="dimensiones-entra" data-orden={ordenDeEntrada(i)}>
                    <BloqueCard
                      nombre={b.nombre}
                      etiqueta={b.etiqueta}
                      vars={b.vars}
                      varsMeta={varsMeta}
                      fresh={!!freshBloques[b.nombre]}
                      varsFaltantes={faltantesSet}
                      autoFocusEtiqueta={bloqueAFocus === b.nombre}
                      prefijo={prefijo}
                      varsCombinadas={varsCombinadasSet}
                      onRenameEtiqueta={(nuevo) => renombrarBloque(b.nombre, nuevo)}
                      onDelete={() => eliminarBloque(b.nombre)}
                      onRemoveVar={desasignarVar}
                      onLabelVarChange={setLabelIndicador}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </PanelDeMesa>
      </div>
    </DndContext>
  );
}

/** El vacío de la columna de preguntas, según la causa. */
function SinPreguntas({ hayListasActivas, hayVarsAsignadas, hayVariablesEnInstrumento, onVolverAListas }: {
  hayListasActivas: boolean;
  hayVarsAsignadas: boolean;
  hayVariablesEnInstrumento: boolean;
  onVolverAListas: () => void;
}) {
  if (hayVarsAsignadas && hayListasActivas) {
    return <EstadoVacio icono={<ListChecks size={16} />} titulo="Todas las preguntas están en un bloque" />;
  }
  if (!hayListasActivas) {
    return (
      <EstadoVacio
        icono={<ListChecks size={16} />}
        titulo="Sin listas activas"
        descripcion="Las preguntas salen de las listas activas del paso Listas."
        accion={<PulsoButton variant="secondary" size="sm" onClick={onVolverAListas}>Volver a Listas</PulsoButton>}
      />
    );
  }
  if (!hayVariablesEnInstrumento) {
    return (
      <EstadoVacio
        icono={<ListChecks size={16} />}
        titulo="Sin preguntas en el instrumento"
        descripcion="El proyecto no tiene un instrumento cargado en Carga."
      />
    );
  }
  return (
    <EstadoVacio
      icono={<ListChecks size={16} />}
      titulo="Sin preguntas de opción única"
      descripcion="Las listas activas no tienen preguntas de opción única."
      accion={<PulsoButton variant="secondary" size="sm" onClick={onVolverAListas}>Volver a Listas</PulsoButton>}
    />
  );
}
