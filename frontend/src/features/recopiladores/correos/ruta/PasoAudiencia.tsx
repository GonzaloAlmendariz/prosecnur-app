// Paso 2 de Envío por Mailchimp: la audiencia del estudio. Un estudio nuevo trae una población que no está en
// Mailchimp: se crea una audiencia desde aquí, o se elige una de la cuenta y el estudio queda separado por la
// etiqueta de su público. La audiencia es una para todas las campañas de correo del estudio.

import { useState } from "react";

import { apiGuardarConfigSeguimiento } from "../../../../api/mailSeguimiento";
import { apiCrearAudiencia, type EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { ListChecks, Loader2, Plus } from "../../../../vendor/lucide-react";
import { guardarAudienciaEnCampanas } from "../mailchimpPorApiModel";
import { CamposDelPie, usePie } from "./CamposDelPie";
import { useAccion } from "./useAccion";

type Modo = "crear" | "elegir";

type Props = { estado: EstadoDeLaRuta; onCambio: () => void };

export function PasoAudiencia({ estado, onCambio }: Props) {
  const opciones = estado.audiencia.opciones;
  const [modo, setModo] = useState<Modo>(estado.audiencia.list_id || opciones.length > 0 ? "elegir" : "crear");
  const [nombre, setNombre] = useState("");
  const pie = usePie(estado.remitente);
  const accion = useAccion();

  if (!estado.conexiones.mailchimp.conectado || estado.conexiones.mailchimp.error) {
    return <p className="rec-ruta-texto">Conecta Mailchimp en el paso 1 para ver las audiencias de la cuenta.</p>;
  }

  const elegir = (list_id: string) => void accion.correr(async () => {
    await apiGuardarConfigSeguimiento({ list_id });
    // El editor y la Lista de prueba leen la audiencia recordada de cada campaña.
    guardarAudienciaEnCampanas([estado.campaign_id], list_id);
    onCambio();
  }, "No se pudo guardar la audiencia.");

  const crear = () => void accion.correr(async () => {
    const a = await apiCrearAudiencia({ nombre: nombre.trim(), ...pie.valores });
    guardarAudienciaEnCampanas([estado.campaign_id], a.id);
    setNombre("");
    onCambio();
  }, "No se pudo crear la audiencia.");

  return (
    <div className="rec-ruta-bloque">
      <p className="rec-ruta-texto">
        Es la lista de Mailchimp a la que salen los correos del estudio, la misma para todas sus campañas. Cada
        campaña marca a sus contactos con la etiqueta de su público, así una audiencia compartida no mezcla estudios.
      </p>
      {/* Dos opciones en tarjeta, separadas y con la elegida marcada (Gonzalo 10-12: los dos botones se veían pegados
          y sin jerarquía). Son radios nativos: el fieldset las deshabilita mientras corre una acción. */}
      <fieldset className="rec-ruta-modo" disabled={accion.corriendo}>
        <legend className="rec-ruta-modo-leyenda">Audiencia nueva o existente</legend>
        <label className={`rec-ruta-modo-opcion${modo === "crear" ? " is-on" : ""}`}>
          <input type="radio" name="rec-ruta-modo" value="crear" checked={modo === "crear"} onChange={() => setModo("crear")} />
          <span className="rec-ruta-modo-icono" aria-hidden><Plus size={16} /></span>
          <span className="rec-ruta-modo-texto">
            <b>Crear una nueva</b>
            <span>Para un estudio cuya población aún no está en Mailchimp.</span>
          </span>
        </label>
        <label className={`rec-ruta-modo-opcion${modo === "elegir" ? " is-on" : ""}`}>
          <input type="radio" name="rec-ruta-modo" value="elegir" checked={modo === "elegir"} onChange={() => setModo("elegir")} />
          <span className="rec-ruta-modo-icono" aria-hidden><ListChecks size={16} /></span>
          <span className="rec-ruta-modo-texto">
            <b>Elegir una de la cuenta</b>
            <span>{opciones.length ? `La cuenta tiene ${formatoConteo(opciones.length)} ${opciones.length === 1 ? "audiencia" : "audiencias"}.` : "La cuenta no tiene audiencias todavía."}</span>
          </span>
        </label>
      </fieldset>

      {modo === "elegir" ? (
        <div className="rec-ruta-form">
          <PulsoField
            label="Audiencia de Mailchimp"
            hint={opciones.length ? undefined : "La cuenta no tiene audiencias: crea una nueva."}
          >
            <PulsoSelect
              value={estado.audiencia.existe === false ? undefined : estado.audiencia.list_id || undefined}
              placeholder="Elige la audiencia"
              disabled={accion.corriendo || !opciones.length}
              options={opciones.map((a) => ({
                value: a.id,
                label: `${a.name}${a.member_count != null ? ` (${formatoConteo(a.member_count)} ${a.member_count === 1 ? "contacto" : "contactos"})` : ""}`,
              }))}
              onValueChange={elegir}
            />
          </PulsoField>
        </div>
      ) : (
        <form className="rec-ruta-form" onSubmit={(e) => { e.preventDefault(); crear(); }}>
          <PulsoField label="Nombre de la audiencia" hint="Lo ve el equipo en Mailchimp, no quien recibe el correo.">
            <PulsoInput value={nombre} maxLength={100} placeholder="Encuesta de estudiantes 2026" disabled={accion.corriendo}
              onChange={(e) => setNombre(e.target.value)} />
          </PulsoField>
          <CamposDelPie pie={pie} deshabilitado={accion.corriendo} />
          <div className="rec-ruta-acciones">
            <PulsoButton type="submit" variant="primary" size="sm" disabled={accion.corriendo || !nombre.trim() || !pie.completo}
              title={!nombre.trim() ? "Escribe el nombre de la audiencia." : !pie.completo ? pie.falta : undefined}>
              {accion.corriendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <Plus size={14} aria-hidden />}
              {accion.corriendo ? "Creando en Mailchimp" : "Crear la audiencia"}
            </PulsoButton>
          </div>
        </form>
      )}
      {accion.error ? <p className="rec-ruta-error" role="alert">{accion.error}</p> : null}
    </div>
  );
}
