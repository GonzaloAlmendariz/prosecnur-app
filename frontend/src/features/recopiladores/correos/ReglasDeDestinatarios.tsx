// Material de campo > Correo > Origen > Reglas (ADR 0155 §5, prototipo v42 `correo.origen.reglas`).
//
// Quién recibe y quién no, además de lo que dice la lista importada. Cada regla dice si se aplica y de dónde sale:
//   - Fuera del envío: las filas sin correo, con correo inválido o repetido (la partición de Contactos, ADR 0112);
//   - Prueba de horario: la de Seguimiento › Prueba de horarios (sorteo con semilla por persona);
//   - No contactar: las bajas y los rebotes, que Mailchimp nunca envía;
//   - Siempre reciben y Grupo de control: decididos en el ADR 0155 §5 y todavía sin motor; se dice, no se finge.
//
// Contrato de Superficie: C1, el panel declara su grupo intrínseco y cada regla es un miembro; C3, sin lista importada
// la tabla de exclusiones cede a su vacío con causa; C5, ninguna cifra sin fuente.

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiMailContactos, type ResumenDeContactos } from "../../../api/mailContactos";
import { apiSeguimiento, type HorarioSeguimiento } from "../../../api/mailSeguimiento";
import { EstadoChip } from "../../../components/EstadoChip";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";
import { ListChecks } from "../../../vendor/lucide-react";
import { fechaDelHito } from "./AprobacionDelCliente";
import "./reglasDeDestinatarios.css";

type Datos = { resumen: ResumenDeContactos | null; cargados: boolean; horario: HorarioSeguimiento | null; falla: string | null };

type Props = {
  campaignId: string;
  hrefContactos: string;
  hrefHorarios: string;
  onListo?: (listo: boolean) => void;
};

type FilaDeExclusion = { id: string; motivo: string; personas: number };

const COLUMNAS: PulsoTableColumna<FilaDeExclusion>[] = [
  { id: "motivo", encabezado: "Motivo", ancho: 320, celda: (f) => f.motivo, valor: (f) => f.motivo },
  { id: "personas", encabezado: "Filas", ancho: 110, tipo: "cifra", celda: (f) => formatoConteo(f.personas), valor: (f) => f.personas },
];

export function ReglasDeDestinatarios({ campaignId, hrefContactos, hrefHorarios, onListo }: Props) {
  const navigate = useNavigate();
  const [datos, setDatos] = useState<Datos | null>(null);

  const leer = useCallback(async () => {
    const [contactos, seguimiento] = await Promise.allSettled([apiMailContactos({ campaignId, perPage: 1 }), apiSeguimiento()]);
    setDatos({
      resumen: contactos.status === "fulfilled" ? contactos.value.resumen : null,
      cargados: contactos.status === "fulfilled" && contactos.value.cargados,
      horario: seguimiento.status === "fulfilled" ? seguimiento.value.horario : null,
      falla: contactos.status === "rejected" ? (contactos.reason instanceof Error ? contactos.reason.message : "No se pudieron leer los contactos.") : null,
    });
  }, [campaignId]);
  useEffect(() => { void leer(); }, [leer]);
  useEffect(() => { onListo?.(datos !== null); }, [datos, onListo]);
  useEffect(() => () => onListo?.(false), [onListo]);

  if (!datos) return <p className="rec-reg-nota" role="status">Leyendo las reglas</p>;
  const r = datos.resumen;
  const filas: FilaDeExclusion[] = r ? [
    { id: "sin_correo", motivo: "Sin correo", personas: r.sin_correo },
    { id: "correo_invalido", motivo: "Correo inválido", personas: r.correo_invalido },
    { id: "repetidos", motivo: "Correo repetido en otra fila de la lista", personas: r.repetidos },
  ] : [];
  const h = datos.horario;
  const enHorario = Boolean(h && h.campanas.includes(campaignId));

  return (
    <Panel
      className="rec-reg"
      title={<><ListChecks size={16} aria-hidden /> Reglas de destinatarios</>}
      data-qa-geometry-group="material-campo/correo/origen/reglas"
      data-qa-geometry-contract="intrinsic"
    >
      <section className="rec-reg-regla" data-qa-geometry-member aria-labelledby="rec-reg-fuera">
        <div className="rec-reg-cabeza">
          <h4 id="rec-reg-fuera">Fuera del envío</h4>
          {datos.cargados && r ? <EstadoChip label={`Reciben la invitación: ${formatoConteoDe(r.efectivos, "persona")}`} tone="success" /> : <EstadoChip label="Sin lista" tone="neutral" />}
        </div>
        {datos.cargados && r ? (
          <PulsoTable ariaLabel="Filas de la lista que quedan fuera del envío" densidad="compacta" columnas={COLUMNAS} filas={filas} idDeFila={(f) => f.id} />
        ) : (
          <p className="rec-reg-nota">
            {datos.falla ?? "La campaña no tiene lista de contactos: las exclusiones se cuentan al importarla."}{" "}
            <PulsoButton variant="link" size="sm" onClick={() => navigate(hrefContactos)}>Abrir Contactos</PulsoButton>
          </p>
        )}
      </section>

      <section className="rec-reg-regla" data-qa-geometry-member aria-labelledby="rec-reg-horario">
        <div className="rec-reg-cabeza">
          <h4 id="rec-reg-horario">Prueba de horario</h4>
          <EstadoChip label={enHorario ? "Aplicada en esta campaña" : "No aplicada"} tone={enHorario ? "success" : "neutral"} />
        </div>
        <p className="rec-reg-nota">
          {enHorario && h
            ? `Mitad de la campaña recibe en un horario y mitad en el otro, sorteado por persona${h.semilla !== null ? ` con la semilla ${h.semilla}` : ""}${h.sorteado_en ? `; sorteo del ${fechaDelHito(h.sorteado_en.slice(0, 16))}` : ", todavía sin sorteo"}.`
            : "Mitad de cada público recibe en la mañana y mitad en la tarde, sorteado por persona y con semilla. Se activa por campaña."}{" "}
          <PulsoButton variant="link" size="sm" onClick={() => navigate(hrefHorarios)}>Abrir Prueba de horarios</PulsoButton>
        </p>
      </section>

      <section className="rec-reg-regla" data-qa-geometry-member aria-labelledby="rec-reg-baja">
        <div className="rec-reg-cabeza">
          <h4 id="rec-reg-baja">No contactar</h4>
          <EstadoChip label="La aplica Mailchimp" tone="neutral" />
        </div>
        <p className="rec-reg-nota">Las bajas de la audiencia y los correos que rebotan no reciben: Mailchimp no les envía, aunque estén en la lista.</p>
      </section>

      <section className="rec-reg-regla" data-qa-geometry-member aria-labelledby="rec-reg-pendientes">
        <div className="rec-reg-cabeza">
          <h4 id="rec-reg-pendientes">Siempre reciben y grupo de control</h4>
          <EstadoChip label="Todavía no se aplican" tone="warn" />
        </div>
        <p className="rec-reg-nota">
          Quienes reciben todos los envíos aunque hayan respondido, y la parte sorteada que no recibe nada para comparar,
          todavía no tienen motor en la app: hoy se arman fuera de ella.
        </p>
      </section>
    </Panel>
  );
}
