// Seguimiento › Aulas fuera de la muestra (ADR 0161; antes en Cursos-horario): el panel de las aulas fuera de la muestra. Dice cuántas hay,
// abre el diálogo para agregar y deja quitar las que se agregaron por error.

import { useState } from "react";

import { apiQuitarAulaFueraDeMuestra } from "../../../api/aulasFueraDeMuestra";
import type { CollectionStatePayload, CollectionUnit } from "../../../api/recopiladores";
import { mensajeDeError } from "../../../components/errorPresentation";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { ListPlus, Plus, Trash2 } from "../../../vendor/lucide-react";
import { codigoOperativoDe } from "../codigoOperativo";
import { DialogoAgregarAulas } from "./DialogoAgregarAulas";
import { conteoDeAulas, PANEL_AGREGAR_AULAS } from "./fueraDeMuestra";
import "./fueraDeMuestra.css";

type Props = {
  payload: CollectionStatePayload | null;
  aulas: readonly CollectionUnit[];
  onState: (payload: CollectionStatePayload) => void;
};

function texto(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export function AulasFueraDeMuestraPanel({ payload, aulas, onState }: Props) {
  const panel = usePanelDireccionable(PANEL_AGREGAR_AULAS);
  const [aviso, setAviso] = useState("");
  const [quitando, setQuitando] = useState("");
  const [error, setError] = useState("");
  const revision = payload?.state_revision ?? 0;
  const conAccesos = Boolean(payload?.state.deployment?.bindings?.length);

  const quitar = async (unit: CollectionUnit) => {
    setQuitando(unit.unit_id);
    setError("");
    setAviso("");
    try {
      onState(await apiQuitarAulaFueraDeMuestra(revision, unit.unit_id));
    } catch (cause) {
      setError(mensajeDeError(cause, "No se pudo quitar el aula."));
    } finally {
      setQuitando("");
    }
  };

  return (
    <Panel
      className="rec-fm-panel"
      eyebrow="Fuera de la muestra"
      title={<><ListPlus size={18} aria-hidden /> {aulas.length ? conteoDeAulas(aulas.length) : "Aulas agregadas a mano"}</>}
      actions={(
        <PulsoButton variant="secondary" size="sm" onClick={panel.abrir}>
          <Plus size={14} aria-hidden /> Agregar aulas
        </PulsoButton>
      )}
    >
      <p className="rec-fm-lectura">
        {aulas.length
          ? "Tienen enlace y ficha con QR como las demás. Monitoreo las cuenta aparte: no suman al avance ni a las metas del diseño."
          : "Para un aula que no salió de la selección, como la lista de un ciclo que entrega el cliente. Recibe enlace y ficha con QR, y Monitoreo la cuenta aparte del diseño."}
      </p>
      {aviso ? <p className="rec-fm-aviso" role="status">{aviso}</p> : null}
      {error ? <p className="rec-inline-error" role="alert">{error}</p> : null}
      {aulas.length ? (
        <ul className="rec-fm-lista-aulas">
          {aulas.map((u) => {
            const curso = texto(u.dimensions?.course_name);
            const ciclo = texto(u.dimensions?.cycle);
            const codigo = codigoOperativoDe(u) || u.label;
            return (
              <li key={u.unit_id}>
                <span className="rec-fm-aula">
                  <strong>{codigo}</strong>
                  <small>{[curso, ciclo ? `ciclo ${ciclo}` : ""].filter(Boolean).join(", ") || "Sin curso"}</small>
                </span>
                <PulsoButton
                  variant="icon"
                  size="sm"
                  aria-label={`Quitar ${codigo}`}
                  title={`Quitar ${codigo}`}
                  disabled={Boolean(quitando)}
                  onClick={() => { void quitar(u); }}
                >
                  <Trash2 size={14} aria-hidden />
                </PulsoButton>
              </li>
            );
          })}
        </ul>
      ) : null}
      <DialogoAgregarAulas panel={panel} revision={revision} conAccesos={conAccesos} onState={onState} onAviso={setAviso} />
    </Panel>
  );
}
