/**
 * Botón secundario "Partir de los criterios de un estudio anterior": precarga el
 * BORRADOR de la suite con la selección canónica de ese estudio. Desde el
 * 09-12-2026 (P4 de la evaluación, aprobada por Gonzalo) el rótulo no nombra un
 * estudio concreto y el botón solo aparece cuando la base reconoce alguna de esas
 * categorías: en una base que no las tiene precargar no filtraba nada. Antes
 * de aplicar muestra la mini-lista de lo que va a precargar y, si el borrador
 * tiene cambios sin confirmar, lo advierte y pide confirmación explícita.
 * Control explícito y explicado: nada se confirma ni se aplica al marco desde
 * aquí — cada variable conserva su flujo confirmar/descartar (ADR 0035).
 */
import { useId, useMemo, useState } from "react";
import { Sparkles, TriangleAlert } from "../../../../vendor/lucide-react";
import type { CriteriosCatalogo, CriteriosSeleccionMarco } from "../../../../api/client";
import { planPresetCanonico, type PresetCanonicoPlan } from "./presetCanonicoModel";

export function PresetCanonicoButton({
  catalogo,
  seleccion,
  borradoresSinConfirmar,
  onPrecargar,
}: {
  catalogo: CriteriosCatalogo;
  /** Selección CONFIRMADA vigente (base sobre la que se calcula el plan). */
  seleccion: CriteriosSeleccionMarco;
  /** Nº de variables con ediciones sin confirmar (la precarga las pisaría). */
  borradoresSinConfirmar: number;
  onPrecargar: (plan: PresetCanonicoPlan) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const panelId = useId();
  const plan = useMemo(() => planPresetCanonico(catalogo, seleccion), [catalogo, seleccion]);
  const restrictivos = plan.items.filter((item) => item.restringe);
  const sinCambios = plan.pendientes.length === 0;

  // Sin categorías que reconozca, la precarga no filtra nada: el botón no se ofrece.
  if (restrictivos.length === 0) return null;

  function aplicar() {
    onPrecargar(plan);
    setAbierto(false);
  }

  return (
    <div className="cmv2-crit-preset">
      <button
        type="button"
        className="cmv2-crit-preset-btn"
        aria-expanded={abierto}
        aria-controls={panelId}
        onClick={() => setAbierto((v) => !v)}
        title="Precarga el borrador con los criterios de inclusión de un estudio anterior; confirmas cada variable después"
      >
        <Sparkles size={14} aria-hidden="true" />
        Partir de los criterios de un estudio anterior
      </button>
      {abierto ? (
        // Un panel que se despliega EN LÍNEA (disclosure), no un diálogo: no atrapa
        // el foco ni flota. Antes se declaraba diálogo y le prometía al lector de
        // pantalla un modal que no existía (L1).
        <div id={panelId} className="cmv2-crit-preset-panel" role="region" aria-label="Precargar los criterios de un estudio anterior">
          <strong className="cmv2-crit-preset-title">Esto se precarga en el borrador</strong>
          <p className="cmv2-crit-preset-copy">
            Los criterios de inclusión que se acordaron en un estudio anterior con cursos-horario
            (excluir seminarios, tesis, asesorías, investigación, prácticas supervisadas y actividades
            artísticas). Son un punto de partida de otro estudio, no una regla de este: solo cambia el
            borrador, y confirmas cada variable y recalculas el marco cuando decidas.
          </p>
          <ul className="cmv2-crit-preset-list">
            {restrictivos.map((item) => (
              <li key={item.variableId}>
                <strong>{item.label}</strong>, {item.detalle}
              </li>
            ))}
          </ul>
          {restrictivos.length < plan.items.length ? (
            <p className="cmv2-crit-preset-foot">
              Las demás variables quedan con todas sus categorías (no filtran).
            </p>
          ) : null}
          {borradoresSinConfirmar > 0 ? (
            <p className="cmv2-crit-preset-warn" role="alert">
              <TriangleAlert size={13} aria-hidden="true" />
              Tienes {borradoresSinConfirmar}{" "}
              {borradoresSinConfirmar === 1 ? "variable con cambios sin confirmar" : "variables con cambios sin confirmar"}:
              precargar el preset reemplaza esos borradores.
            </p>
          ) : null}
          {sinCambios ? (
            <p className="cmv2-crit-preset-foot">
              Lo confirmado ya coincide con el preset: precargar no deja nada pendiente.
            </p>
          ) : null}
          <div className="cmv2-crit-preset-actions">
            <button type="button" className="cmv2-crit-preset-cancel" onClick={() => setAbierto(false)}>
              Cancelar
            </button>
            <button type="button" className="cmv2-crit-preset-apply" onClick={aplicar}>
              Precargar borrador
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
