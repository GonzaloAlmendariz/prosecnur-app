// Material de campo > Correo > Origen > Reglas (ADR 0155 §5, prototipo v42 `correo.origen.reglas`).
//
// Quién recibe y quién no, además de lo que dice la lista importada. Cada regla dice si se aplica y de dónde sale:
//   - Reciben la invitación: la cuenta única del motor (collection_mail_cuenta.R), con cada motivo por el que alguien no recibe;
//   - Prueba de horario: la de Seguimiento › Prueba de horarios (sorteo con semilla por persona);
//   - No contactar: a quienes el equipo decidió no escribir; las bajas y los rebotes los deja fuera Mailchimp;
//   - Siempre reciben y Grupo de control: por campaña, con su motor (collection_mail_reglas.R) y una sección cada una
//     (ReglaSiempreReciben, ReglaGrupoDeControl). Sólo en campañas de Mailchimp: en otra plataforma se dice por qué.
//
// Contrato de Superficie: C1, el panel declara su grupo intrínseco y cada regla es un miembro; C3, sin lista importada
// la tabla de exclusiones cede a su vacío con causa; C5, ninguna cifra sin fuente.

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiMailContactos, type FiltroDeEstado, type ResumenDeContactos } from "../../../api/mailContactos";
import type { CuentaDeDestinatarios } from "../../../api/mailDestinatarios";
import { apiGuardarReglas, apiReglasDeCampana, apiSortearControl, type CambioDeReglas, type ReglasDeCampana } from "../../../api/mailReglas";
import { apiSeguimiento, type HorarioSeguimiento } from "../../../api/mailSeguimiento";
import { mensajeDeError } from "../../../components/errorPresentation";
import { EstadoChip } from "../../../components/EstadoChip";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";
import { formatoPorcentaje, proporcion } from "./contactos/modeloContactos";
import { verEnContactos } from "./contactos/store";
import { MotivosFuera } from "./MotivosFuera";
import { fechaDelHito } from "./AprobacionDelCliente";
import { ReglaGrupoDeControl } from "./ReglaGrupoDeControl";
import { ReglaSiempreReciben } from "./ReglaSiempreReciben";
import "./reglasDeDestinatarios.css";

type Datos = {
  resumen: ResumenDeContactos | null;
  cargados: boolean;
  horario: HorarioSeguimiento | null;
  falla: string | null;
  reglas: ReglasDeCampana | null;
  /** Por qué no hay reglas de la campaña (otra plataforma o error de lectura). */
  fallaReglas: string | null;
};

const mensajeDe = (e: unknown, porDefecto: string) => (mensajeDeError(e, porDefecto));

type Props = {
  campaignId: string;
  hrefContactos: string;
  hrefHorarios: string;
  onListo?: (listo: boolean) => void;
};

