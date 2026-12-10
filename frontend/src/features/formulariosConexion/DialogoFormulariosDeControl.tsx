// Material de campo › Formularios de control (decisión de Gonzalo, 9 dic 2026).
//
// El uso de un formulario se declara en Formularios. Aquí sólo se dice en qué campaña se aplica cada formulario de
// control (el consolidado del recorrido de la UMP en la territorial, la verificación de llamadas en la telefónica).
// Monitoreo lee esa asignación al ofrecer las fuentes de control. `?panel=formularios-control` sobre la lista de
// campañas.

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Dialog } from "../../components/Dialog";
import { PulsoButton } from "../../components/PulsoButton";
import { PulsoSwitch } from "../../components/PulsoSwitch";
import { usePanelDireccionable } from "../../lib/navegacion/paneles";
import { PANEL_FORMULARIOS_CONTROL } from "../recopiladores/campanas/panelesCampanas";
import { AlertTriangle, ClipboardCheck, FileText } from "../../vendor/lucide-react";
import {
  apiAsignarFormularioDeControl,
  apiFormulariosDeControlDeMaterial,
  type FormularioDelEstudio,
  type FormulariosDeControlDeMaterial,
} from "../../api/formulariosConexion";
import { camposEnFrase } from "./nombresDeFamilia";
import "./usoYKobo.css";

const TIPO_DE_CAMPANA: Record<string, string> = {
  territorial: "Territorial",
  telefonica: "Telefónica",
  aulas: "Aulas",
  supervision: "Supervisión",
};

/** El estado del formulario en una línea: lo que le falta para usarse o dónde está. */
export function estadoDelFormularioDeControl(f: FormularioDelEstudio): string {
  if (f.cumple_control === false) return `Faltan campos obligatorios: ${camposEnFrase(f.faltan)}`;
  if (f.conectado) return "En Kobo y conectado en Monitoreo";
  if (f.kobo) return "En Kobo";
  return "Todavía no está en Kobo";
}

const VOLVER_A_MATERIAL = `/material-campo?panel=${PANEL_FORMULARIOS_CONTROL.id}`;
const ARMAR_CONTROL = `/editor-xlsform?panel=nuevo-control&volver=${encodeURIComponent(VOLVER_A_MATERIAL)}`;

export function DialogoFormulariosDeControl() {
  const panel = usePanelDireccionable(PANEL_FORMULARIOS_CONTROL);
  const [datos, setDatos] = useState<FormulariosDeControlDeMaterial | null>(null);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState("");

  useEffect(() => {
    if (!panel.abierto) return;
    let vigente = true;
    setError("");
    apiFormulariosDeControlDeMaterial()
      .then((r) => { if (vigente) setDatos(r); })
      .catch((e: unknown) => { if (vigente) setError(e instanceof Error ? e.message : String(e)); });
    return () => { vigente = false; };
  }, [panel.abierto]);

  const asignar = useCallback(async (campana: string, formulario: string, asignado: boolean) => {
    setGuardando(`${campana}:${formulario}`);
    setError("");
    try {
      setDatos(await apiAsignarFormularioDeControl(campana, formulario, asignado));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando("");
    }
  }, []);

  const formularios = datos?.formularios ?? [];
  const campanas = datos?.campanas ?? [];

  return (
    <Dialog
      size="md"
      open={panel.abierto}
      onOpenChange={(v) => { if (!v) panel.cerrar(); }}
      icon={<ClipboardCheck size={16} aria-hidden="true" />}
      title="Formularios de control"
      subtitle={datos?.contrato.titulo ?? ""}
      footer={<PulsoButton variant="secondary" size="sm" onClick={panel.cerrar}>Listo</PulsoButton>}
      className="fcx-dialogo"
    >
      <div className="fcx" data-audit-ready={datos ? "true" : "cargando"} aria-busy={!datos || undefined}>
        {error ? <p className="fcx-nota is-error" role="alert"><AlertTriangle size={14} aria-hidden="true" /> {error}</p> : null}
        {!datos ? (
          error ? null : <p className="fcx-nota">Leyendo los formularios del estudio.</p>
        ) : !formularios.length ? (
          <section className="fcx-bloque">
            <p className="fcx-nota">
              El estudio todavía no tiene un formulario de control. Se arma en Formularios con los campos que Monitoreo
              necesita para cruzarlo con el avance.
            </p>
            <Link className="pulso-button" to={ARMAR_CONTROL} onClick={panel.cerrar}>
              <FileText size={14} aria-hidden="true" /><span>Armar el formulario de control</span>
            </Link>
          </section>
        ) : !campanas.length ? (
          <p className="fcx-nota">
            No hay campañas territoriales, telefónicas, de aulas ni de supervisión abiertas. El formulario se asigna
            cuando exista una.
          </p>
        ) : (
          campanas.map((campana) => (
            <section key={campana.id} className="fcx-bloque" aria-label={campana.nombre}>
              <h3>
                {campana.nombre}
                <span className="fcx-tipo">{TIPO_DE_CAMPANA[campana.tipo] ?? campana.tipo}</span>
              </h3>
              <ul className="fcx-asignacion">
                {formularios.map((f) => {
                  const asignado = campana.formularios.includes(f.id);
                  return (
                    <li key={f.id}>
                      <PulsoSwitch
                        size="sm"
                        checked={asignado}
                        disabled={Boolean(guardando)}
                        onCheckedChange={(v) => { void asignar(campana.id, f.id, v); }}
                        label={f.nombre}
                        description={estadoDelFormularioDeControl(f)}
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </Dialog>
  );
}
