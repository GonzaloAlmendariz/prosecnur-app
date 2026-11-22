/**
 * Grupo "Anotaciones" del panel de la lámina (prototipo aprobado, `recorridos.js`, `panel`;
 * capturas `22-v17-rec-anotaciones-editor`, `22-v17-rec2-w2-dato-filtro`): tres botones
 * para agregar una llamada, un corchete o una línea de referencia, y la lista de las que
 * tiene la lámina. Cada una dice a qué dato se ancla (por su opción, nunca por su rótulo),
 * tiene su comentario aparte y se borra. El texto del dato no se escribe: lo pone la lámina
 * con la cifra que el motor publica con el filtro del paso (W2).
 */

import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../../components/PulsoField";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { Trash2 } from "../../../../vendor/lucide-react";
import { CampoDeTexto } from "../editor/inspector/CampoDeTexto";
import { SeccionDelInspector } from "../editor/inspector/SeccionDelInspector";
import { TIPOS_ANOTACION, type Anotacion, type Paso, type Recorrido, type TipoAnotacion } from "../modelo/tipos";
import type { OpcionDeAncla } from "../vista/anclas";
import { anotacionNueva, cambiarAnotacion, quitarAnotacion } from "./accionesDeRecorridos";

export const NOMBRES_DE_ANOTACION: Readonly<Record<TipoAnotacion, string>> = {
  llamada: "Llamada",
  corchete: "Corchete",
  referencia: "Línea de referencia",
};

export type GrupoAnotacionesProps = {
  recorrido: Recorrido;
  paso: Paso;
  /** Lo que se puede anotar en cada lado de la lámina (en una sola, solo `a`). */
  opciones: { a: OpcionDeAncla[]; b: OpcionDeAncla[] };
};

/** El primer dato que todavía no tiene una anotación: la nueva no cae encima de otra (X3). */
function datoLibre(paso: Paso, opciones: readonly OpcionDeAncla[]): string | null {
  const usados = new Set(paso.anotaciones.map((a) => a.ancla));
  if (paso.enfasis && !usados.has(paso.enfasis) && opciones.some((o) => o.codigo === paso.enfasis)) return paso.enfasis;
  return opciones.find((o) => !usados.has(o.codigo))?.codigo ?? opciones[0]?.codigo ?? null;
}

export function GrupoAnotaciones({ recorrido, paso, opciones }: GrupoAnotacionesProps) {
  const comparacion = paso.maqueta === "comparacion";
  const sinDatos = !opciones.a.length && !opciones.b.length;
  const agregar = (tipo: TipoAnotacion) => {
    const lado = comparacion ? "a" : null;
    const lista = opciones.a;
    const ancla = datoLibre(paso, lista);
    if (!ancla) return;
    const i = lista.findIndex((o) => o.codigo === ancla);
    const hasta = tipo === "corchete" ? lista[i + 1]?.codigo ?? lista[Math.max(0, i - 1)]?.codigo ?? null : null;
    anotacionNueva(recorrido.id, paso.id, tipo, ancla, hasta, lado);
  };
  const cambiar = (a: Anotacion, cambios: Partial<Omit<Anotacion, "id">>) => cambiarAnotacion(recorrido.id, paso.id, a.id, cambios);
  return (
    <SeccionDelInspector titulo="Anotaciones" resumen={paso.anotaciones.length ? String(paso.anotaciones.length) : undefined}>
      <div className="tablero-rec-anot-botones" role="group" aria-label="Agregar una anotación">
        {TIPOS_ANOTACION.map((tipo) => (
          <PulsoButton key={tipo} variant="secondary" size="sm" disabled={sinDatos} onClick={() => agregar(tipo)}>
            {NOMBRES_DE_ANOTACION[tipo]}
          </PulsoButton>
        ))}
      </div>
      {sinDatos ? <p className="tablero-rec-panel-nota">Este gráfico no tiene filas ni áreas a las que anclar una anotación.</p> : null}
      {paso.anotaciones.length ? (
        <ul className="tablero-rec-anot-lista" data-qa-geometry-group="tablero/recorridos-anotaciones" data-qa-geometry-contract="intrinsic">
          {paso.anotaciones.map((a) => {
            const lista = a.lado === "b" ? opciones.b : opciones.a;
            const valores = lista.map((o) => ({ value: o.codigo, label: o.rotulo }));
            const conocido = lista.some((o) => o.codigo === a.ancla);
            return (
              <li key={a.id} className="tablero-rec-anot-item" data-qa-geometry-member>
                <div className="tablero-rec-anot-cab">
                  <small>{NOMBRES_DE_ANOTACION[a.tipo]}</small>
                  <PulsoButton variant="icon" size="sm" aria-label={`Borrar la ${NOMBRES_DE_ANOTACION[a.tipo].toLocaleLowerCase("es")}`} onClick={() => quitarAnotacion(recorrido.id, paso.id, a.id)}>
                    <Trash2 size={14} aria-hidden="true" />
                  </PulsoButton>
                </div>
                {comparacion ? (
                  <PulsoField label="Lado" group>
                    <GlidingRadioGroup
                      value={a.lado ?? "a"}
                      options={[["a", "Izquierda"], ["b", "Derecha"]] as const}
                      getOptionValue={(o) => o[0]}
                      onValueChange={(lado) => cambiar(a, { lado })}
                      className="tablero-insp-segmentado is-ancho"
                      aria-label="Lado de la comparación"
                    >
                      {(o) => <span>{o[1]}</span>}
                    </GlidingRadioGroup>
                  </PulsoField>
                ) : null}
                {a.tipo === "corchete" ? (
                  <PulsoFieldRow geometryGroup="tablero/recorridos-corchete" className="tablero-rec-lados">
                    <PulsoField label="Desde">
                      <PulsoSelect size="sm" value={conocido ? a.ancla : undefined} placeholder="Elige una opción" options={valores} onValueChange={(ancla) => cambiar(a, { ancla })} />
                    </PulsoField>
                    <PulsoField label="Hasta">
                      <PulsoSelect
                        size="sm"
                        value={a.ancla_fin && lista.some((o) => o.codigo === a.ancla_fin) ? a.ancla_fin : undefined}
                        placeholder="Elige una opción"
                        options={valores}
                        onValueChange={(ancla_fin) => cambiar(a, { ancla_fin })}
                      />
                    </PulsoField>
                  </PulsoFieldRow>
                ) : (
                  <PulsoField label="Dato">
                    <PulsoSelect size="sm" value={conocido ? a.ancla : undefined} placeholder="Elige una opción" options={valores} onValueChange={(ancla) => cambiar(a, { ancla, dx: 0, dy: 0 })} />
                  </PulsoField>
                )}
                <CampoDeTexto
                  key={`nota-${a.id}`}
                  rotulo={a.tipo === "corchete" ? "Texto del corchete" : "Comentario"}
                  valor={a.nota}
                  alCambiar={(nota) => cambiar(a, { nota: nota.slice(0, 280) })}
                />
              </li>
            );
          })}
        </ul>
      ) : null}
    </SeccionDelInspector>
  );
}
