// Lo que hará la carga, antes de subirla: quiénes entran y quiénes salen de la etiqueta, qué datos cambiaron y quiénes
// quedan fuera. Un correo en dos públicos pide elegir cuál recibe, porque Mailchimp guarda un solo enlace por correo.

import { useEffect, useState } from "react";

import { apiCambiosDeLaCarga, apiElegirPublico, apiIncluirRechazos, type CambiosDeLaCarga as Cambios, type GrupoDePersonas } from "../../../../api/mailchimpCarga";
import type { EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { Alert } from "../../../../components/Alert";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PulsoTable } from "../../../../components/PulsoTable";
import { formatoConteo, formatoConteoDe } from "../../../../lib/formatoNumero";
import { textoDeError } from "./useAccion";

type Props = { estado: EstadoDeLaRuta; ocupado: boolean; onCambio: () => void };

export function CambiosDeLaCarga({ estado, ocupado, onCambio }: Props) {
  const [cambios, setCambios] = useState<Cambios | null>(null);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const { campaign_id: campana, carga, contactos } = estado;
  const listId = estado.audiencia.list_id;

  useEffect(() => {
    if (ocupado) return undefined;
    const corte = new AbortController();
    apiCambiosDeLaCarga(campana, listId, corte.signal)
      .then((c) => { setCambios(c); setError(""); })
      .catch((e) => { if (!corte.signal.aborted) setError(textoDeError(e, "No se pudo leer la etiqueta en Mailchimp.")); });
    return () => corte.abort();
  }, [campana, listId, ocupado, carga?.at, contactos.se_cargan]);

  const guardar = async (accion: () => Promise<Cambios>) => {
    setGuardando(true);
    try {
      const nuevo = await accion();
      // La respuesta compara con la última carga, sin leer Mailchimp: las cifras se vuelven a leer con el estado nuevo.
      setCambios((c) => (c ? { ...c, rechazos: nuevo.rechazos, compartidos: nuevo.compartidos, otro_publico: nuevo.otro_publico } : nuevo));
      setError("");
      onCambio();
    } catch (e) {
      setError(textoDeError(e, "No se pudo guardar la decisión."));
    } finally {
      setGuardando(false);
    }
  };

  if (error && !cambios) return <p className="rec-ruta-error" role="alert">{error}</p>;
  if (!cambios) return <p className="rec-ruta-nota" role="status">Comparando la lista con Mailchimp</p>;
  const sinDecidir = cambios.compartidos.filter((c) => !c.elegido).length;
  const { rechazos } = cambios;

  return (
    <div className="rec-carga-cambios">
      <div className="rec-carga-grupos">
        <Grupo rotulo="Entran" grupo={cambios.entran} />
        <Grupo rotulo="Salen" grupo={cambios.salen} />
      </div>
      {cambios.etiqueta_anterior ? (
        <p className="rec-ruta-nota">La última carga usó la etiqueta "{cambios.etiqueta_anterior}", que se conserva en Mailchimp sin cambios.</p>
      ) : null}
      {cambios.campos.length ? (
        <p className="rec-ruta-nota">
          Datos que cambiaron después de la última carga: {cambios.campos.map((c) => `${c.nombre} en ${formatoConteoDe(c.personas, "persona")}`).join(", ")}.
        </p>
      ) : null}
      {rechazos.personas > 0 || rechazos.incluidos ? (
        <div className="rec-carga-fuera">
          <PulsoSwitch
            label="Incluir a quienes rechazaron participar"
            description={rechazos.incluidos
              ? "Reciben el correo aunque tengan un rechazo registrado en las llamadas o en la encuesta."
              : `${formatoConteoDe(rechazos.personas, "persona")} con rechazo en las llamadas o en la encuesta no ${rechazos.personas === 1 ? "recibe" : "reciben"} el correo.`}
            checked={rechazos.incluidos}
            disabled={ocupado || guardando}
            onCheckedChange={(v) => { void guardar(() => apiIncluirRechazos(campana, v)); }}
          />
          <Correos correos={rechazos.correos} total={rechazos.personas} />
        </div>
      ) : null}
      {cambios.compartidos.length ? (
        <div className="rec-carga-compartidos">
          {sinDecidir ? (
            <Alert kind="warn">
              {formatoConteoDe(sinDecidir, "correo")} {sinDecidir === 1 ? "está en dos públicos y no se carga" : "están en dos públicos y no se cargan"} hasta elegir la encuesta que {sinDecidir === 1 ? "recibe" : "reciben"}.
            </Alert>
          ) : null}
          <PulsoTable
            ariaLabel="Correos en dos públicos"
            altoMaximo={280}
            filas={cambios.compartidos}
            idDeFila={(c) => c.correo}
            columnas={[
              { id: "correo", encabezado: "Correo", ancho: 280, celda: (c) => c.correo, valor: (c) => c.correo },
              {
                id: "publico", encabezado: "Encuesta que recibe", ancho: 220,
                celda: (c) => (
                  <PulsoSelect
                    size="sm"
                    ariaLabel={`Encuesta que recibe ${c.correo}`}
                    value={c.elegido}
                    disabled={ocupado || guardando}
                    placeholder="Elegir"
                    options={[c.publico, ...c.otros].map((p) => ({ value: p, label: p }))}
                    onValueChange={(v) => { void guardar(() => apiElegirPublico(campana, [{ correo: c.correo, publico: v }])); }}
                  />
                ),
              },
            ]}
          />
        </div>
      ) : null}
      {error ? <p className="rec-ruta-error" role="alert">{error}</p> : null}
    </div>
  );
}

function Grupo({ rotulo, grupo }: { rotulo: string; grupo: GrupoDePersonas }) {
  return (
    <div className="rec-carga-grupo">
      <span className="rec-carga-rotulo">{rotulo}</span>
      <span className="rec-carga-cifra">{formatoConteo(grupo.personas)}</span>
      <Correos correos={grupo.correos} total={grupo.personas} />
    </div>
  );
}

function Correos({ correos, total }: { correos: string[]; total: number }) {
  if (!correos.length) return null;
  return (
    <details className="rec-carga-correos">
      <summary>Lista de correos</summary>
      <ul>{correos.map((c) => <li key={c}>{c}</li>)}</ul>
      {total > correos.length ? <p className="rec-ruta-nota">Primeros {formatoConteo(correos.length)} de {formatoConteo(total)}.</p> : null}
    </details>
  );
}
