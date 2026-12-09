// Material de campo > Correo > Origen > Reglas > Grupo de control (ADR 0155 §5, prototipo v42).
//
// Una parte sorteada del público que no recibe ningún envío, para comparar su tasa de respuesta con la del resto en
// Monitoreo > Correo. El sorteo lleva semilla y se puede repetir; cada persona conserva su grupo hasta que se pide
// volver a sortear. En Mailchimp, la carga de la audiencia marca al grupo con su etiqueta y cada borrador la excluye.

import { useId } from "react";

import { PORCENTAJES_DE_CONTROL, type CambioDeReglas, type ReglasDeCampana } from "../../../api/mailReglas";
import { EstadoChip } from "../../../components/EstadoChip";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";

type Props = {
  reglas: ReglasDeCampana;
  ocupado: boolean;
  onGuardar: (cambio: CambioDeReglas) => void;
  onSortear: (rehacer: boolean) => void;
};

const OPCIONES = PORCENTAJES_DE_CONTROL.map((p) => ({ value: String(p), label: `${p} %` }));

/** Fecha y hora local de un ISO UTC: "6.12.2026 a las 07:53". */
export function momentoDelSorteo(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()} a las ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** Estado del grupo en una línea: lo que falta, en orden. */
export function estadoDelGrupo(c: ReglasDeCampana["control"]): { label: string; tone: "success" | "warn" | "neutral" } {
  if (!c.activo) return { label: "No se aplica", tone: "neutral" };
  if (!c.sorteado_en) return { label: "Falta elegir el grupo", tone: "warn" };
  if (c.desfasado) return { label: "Elegir el grupo de nuevo", tone: "warn" };
  if (!c.etiquetado_en || c.etiquetado_en < c.sorteado_en) return { label: "Falta cargar la audiencia", tone: "warn" };
  return { label: "Marcado en Mailchimp", tone: "success" };
}

export function ReglaGrupoDeControl({ reglas, ocupado, onGuardar, onSortear }: Props) {
  const id = useId();
  const c = reglas.control;
  const sinLista = !reglas.contactos;
  const sorteado = Boolean(c.sorteado_en);
  const estado = estadoDelGrupo(c);

  return (
    <section className="rec-reg-regla" data-qa-geometry-member aria-labelledby={`${id}-t`}>
      <div className="rec-reg-cabeza">
        <h4 id={`${id}-t`}>Grupo de control</h4>
        <span className="rec-reg-acciones">
          {c.activo ? <EstadoChip label={estado.label} tone={estado.tone} /> : null}
          <PulsoSwitch
            size="sm"
            checked={c.activo}
            disabled={ocupado || sinLista}
            onCheckedChange={(v) => onGuardar({ control_activo: v })}
            ariaLabel="Aplicar el grupo de control"
          />
        </span>
      </div>
      <p className="rec-reg-nota">
        {sinLista
          ? "Se activa cuando la campaña tiene su lista de contactos."
          : "Una parte elegida al azar que no recibe ningún envío, para comparar su tasa de respuesta en Monitoreo. Sigue contando en el avance del público."}
      </p>
      {c.activo ? (
        <div className="rec-reg-cuerpo">
          <div className="rec-reg-acciones">
            <label className="rec-reg-campo es-fila" htmlFor={`${id}-p`}>
              <span>Porcentaje</span>
              <PulsoSelect
                id={`${id}-p`}
                size="sm"
                value={String(c.porcentaje)}
                options={OPCIONES}
                disabled={ocupado || sorteado}
                onValueChange={(v) => onGuardar({ porcentaje: Number(v) })}
              />
            </label>
            <span className="rec-reg-cifra">
              {sorteado
                ? `${formatoConteoDe(c.personas, "persona")} de ${formatoConteo(c.en_sorteo)}`
                : `${formatoConteoDe(c.previstas, "persona")} de ${formatoConteo(c.en_sorteo)}`}
            </span>
            <PulsoButton variant={sorteado ? "secondary" : "primary"} size="sm" disabled={ocupado || c.en_sorteo < 2} onClick={() => onSortear(sorteado)}>
              {sorteado ? "Elegir de nuevo" : "Elegir al azar"}
            </PulsoButton>
          </div>
          <p className="rec-reg-nota">
            {sorteado
              ? `Semilla ${c.semilla ?? ""}, elegido el ${momentoDelSorteo(c.sorteado_en)}: con la misma semilla sale el mismo grupo. En Mailchimp lleva la etiqueta "${c.etiqueta}".`
              : "Entran a la selección aleatoria las personas de la lista, sin las que siempre reciben. El porcentaje se fija al elegir."}
          </p>
          {estado.label === "Falta cargar la audiencia" ? (
            <p className="rec-reg-aviso" role="status">
              Los borradores de Mailchimp no se crean hasta volver a cargar la audiencia: así el grupo queda marcado y se excluye de cada envío.
            </p>
          ) : null}
          {c.desfasado ? (
            <p className="rec-reg-aviso" role="status">
              La lista o "Siempre reciben" cambiaron después del sorteo: hay personas del grupo que ya no están o que siempre reciben.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
