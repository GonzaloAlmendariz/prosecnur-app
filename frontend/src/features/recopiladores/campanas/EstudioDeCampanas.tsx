// La portada de Material con campañas (ADR 0166): los pendientes del estudio, cada campaña con sus cinco piezas y el
// calendario. Lee una vez la preparación y el plan, y de esas dos lecturas salen las tres partes.

import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import type { CampanaMaterial, RegistroDeCampanas } from "../../../api/materialCampanas";
import { Dialog } from "../../../components/Dialog";
import { PulsoButton, PulsoButtonEnlace } from "../../../components/PulsoButton";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { Activity, CalendarRange, Mail, Route } from "../../../vendor/lucide-react";
import type { AccionDeCampana, IdDeAccion } from "./accionesDeCampana";
import { CambiarFechaDeEnvio, type EnvioConFecha } from "./CambiarFechaDeEnvio";
import { DialogoConciliarMailchimp } from "./DialogoConciliarMailchimp";
import { EnviosPorCampana } from "./EnviosPorCampana";
import type { Etapa } from "./etapas";
import { hayPorConciliar } from "./modeloConciliacion";
import { filasDeCortes } from "./modeloPlanDelEstudio";
import { campanaPorId } from "./modeloRegistro";
import { PANEL_CONCILIAR_MAILCHIMP, PANEL_ENVIOS_POR_CAMPANA } from "./panelesCampanas";
import { PendientesDelEstudio } from "./PendientesDelEstudio";
import { pendientesDelEstudio, type AccionDePendiente } from "./piezasDeCampana";
import { PlanDelEstudio } from "./PlanDelEstudio";
import { PreparacionDeCampanas } from "./PreparacionDeCampanas";
import { agruparPorPublico, procedenciaDe } from "./rondasDelRegistro";
import { usePlanDelEstudio } from "./usePlanDelEstudio";
import { usePreparacion } from "./usePreparacion";

export type CierreDeEtapas = { campana: CampanaMaterial; etapas: Etapa[] };

type Props = {
  registro: RegistroDeCampanas;
  visibles: readonly CampanaMaterial[];
  hrefDe: (campana: CampanaMaterial) => string;
  accionesDe: (campana: CampanaMaterial) => readonly AccionDeCampana[];
  onAccion: (accion: IdDeAccion, campana: CampanaMaterial) => void;
  asuntos: Record<string, string>;
  /** Cierra las etapas anteriores al campo de las campañas que ya tienen entrevistas, llamadas o respuestas. */
  onCerrarEtapas?: (cierres: readonly CierreDeEtapas[]) => void;
  onCalendarioDeEnvios?: () => void;
  onCanalesPorPublico?: () => void;
  hrefSeguimiento: string | null;
  ocupado: boolean;
};

/** Los públicos con correo, en el orden de la lista: reservan su fila en el calendario mientras se lee. */
function publicosConCorreo(campanas: readonly CampanaMaterial[]): string[] {
  const nombres = campanas.filter((c) => c.tipo === "correo").map((c) => c.actor || "Todo el estudio");
  return [...new Set(nombres)];
}

