// La encuesta de una campaña: con Kobo, la del enlace personal, que se cambia en Contactos; con SurveyMonkey se elige aquí.

import type { CampanaSeguimiento } from "../../../api/mailSeguimiento";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { useSeguimientoStore } from "./store";

const SIN_ENCUESTA = "__sin_encuesta__";

export function EncuestaDeLaCampana({ campana: c, rotulo, ocupado, onEncuesta }: {
  campana: CampanaSeguimiento;
  rotulo: string;
  ocupado: boolean;
  onEncuesta: (surveyId: string) => void;
}) {
  const encuestas = useSeguimientoStore((s) => s.opciones)?.surveymonkey.surveys ?? [];
  if (c.plataforma === "kobo") {
    const nombre = c.encuesta_nombre || c.encuesta || "Sin formulario";
    return (
      <span className="rec-seg-encuesta-kobo" title={`${nombre}. Se cambia en Contactos › Enlace personal`}>
        <span className="rec-seg-encuesta-kobo-plataforma">Kobo</span>
        <span className="rec-seg-encuesta-kobo-nombre">{nombre}</span>
      </span>
    );
  }
  return (
    <PulsoSelect
      size="sm"
      ariaLabel={rotulo}
      value={c.encuesta || SIN_ENCUESTA}
      disabled={ocupado}
      options={[
        { value: SIN_ENCUESTA, label: "Sin encuesta" },
        // La guardada aunque la cuenta conectada ya no la liste: no se pierde en silencio.
        ...(c.encuesta && !encuestas.some((s) => s.id === c.encuesta) ? [{ value: c.encuesta, label: `Encuesta ${c.encuesta}` }] : []),
        ...encuestas.map((s) => ({ value: s.id, label: s.title })),
      ]}
      onValueChange={(v) => onEncuesta(v === SIN_ENCUESTA ? "" : v)}
    />
  );
}
