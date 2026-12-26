// La lista de la campaña frente a quienes recibirían el envío en Mailchimp: las tres cifras y, solo si no coinciden, los
// motivos. Corregir cambia etiquetas en Mailchimp, siempre por decisión de la persona, y se puede deshacer.

import { useState } from "react";

import type { DestinatariosDelEnvio } from "../../../../api/mailchimpBorradores";
import { EstadoChip } from "../../../../components/EstadoChip";
import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteo, formatoConteoDe } from "../../../../lib/formatoNumero";
import { filasDeMotivos, hayDiferencia, personasDe } from "./modeloBorrador";

type Props = {
  datos: DestinatariosDelEnvio;
  ocupado: boolean;
  /** Rótulo del paso que sigue: "crear el borrador" o "reemplazar el borrador"; vacío si solo se consulta. */
  siguiente: string;
  onCorregir: () => void;
  onContinuar: () => void;
  onDeshacer: () => void;
  onCerrar: () => void;
};

export function ComparacionDeDestinatarios({ datos, ocupado, siguiente, onCorregir, onContinuar, onDeshacer, onCerrar }: Props) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const deMas = personasDe(datos.de_mas);
  const difiere = hayDiferencia(datos);
  const filas = filasDeMotivos(datos);
  const chip = deMas > 0
    ? { label: `${formatoConteoDe(deMas, "persona")} de más`, tone: "danger" as const }
    : difiere ? { label: `${formatoConteoDe(personasDe(datos.de_menos), "persona")} de menos`, tone: "warn" as const }
      : { label: "Coinciden", tone: "success" as const };
  return (
    <section className="rec-dest" aria-label="Comparación de destinatarios">
      <header className="rec-dest-cabeza">
        <h5>Comparación de destinatarios</h5>
        <EstadoChip {...chip} />
      </header>
      <dl className="rec-dest-cifras">
        <div><dt>Lista del envío</dt><dd>{formatoConteo(datos.lista)}</dd></div>
        <div className={deMas > 0 ? "is-difiere" : undefined}><dt>Recibirían en Mailchimp</dt><dd>{formatoConteo(datos.reciben)}</dd></div>
        <div><dt>Coinciden</dt><dd>{formatoConteo(datos.coinciden)}</dd></div>
      </dl>
      {filas.length ? (
        <ul className="rec-dest-motivos">
          {filas.map((f) => (
            <li key={`${f.id}-${String(f.recibirian)}`}>
              <div className="rec-dest-motivo">
                <b>{f.motivo}</b>
                <span className="rec-dest-num">{formatoConteo(f.personas)}</span>
                <span>{f.recibirian ? "Recibirían el correo" : "No lo recibirían"}</span>
                <span className="rec-dest-correccion">{f.correccion}</span>
                <PulsoButton variant="link" size="sm" aria-expanded={abierto === f.id} onClick={() => setAbierto(abierto === f.id ? null : f.id)}>
                  {abierto === f.id ? "Ocultar" : "Correos"}
                </PulsoButton>
              </div>
              {abierto === f.id ? (
                <div className="rec-dest-correos">
                  <ul>{f.correos.map((c) => <li key={c}>{c}</li>)}</ul>
                  {f.personas > f.correos.length ? <p className="rec-ruta-nota">Primeros {formatoConteo(f.correos.length)} de {formatoConteo(f.personas)}.</p> : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {deMas > 0 ? <p className="rec-ruta-nota">Al corregir, siguen como contactos de la audiencia y dejan de recibir este envío.</p> : null}
      <div className="rec-ruta-acciones rec-dest-acciones">
        {datos.deshacer ? (
          <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={onDeshacer}>
            {`Deshacer la corrección de ${formatoConteoDe(datos.deshacer.personas, "persona")}`}
          </PulsoButton>
        ) : null}
        <PulsoButton variant="ghost" size="sm" disabled={ocupado} onClick={onCerrar}>{siguiente ? "Cancelar" : "Cerrar"}</PulsoButton>
        {siguiente && difiere ? (
          <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={onContinuar}>{`${siguiente} sin corregir`}</PulsoButton>
        ) : null}
        {deMas > 0 ? (
          <PulsoButton variant="primary" size="sm" disabled={ocupado} onClick={onCorregir}>
            {siguiente ? `Corregir ${formatoConteo(deMas)} y ${siguiente.charAt(0).toLocaleLowerCase("es")}${siguiente.slice(1)}` : `Corregir ${formatoConteo(deMas)}`}
          </PulsoButton>
        ) : null}
      </div>
    </section>
  );
}
