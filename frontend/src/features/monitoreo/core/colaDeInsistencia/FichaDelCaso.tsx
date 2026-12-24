import { ROTULO_DE_BAJA } from "../bajasDelCorreo";
import { X } from "lucide-react";
import type { CasoDeCola } from "../colaDeInsistenciaModel";
import { fechaDeCola } from "../colaDeInsistenciaModel";
import { telefonoDelCaso } from "./TablaDeCola";
import { RellamadaDelCaso } from "./RellamadaDelCaso";
import type { CitaDelCaso } from "../rellamadas/agenda";
import type { Franja } from "../rellamadas/momentoDeRellamada";
import { formatoConteo } from "../../../../lib/formatoNumero";

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="mon-cola-dato">
      <dt>{etiqueta}</dt>
      <dd>{valor || "—"}</dd>
    </div>
  );
}

/**
 * Ficha del caso: lo que dice la hoja de barrido, su observación literal y lo
 * que se sabe de Kobo. Lo que la hoja no registra se dice, no se dibuja: va
 * como un bloque más, en el flujo, y la ficha toma su alto natural (§2a-bis:
 * sin nota flotando sobre un hueco).
 */
export function FichaDelCaso({
  caso,
  conBaja,
  cita,
  ahora,
  onCambiarFranja,
  errorDeRellamada,
  etiquetaCategoria,
  corte,
  cerrable,
  onCerrar,
  panelProps,
  plataforma,
  vacia = "Elige un caso de la cola.",
}: {
  /** Nombre de la plataforma si se conoce; sin él se dice "la plataforma" (puede ser Kobo o SurveyMonkey). */
  plataforma?: string;
  caso: CasoDeCola | null;
  /** La persona se dio de baja del correo: no la saca de las llamadas, pero quien llama debe saberlo. */
  conBaja: boolean;
  /** El momento de rellamada del caso; `null` si no pide ninguna. */
  cita: CitaDelCaso | null;
  /** La hora con la que se arma la agenda. */
  ahora: Date;
  /** Cambia la franja; con `null` vuelve a regir lo que dice la hoja. */
  onCambiarFranja: (franja: Franja | null) => void;
  errorDeRellamada: string | null;
  /** Qué decir sin caso en la ficha. */
  vacia?: string;
  etiquetaCategoria: string;
  /** Fecha del corte, ya corta («27/07»). */
  corte: string;
  cerrable: boolean;
  onCerrar: () => void;
  panelProps: { "data-pulso-panel": string };
}) {
  if (!caso) {
    return (
      <aside className="mon-cola-panel mon-cola-ficha is-vacia" aria-label="Ficha del caso" data-qa-geometry-capacity="owned" {...panelProps}>
        <span className="mon-cola-antetitulo">Ficha del caso</span>
        <p>{vacia}</p>
      </aside>
    );
  }
  const telefono = telefonoDelCaso(caso);
  const dias = caso.diasSinRegistro;
  return (
    <aside className="mon-cola-panel mon-cola-ficha" aria-label={`Ficha del caso ${caso.codigo}`} {...panelProps}>
      <header className="mon-cola-ficha-cabecera">
        <span className="mon-cola-antetitulo">Ficha del caso</span>
        <span className="mon-cola-ficha-titulo">
          <b>{caso.codigo}</b>
          {caso.intentos != null ? (
            <span className="mon-cola-ficha-chip">
              {formatoConteo(caso.intentos)} {caso.intentos === 1 ? "intento" : "intentos"} en la hoja
            </span>
          ) : null}
        </span>
        {caso.cuota ? <span className="mon-cola-ficha-sub">{caso.cuota}</span> : null}
        {conBaja ? <span className="mon-cola-baja">{ROTULO_DE_BAJA}</span> : null}
        {cerrable ? (
          <button type="button" className="mon-cola-ficha-cerrar" aria-label="Cerrar la ficha" onClick={onCerrar}>
            <X size={16} aria-hidden="true" />
          </button>
        ) : null}
      </header>
      <section className="mon-cola-ficha-bloque">
        <span className="mon-cola-antetitulo">Lo que dice la hoja de barrido</span>
        <dl>
          <Dato etiqueta="Responsable" valor={caso.sinAsignar ? "Sin asignar" : caso.responsable} />
          <Dato etiqueta={etiquetaCategoria} valor={caso.cuota} />
          {caso.origen != null ? <Dato etiqueta="Origen" valor={caso.origen} /> : null}
          <Dato etiqueta="Último resultado" valor={caso.status} />
          <Dato etiqueta="Intentos" valor={caso.intentos == null ? "Sin dato" : formatoConteo(caso.intentos)} />
          <Dato etiqueta="Fecha" valor={fechaDeCola(caso.fecha) || "Sin fecha"} />
          {telefono ? <Dato etiqueta="Teléfono en uso" valor={telefono} /> : null}
          {caso.telefonosIntentados ? <Dato etiqueta="Teléfonos intentados" valor={caso.telefonosIntentados} /> : null}
        </dl>
      </section>
      <section className="mon-cola-ficha-bloque">
        <span className="mon-cola-antetitulo">Observación</span>
        <p className={caso.observacion ? "mon-cola-ficha-observacion" : "mon-cola-ficha-observacion is-vacia"}>
          {caso.observacion ? `“${caso.observacion}”` : "Sin observación"}
        </p>
      </section>
      {caso.efectivaKobo ? null : <RellamadaDelCaso cita={cita} ahora={ahora} onCambiar={onCambiarFranja} error={errorDeRellamada} />}
      <section className="mon-cola-ficha-bloque">
        <span className="mon-cola-antetitulo">{`${plataforma ?? "Plataforma"} y tiempos`}</span>
        <dl>
          <Dato etiqueta={`Envío en ${plataforma ?? "la plataforma"}`} valor={caso.efectivaKobo ? "Efectiva" : "Sin efectiva"} />
          <Dato
            etiqueta="Días sin registro"
            valor={dias == null ? "Sin fecha" : dias < 0 ? `fecha posterior al corte del ${corte}` : `${formatoConteo(dias)} al corte del ${corte}`}
          />
        </dl>
      </section>
      <section className="mon-cola-ficha-bloque mon-cola-ficha-nota">
        <span className="mon-cola-antetitulo">Lo que la hoja no registra</span>
        <p title="Por eso la ficha no muestra historia de llamadas">Fecha, resultado, hora y número de cada intento</p>
      </section>
      <footer
        className="mon-cola-ficha-pie"
        title="El supervisor decide si se sigue insistiendo. Monitoreo lee la hoja al actualizar."
      >
        La asignación se cambia en la hoja del equipo
      </footer>
    </aside>
  );
}
