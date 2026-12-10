// Material de campo › Canales por público (ADR 0161 §3; Gonzalo 10-12: "los canales se declaran en Material y
// Monitoreo solo los lee", "con sus íconos y todo").
//
// Cada público de un estudio multiactor tiene sus canales por ronda: la ronda 1 suele ser correo y las siguientes
// se abren cuando hace falta (teléfono, aula). Material abre una campaña por cada ronda declarada. El dato vive en
// el elenco de Monitoreo (`monitoreo_profile$units[[i]]$canales`) y se guarda con el mismo llamado; Monitoreo lo
// muestra en solo lectura con el enlace "Cambiar en Material de campo".
// `?panel=canales-publicos&foco=<id del público>` sobre la lista de campañas.
//
// Contrato de Superficie: C1 `material-campo/canales-publicos` (intrinsic); C3 lectura, vacío y error dentro del
// diálogo; C4 la lista desplaza dentro del cuerpo del diálogo.

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { apiMonitoreoActores, apiMonitoreoState, type MonitoreoActorUnit } from "../../../../api/monitoreo";
import { Dialog } from "../../../../components/Dialog";
import { PulsoButton } from "../../../../components/PulsoButton";
import { usePanelDireccionable, searchSinPanel } from "../../../../lib/navegacion/paneles";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { AlertTriangle, Check, ChevronRight, Loader2, Route, X } from "../../../../vendor/lucide-react";
import {
  ROTULO_DEL_CANAL,
  TIPOS_DE_CANAL,
  quitarRonda,
  sumarRonda,
  type TipoDeCanal,
} from "../../../monitoreo/profiles/acreditacion/fuentes/canalesDelPublicoModelo";
import { ICONO_DEL_CANAL } from "../../../monitoreo/profiles/acreditacion/fuentes/iconoDelCanal";
import { PANEL_CANALES_PUBLICOS } from "../panelesCampanas";
import { cambioEnCanales, publicoDelFoco, publicosConCanales, unidadesParaGuardar, type PublicoConCanales } from "./modeloCanalesPorPublico";
import "./canalesPorPublico.css";

/** El rótulo corto del botón que suma una ronda: cabe en tres botones seguidos. */
const ROTULO_CORTO: Record<TipoDeCanal, string> = { correo: "Correo", telefonico: "Teléfono", presencial: "Aula" };

type Lectura = { fase: "leyendo" } | { fase: "lista" } | { fase: "error"; causa: string };

const conteoDeRondas = (n: number) => `${formatoConteo(n)} ${n === 1 ? "ronda" : "rondas"}`;