export function EstudioDeCampanas({
  registro, visibles, hrefDe, accionesDe, onAccion, asuntos, onCerrarEtapas, onCalendarioDeEnvios, onCanalesPorPublico, hrefSeguimiento, ocupado,
}: Props) {
  const navegar = useNavigate();
  const location = useLocation();
  // Tras cambiar una fecha o conciliar se vuelve a leer sin vaciar lo que ya está en pantalla.
  const [relectura, setRelectura] = useState(0);
  const revision = `${registro.registry_revision ?? ""}-${registro.state_revision ?? ""}-${relectura}`;
  const conCorreo = visibles.some((c) => c.tipo === "correo");
  const preparacion = usePreparacion(revision);
  const plan = usePlanDelEstudio(revision, conCorreo);
  const planLeido = plan.lectura.fase === "lista" ? plan.lectura.plan : null;

  // Conciliar es un panel direccionable: `?panel=conciliar-mailchimp&foco=<público>`.
  const panelConciliar = usePanelDireccionable(PANEL_CONCILIAR_MAILCHIMP);
  const panelEnvios = usePanelDireccionable(PANEL_ENVIOS_POR_CAMPANA);
  const [conFecha, setConFecha] = useState<EnvioConFecha | null>(null);
  const conciliando = panelConciliar.abierto ? new URLSearchParams(location.search).get("foco") : null;
  const setConciliando = (publico: string | null) => {
    const params = new URLSearchParams(location.search);
    if (publico) { params.set("panel", PANEL_CONCILIAR_MAILCHIMP.id); params.set("foco", publico); }
    else { params.delete("panel"); params.delete("foco"); }
    const search = params.toString();
    navegar({ pathname: location.pathname, search: search ? `?${search}` : "" }, { replace: true });
  };

  const datos = preparacion.datos;
  const pendientes = useMemo(() => {
    if (!datos) return null;
    return pendientesDelEstudio(visibles, datos.campanas, (planLeido?.publicos ?? []).filter((p) => p.envios.length && hayPorConciliar(p)).map((p) => p.publico), planLeido?.lecturaMailchimpAt ?? null);
  }, [datos, planLeido, visibles]);
  const cortes = useMemo(
    () => filasDeCortes(datos?.campanas ?? [], (id) => campanaPorId(registro, id)?.name ?? ""),
    [datos, registro],
  );

  const resolver = (accion: Exclude<AccionDePendiente, { tipo: "ir" }>) => {
    if (accion.tipo === "cerrar-etapas") return onCerrarEtapas?.(accion.cierres);
    if (accion.tipo === "conciliar") return setConciliando(accion.publico);
    const c = campanaPorId(registro, accion.campanaId);
    setConFecha({ campanaId: accion.campanaId, sendId: accion.sendId, nombre: accion.nombre, publico: c?.actor || c?.name || "", fecha: accion.fecha });
  };

  const nombreDe = (id: string) => campanaPorId(registro, id)?.name ?? null;
  const porPublico = agruparPorPublico(visibles);
  const grupos = [
    ...porPublico.grupos,
    ...(porPublico.sueltas.length ? [{ publico: porPublico.grupos.length ? "Todo el estudio" : null, campanas: porPublico.sueltas }] : []),
  ];
  const conEnvios = Boolean(planLeido?.publicos.some((p) => p.envios.length || p.fueraDelPlan.length));

  return (
    <>
      <PendientesDelEstudio pendientes={pendientes} sinLeer={preparacion.fase === "error"} onResolver={resolver} ocupado={ocupado} />

      <PreparacionDeCampanas
        grupos={grupos}
        grupo="material-campo/campanas"
        preparaciones={datos?.campanas ?? null}
        leyendo={preparacion.fase === "leyendo"}
        hrefDe={hrefDe}
        accionesDe={accionesDe}
        onAccion={onAccion}
        asuntos={asuntos}
        procedenciaDe={(c) => procedenciaDe(c, nombreDe)}
      />

      {conCorreo || cortes.length ? (
        <PlanDelEstudio
          lectura={conCorreo ? plan.lectura : null}
          cortes={cortes}
          hoy={datos?.hoy ?? ""}
          publicos={publicosConCorreo(visibles)}
          hrefDeId={(id) => { const c = campanaPorId(registro, id); return c ? hrefDe(c) : null; }}
          acciones={(
            <>
              {onCalendarioDeEnvios ? (
                <PulsoButton variant="secondary" size="sm" onClick={onCalendarioDeEnvios} data-retorno="calendario-envios">
                  <CalendarRange size={14} aria-hidden /> Cronograma de envíos
                </PulsoButton>
              ) : null}
              {conEnvios ? <PulsoButton variant="secondary" size="sm" onClick={() => panelEnvios.abrir()}><Mail size={14} aria-hidden /> Envíos por campaña</PulsoButton> : null}
              {onCanalesPorPublico ? (
                <PulsoButton variant="secondary" size="sm" onClick={onCanalesPorPublico} data-retorno="canales-publicos">
                  <Route size={14} aria-hidden /> Canales por público
                </PulsoButton>
              ) : null}
              {hrefSeguimiento ? (
                <PulsoButtonEnlace variant="secondary" size="sm" href={hrefSeguimiento} onClick={(e) => { e.preventDefault(); navegar(hrefSeguimiento); }}>
                  <Activity size={14} aria-hidden /> Seguimiento de correos
                </PulsoButtonEnlace>
              ) : null}
            </>
          )}
        />
      ) : null}

      {planLeido ? (
        <>
          <Dialog
            size="lg"
            open={panelEnvios.abierto && conEnvios}
            onOpenChange={(v) => { if (!v) panelEnvios.cerrar(); }}
            icon={<Mail size={16} aria-hidden />}
            title={PANEL_ENVIOS_POR_CAMPANA.label}
          >
            <div {...panelEnvios.props}>
              <EnviosPorCampana plan={planLeido} ir={(id) => { const c = campanaPorId(registro, id); if (c) navegar(hrefDe(c)); }} />
            </div>
          </Dialog>
          <DialogoConciliarMailchimp
            publico={planLeido.publicos.find((p) => p.publico === conciliando) ?? null}
            onCerrar={() => setConciliando(null)}
            onGuardado={(nuevo) => { plan.fijar(nuevo); setConciliando(null); setRelectura((n) => n + 1); }}
          />
        </>
      ) : null}
      <CambiarFechaDeEnvio
        envio={conFecha}
        hoy={datos?.hoy ?? ""}
        onCerrar={() => setConFecha(null)}
        onGuardada={() => { setConFecha(null); setRelectura((n) => n + 1); }}
      />
    </>
  );
}
