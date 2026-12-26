import { PulsoSelect } from "../../../../components/PulsoSelect";
import { fechaDia } from "../../../../lib/formatoFecha";
import { FUENTE_DEL_MOMENTO, type CitaDelCaso } from "../rellamadas/agenda";
import { ETIQUETA_DE_FRANJA, franjasElegibles, type Franja, type Momento } from "../rellamadas/momentoDeRellamada";

const SEGUN_LA_HOJA = "hoja";

/** "sáb 21 nov, desde las 18:00". */
function momentoEscrito(momento: Momento): string {
  const hora = momento.hora == null ? "" : `desde las ${String(momento.hora).padStart(2, "0")}:00`;
  return [momento.fecha ? fechaDia(momento.fecha) : "", hora].filter(Boolean).join(", ");
}

/** El momento de rellamada del caso: la franja se cambia aquí y la hoja no se toca. */
export function RellamadaDelCaso({ cita, ahora, onCambiar, error }: {
  cita: CitaDelCaso | null;
  ahora: Date;
  onCambiar: (franja: Franja | null) => void;
  error: string | null;
}) {
  const franja = cita?.franja ?? "sin";
  const opciones = franjasElegibles(ahora);
  if (!opciones.includes(franja)) opciones.unshift(franja);
  return (
    <section className="mon-cola-ficha-bloque">
      <span className="mon-cola-antetitulo">Rellamada</span>
      <PulsoSelect
        size="sm"
        ariaLabel="Momento de la rellamada"
        value={franja}
        onValueChange={(valor) => onCambiar(valor === SEGUN_LA_HOJA ? null : valor as Franja)}
        options={[
          ...opciones.map((id) => ({ value: id, label: ETIQUETA_DE_FRANJA[id] })),
          ...(cita?.origen === "app" ? [{ value: SEGUN_LA_HOJA, label: "Según la hoja" }] : []),
        ]}
      />
      {cita?.momento || cita?.origen ? (
        <dl>
          {cita.momento ? <div className="mon-cola-dato"><dt>Momento</dt><dd>{momentoEscrito(cita.momento)}</dd></div> : null}
          {cita.origen ? <div className="mon-cola-dato"><dt>Origen del dato</dt><dd>{FUENTE_DEL_MOMENTO[cita.origen]}</dd></div> : null}
        </dl>
      ) : null}
      {error ? <p className="mon-cola-rellamada-error" role="alert">{error}</p> : null}
    </section>
  );
}