export function DialogoCanalesPorPublico({ onGuardado }: { onGuardado?: () => void }) {
  const panel = usePanelDireccionable(PANEL_CANALES_PUBLICOS);
  const location = useLocation();
  const navegar = useNavigate();
  const foco = new URLSearchParams(location.search).get("foco");
  const [lectura, setLectura] = useState<Lectura>({ fase: "leyendo" });
  const [publicos, setPublicos] = useState<PublicoConCanales[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const enfocado = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    if (!panel.abierto) return;
    let vigente = true;
    setLectura({ fase: "leyendo" });
    setError("");
    apiMonitoreoState({ force: true, includeReports: false })
      .then((estado) => {
        if (!vigente) return;
        const unidades = (estado.config?.monitoreo_profile?.units ?? []) as unknown as MonitoreoActorUnit[];
        setPublicos(publicosConCanales(unidades, estado.sources ?? []));
        setLectura({ fase: "lista" });
      })
      .catch((e: unknown) => { if (vigente) setLectura({ fase: "error", causa: e instanceof Error ? e.message : "No se pudo leer los públicos del estudio." }); });
    return () => { vigente = false; };
  }, [panel.abierto]);

  const elegido = useMemo(() => publicoDelFoco(publicos, foco), [publicos, foco]);
  // Llegar con un público en foco (desde Monitoreo) lo deja a la vista.
  useEffect(() => {
    if (lectura.fase === "lista" && elegido) enfocado.current?.scrollIntoView?.({ block: "nearest" });
  }, [lectura.fase, elegido]);

  const cambios = publicos.filter(cambioEnCanales).length;
  const cerrar = () => {
    const params = new URLSearchParams(searchSinPanel(location.search, PANEL_CANALES_PUBLICOS));
    params.delete("foco");
    const search = params.toString();
    navegar({ pathname: location.pathname, search: search ? `?${search}` : "" }, { replace: true });
  };
  const editar = (id: string, cambio: (p: PublicoConCanales) => PublicoConCanales["canales"]) => {
    setPublicos((actual) => actual.map((p) => (p.id === id ? { ...p, canales: cambio(p) } : p)));
  };

  const guardar = async () => {
    setGuardando(true);
    setError("");
    try {
      const r = await apiMonitoreoActores(unidadesParaGuardar(publicos));
      const unidades = (r.state?.config?.monitoreo_profile?.units ?? r.actores ?? []) as unknown as MonitoreoActorUnit[];
      setPublicos(publicosConCanales(unidades, r.state?.sources ?? []));
      onGuardado?.();
      cerrar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron guardar los canales.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog
      size="md"
      open={panel.abierto}
      onOpenChange={(v) => { if (!v) cerrar(); }}
      dismissible={!guardando}
      icon={<Route size={16} aria-hidden="true" />}
      title="Canales por público"
      subtitle="Cada ronda abre una campaña de su canal. Monitoreo lee estos canales."
      footerStatus={guardando
        ? <span className="rec-canales-estado" role="status">Guardando los canales y releyendo el estudio</span>
        : error
        ? <span className="rec-canales-estado is-error" role="alert"><AlertTriangle size={14} aria-hidden="true" /> {error}</span>
        : cambios ? <span className="rec-canales-estado">{cambios === 1 ? "1 público con cambios" : `${formatoConteo(cambios)} públicos con cambios`}</span> : null}
      footer={(
        <>
          <PulsoButton variant="secondary" size="sm" onClick={cerrar} disabled={guardando}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" size="sm" onClick={() => { void guardar(); }} disabled={guardando || !cambios || lectura.fase !== "lista"}>
            {guardando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />} Guardar canales
          </PulsoButton>
        </>
      )}
      className="rec-canales-dialogo"
    >
      <div
        className="rec-canales"
        {...panel.props}
        data-audit-ready={lectura.fase === "leyendo" ? "cargando" : "true"}
        aria-busy={lectura.fase === "leyendo" || undefined}
        data-qa-geometry-group="material-campo/canales-publicos"
        data-qa-geometry-contract="intrinsic"
      >
        {lectura.fase === "leyendo" ? <p className="rec-canales-nota" role="status">Leyendo los públicos del estudio</p> : null}
        {lectura.fase === "error" ? <p className="rec-canales-nota is-error" role="alert"><AlertTriangle size={14} aria-hidden="true" /> {lectura.causa}</p> : null}
        {lectura.fase === "lista" && !publicos.length ? (
          <p className="rec-canales-nota">
            El estudio todavía no declara sus públicos. Se agregan en Monitoreo, Insumos, Públicos, o al conectar el
            padrón de cada uno.
          </p>
        ) : null}
        {lectura.fase === "lista" && publicos.length ? (
          <ul className="rec-canales-publicos" aria-label="Públicos del estudio">
            {publicos.map((p) => {
              const esFoco = elegido?.id === p.id;
              return (
                <li
                  key={p.id}
                  ref={esFoco ? enfocado : undefined}
                  className={`rec-canales-publico${esFoco ? " is-foco" : ""}`}
                  aria-label={p.actor}
                >
                  <header className="rec-canales-publico-cabeza">
                    <b>{p.actor}</b>
                    <small>{p.canales.length ? conteoDeRondas(p.canales.length) : "Sin canales"}{cambioEnCanales(p) ? ", sin guardar" : ""}</small>
                  </header>
                  {p.canales.length ? (
                    <ol className="rec-canales-rondas" aria-label={`Rondas de ${p.actor}`}>
                      {p.canales.map((c, i) => {
                        const Icono = ICONO_DEL_CANAL[c.canal];
                        return (
                          <Fragment key={c.ronda}>
                            {i > 0 ? <li className="rec-canales-flecha" aria-hidden="true"><ChevronRight size={14} /></li> : null}
                            <li className={`rec-canales-ronda is-${c.canal}`}>
                              <span className="rec-canales-icono"><Icono size={16} aria-hidden="true" /></span>
                              <span className="rec-canales-texto">
                                <small>Ronda {c.ronda}</small>
                                <b>{ROTULO_DEL_CANAL[c.canal]}</b>
                              </span>
                              <PulsoButton
                                variant="icon"
                                size="sm"
                                className="rec-canales-quitar"
                                onClick={() => editar(p.id, (x) => quitarRonda(x.canales, c.ronda))}
                                disabled={guardando}
                                aria-label={`Quitar la ronda ${c.ronda} (${ROTULO_DEL_CANAL[c.canal]}) de ${p.actor}`}
                              >
                                <X size={13} aria-hidden="true" />
                              </PulsoButton>
                            </li>
                          </Fragment>
                        );
                      })}
                    </ol>
                  ) : (
                    <p className="rec-canales-vacio">Sin canales declarados: Material abre solo la campaña de correo.</p>
                  )}
                  <div className="rec-canales-sumar" role="group" aria-label={`Sumar una ronda a ${p.actor}`}>
                    <span className="rec-canales-sumar-rotulo">Sumar ronda</span>
                    {TIPOS_DE_CANAL.map((t) => {
                      const Icono = ICONO_DEL_CANAL[t];
                      return (
                        <PulsoButton
                          key={t}
                          variant="secondary"
                          size="sm"
                          onClick={() => editar(p.id, (x) => sumarRonda(x.canales, t))}
                          disabled={guardando}
                          aria-label={`Sumar una ronda de ${ROTULO_DEL_CANAL[t].toLowerCase()} a ${p.actor}`}
                        >
                          <Icono size={14} aria-hidden="true" /> {ROTULO_CORTO[t]}
                        </PulsoButton>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </Dialog>
  );
}
