import { useEffect, useRef, useState } from "react";

import { ChipSeleccion } from "../../../../components/ChipSeleccion";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { Panel } from "../../../../components/Panel";
import { PanelDeMesa } from "../../../../components/procesamiento/PanelDeMesa";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { Layers, Plus, Sigma, Trash2 } from "../../../../vendor/lucide-react";
import { ordenDeEntrada } from "../entradaEscalonada";
import { useDimensionesWizardStore, type WizardStep } from "../store";

// Paso 4, índices. Cada índice tiene un nombre y los bloques que promedia, que se
// marcan con chips. "Índice general" agrega uno con todos los bloques. Sin índices,
// cada bloque queda como puntaje propio.

export function Step4_Indices({ onIrA }: { onIrA: (paso: WizardStep) => void }) {
  const draft = useDimensionesWizardStore((s) => s.draft);
  const setIndices = useDimensionesWizardStore((s) => s.setIndices);

  const bloques = draft.subindices;
  const [indiceAFocus, setIndiceAFocus] = useState<string | null>(null);

  function agregarIndice() {
    // El nombre interno no puede repetirse aunque se haya borrado uno del medio.
    const usados = new Set(draft.indices.map((i) => i.nombre));
    let n = draft.indices.length + 1;
    while (usados.has(`indice_${n}`)) n += 1;
    const nombre = `indice_${n}`;
    setIndices([...draft.indices, { nombre, etiqueta: "", subindices: [] }]);
    setIndiceAFocus(nombre);
  }

  function agregarGeneral() {
    if (draft.indices.some((i) => i.nombre === "indice_general")) return;
    setIndices([
      ...draft.indices,
      { nombre: "indice_general", etiqueta: "Índice general", subindices: bloques.map((b) => b.nombre) },
    ]);
  }

  function actualizar(i: number, patch: Partial<(typeof draft.indices)[number]>) {
    setIndices(draft.indices.map((idx, k) => (k === i ? { ...idx, ...patch } : idx)));
  }

  function alternarBloque(i: number, bloque: string, incluir: boolean) {
    const idx = draft.indices[i];
    actualizar(i, {
      subindices: incluir ? [...idx.subindices.filter((s) => s !== bloque), bloque] : idx.subindices.filter((s) => s !== bloque),
    });
  }

  const hayGeneral = draft.indices.some((i) => i.nombre === "indice_general");

  return (
    <div className="dimensiones-wizard-paso" data-columnas="1">
      <PanelDeMesa
        zona="asistente-indices"
        titulo="Índices"
        icono={<Sigma size={16} aria-hidden="true" />}
        conteo={draft.indices.length}
        acciones={bloques.length > 0 ? (
          <>
            <PulsoButton variant="secondary" size="sm" onClick={agregarGeneral} disabled={hayGeneral}>
              <Sigma size={14} aria-hidden="true" /> Índice general
            </PulsoButton>
            <PulsoButton variant="secondary" size="sm" onClick={agregarIndice}>
              <Plus size={14} aria-hidden="true" /> Agregar índice
            </PulsoButton>
          </>
        ) : undefined}
      >
        <div className="dimensiones-asistente-cuerpo">
          {bloques.length === 0 ? (
            <EstadoVacio
              tamano="normal"
              icono={<Layers size={18} />}
              titulo="Sin bloques"
              descripcion="Un índice promedia bloques; arma al menos uno en el paso Bloques."
              accion={<PulsoButton variant="secondary" onClick={() => onIrA(3)}>Volver a Bloques</PulsoButton>}
            />
          ) : draft.indices.length === 0 ? (
            <EstadoVacio
              tamano="normal"
              icono={<Sigma size={18} />}
              titulo="Sin índices"
              descripcion="Sin índices, cada bloque queda como puntaje propio."
            />
          ) : (
            <ul
              className="dimensiones-indices-editor"
              aria-label="Índices"
              data-qa-geometry-group="analitica/dimensiones-indices-editor"
              data-qa-geometry-contract="intrinsic"
            >
              {draft.indices.map((idx, i) => (
                <li key={idx.nombre} className="dimensiones-entra" data-orden={ordenDeEntrada(i)}>
                  <Panel className="dimensiones-indice-editor">
                    <div className="dimensiones-indice-editor-cabeza">
                      <NombreDelIndice
                        value={idx.etiqueta}
                        autoFocus={indiceAFocus === idx.nombre}
                        onChange={(v) => actualizar(i, { etiqueta: v })}
                      />
                      <span>{formatoConteo(idx.subindices.length)} de {formatoConteo(bloques.length)} bloques</span>
                      <PulsoButton
                        variant="icon"
                        intent="remove"
                        aria-label={`Eliminar el índice ${idx.etiqueta || "sin nombre"}`}
                        onClick={() => setIndices(draft.indices.filter((_, k) => k !== i))}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </PulsoButton>
                    </div>
                    <ul className="dimensiones-chips" aria-label="Bloques del índice">
                      {bloques.map((b) => (
                        <li key={b.nombre}>
                          <ChipSeleccion
                            etiqueta={b.etiqueta || b.nombre}
                            activo={idx.subindices.includes(b.nombre)}
                            onAlternar={(v) => alternarBloque(i, b.nombre, v)}
                          />
                        </li>
                      ))}
                    </ul>
                  </Panel>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PanelDeMesa>
    </div>
  );
}

/** El nombre del índice; uno recién agregado toma el foco para nombrarlo de inmediato. */
function NombreDelIndice({ value, autoFocus, onChange }: {
  value: string;
  autoFocus: boolean;
  onChange: (v: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) {
      ref.current?.focus();
      ref.current?.select();
    }
  }, [autoFocus]);
  return (
    <PulsoInput
      ref={ref}
      size="sm"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Nombre del índice"
      aria-label="Nombre del índice"
    />
  );
}