export function ReglasDeDestinatarios({ campaignId, hrefContactos, hrefHorarios, onListo }: Props) {
  const navigate = useNavigate();
  const [datos, setDatos] = useState<Datos | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const leer = useCallback(async () => {
    const [contactos, seguimiento, reglas] = await Promise.allSettled([
      apiMailContactos({ campaignId, perPage: 1 }),
      apiSeguimiento(),
      apiReglasDeCampana(campaignId),
    ]);
    setDatos({
      resumen: contactos.status === "fulfilled" ? contactos.value.resumen : null,
      cargados: contactos.status === "fulfilled" && contactos.value.cargados,
      horario: seguimiento.status === "fulfilled" ? seguimiento.value.horario : null,
      falla: contactos.status === "rejected" ? mensajeDe(contactos.reason, "No se pudieron leer los contactos.") : null,
      reglas: reglas.status === "fulfilled" ? reglas.value : null,
      fallaReglas: reglas.status === "rejected" ? mensajeDe(reglas.reason, "No se pudieron leer las reglas de la campaña.") : null,
    });
  }, [campaignId]);

  const aplicar = useCallback(async (paso: () => Promise<ReglasDeCampana>) => {
    setOcupado(true);
    setError(null);
    try {
      const reglas = await paso();
      setDatos((d) => (d ? { ...d, reglas, fallaReglas: null } : d));
    } catch (e) {
      setError(mensajeDe(e, "No se pudo guardar la regla."));
    } finally {
      setOcupado(false);
    }
  }, []);
  const guardar = useCallback((cambio: CambioDeReglas) => { void aplicar(() => apiGuardarReglas(campaignId, cambio)); }, [aplicar, campaignId]);
  const sortear = useCallback((rehacer: boolean) => { void aplicar(() => apiSortearControl(campaignId, { rehacer })); }, [aplicar, campaignId]);
  useEffect(() => { void leer(); }, [leer]);
  useEffect(() => { onListo?.(datos !== null); }, [datos, onListo]);
  useEffect(() => () => onListo?.(false), [onListo]);

  if (!datos) return <p className="rec-reg-nota" role="status">Leyendo las reglas</p>;
  const r = datos.resumen;
  const h = datos.horario;
  const enHorario = Boolean(h && h.campanas.includes(campaignId));
  const reglas = datos.reglas;
  // Las reglas traen la cuenta al día después de cada cambio; sin ellas (otra plataforma), la de la lista.
  const cuenta: CuentaDeDestinatarios | null = datos.cargados ? reglas?.cuenta ?? r?.cuenta ?? null : null;
  const ver = (estado: FiltroDeEstado) => {
    verEnContactos(campaignId, estado);
    navigate(hrefContactos);
  };

  return (
    <Panel
      className="rec-reg"
      aria-label="Reglas de destinatarios"
      data-qa-geometry-group="material-campo/correo/origen/reglas"
      data-qa-geometry-contract="intrinsic"
    >
      <section className="rec-reg-regla" data-qa-geometry-member aria-labelledby="rec-reg-fuera">
        <div className="rec-reg-cabeza">
          <h4 id="rec-reg-fuera">Reciben la invitación</h4>
          {cuenta ? <EstadoChip label={`${formatoConteo(cuenta.reciben)} (${formatoPorcentaje(proporcion(cuenta.reciben, cuenta.importados))}) de ${formatoConteoDe(cuenta.importados, "fila")}`} tone="success" /> : <EstadoChip label="Sin lista" tone="neutral" />}
        </div>
        {cuenta ? (
          <MotivosFuera cuenta={cuenta} onVer={ver} />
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
            ? `Mitad de la campaña recibe en un horario y mitad en el otro, por asignación aleatoria de cada persona${h.semilla !== null ? ` con la semilla ${h.semilla}` : ""}${h.sorteado_en ? `; asignado el ${fechaDelHito(h.sorteado_en.slice(0, 16))}` : ", todavía sin asignar"}.`
            : "Mitad de cada público recibe en la mañana y mitad en la tarde, por asignación aleatoria de cada persona y con semilla. Se activa por campaña."}{" "}
          <PulsoButton variant="link" size="sm" onClick={() => navigate(hrefHorarios)}>Abrir Prueba de horarios</PulsoButton>
        </p>
      </section>

      <section className="rec-reg-regla" data-qa-geometry-member aria-labelledby="rec-reg-baja">
        <div className="rec-reg-cabeza">
          <h4 id="rec-reg-baja">No contactar</h4>
          <EstadoChip label={cuenta?.no_contactar ? formatoConteoDe(cuenta.no_contactar, "persona") : "Nadie"} tone="neutral" />
        </div>
        <p className="rec-reg-nota">
          Se marca en la ficha de cada persona o sobre varias de la lista, y vale en todas las campañas de correo del estudio. Mailchimp
          deja fuera, además, las bajas de la audiencia y los correos que rebotan.{" "}
          <PulsoButton variant="link" size="sm" onClick={() => ver(cuenta?.no_contactar ? "no_contactar" : "todos")}>Abrir la lista</PulsoButton>
        </p>
      </section>

      {reglas ? (
        <>
          <ReglaSiempreReciben reglas={reglas} ocupado={ocupado} onGuardar={guardar} />
          <ReglaGrupoDeControl reglas={reglas} ocupado={ocupado} onGuardar={guardar} onSortear={sortear} />
          {error ? <p className="rec-reg-aviso" role="alert">{error}</p> : null}
        </>
      ) : (
        <section className="rec-reg-regla" data-qa-geometry-member aria-labelledby="rec-reg-sin-reglas">
          <div className="rec-reg-cabeza">
            <h4 id="rec-reg-sin-reglas">Siempre reciben y grupo de control</h4>
            <EstadoChip label="No disponibles" tone="neutral" />
          </div>
          <p className="rec-reg-nota">{datos.fallaReglas ?? "No se pudieron leer las reglas de la campaña."}</p>
        </section>
      )}
    </Panel>
  );
}
