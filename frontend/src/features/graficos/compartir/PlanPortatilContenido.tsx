// Plan portátil (C11): exportar el paquete `.pulso-graficos.zip`, inspeccionar uno recibido y aplicarlo a las bases
// compatibles tras confirmar. Mismo cuerpo en el diálogo de Láminas y en el popover del Editor anterior. El paquete
// exportado sale en el contenedor de archivo del kit, en forma bloque bajo la cabecera (ADR 0133, fase 5).

import { useId, useRef } from "react";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { Check, Download, Loader2, Package, Upload } from "../../../vendor/lucide-react";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteo } from "../../../lib/formatoNumero";
import { AccionesCompartir, useEnDialogoCompartir } from "./ranuraAcciones";
import { ConfirmacionCompartir, MotivoNoDisponible } from "./ConfirmacionCompartir";
import { textoConfirmarPlan } from "./textosConfirmacion";
import "./entregaCompartir.css";
import "./compartir.css";
import type { ControlCompartir } from "./useCompartirPlan";

const laminas = (n: number) => `${formatoConteo(n)} ${n === 1 ? "lámina" : "láminas"}`;

/** Resumen del paquete inspeccionado: "2 de 3 bases compatibles, 52 láminas y 1 advertencia". */
export function textoResumenPaquete(compatibles: number, bases: number, nLaminas: number, advertencias: number): string {
  const adv = advertencias === 1 ? "1 advertencia" : `${formatoConteo(advertencias)} advertencias`;
  return `${formatoConteo(compatibles)} de ${formatoConteo(bases)} ${bases === 1 ? "base compatible" : "bases compatibles"}, ${laminas(nLaminas)} y ${adv}`;
}

export function PlanPortatilContenido({ control }: { control: ControlCompartir }) {
  const { estado, disponibilidad, basesElegidas } = control;
  const entrega = control.entregas.plan;
  const exportando = entrega.estado.fase === "en_curso";
  const d = disponibilidad.planPortatil;
  const motivoId = useId();
  const archivoRef = useRef<HTMLInputElement>(null);
  const plan = estado.planInspeccionado;
  const nBases = basesElegidas.length;
  const describe = d.habilitado ? undefined : motivoId;
  const enDialogo = useEnDialogoCompartir();
  const inspeccionando = estado.ocupado === "inspeccionar-plan";

  const acciones = (
    <div className="pulso-f6-compartir-botones">
      <PulsoButton variant="secondary" onClick={() => void control.exportarPlan()} aria-describedby={describe}
        disabled={!d.habilitado || exportando}>
        <Download size={14} aria-hidden="true" />
        Exportar plan
      </PulsoButton>
      <PulsoButton variant="secondary" onClick={() => archivoRef.current?.click()} aria-describedby={describe}
        disabled={!d.habilitado || inspeccionando} aria-busy={inspeccionando || undefined}>
        {inspeccionando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <Upload size={14} aria-hidden="true" />}
        Importar plan
      </PulsoButton>
      <input
        ref={archivoRef}
        type="file"
        hidden
        tabIndex={-1}
        aria-hidden="true"
        accept=".pulso-graficos.zip,.zip,application/zip"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void control.inspeccionarPlan(file);
        }}
      />
    </div>
  );

  return (
    <div className={enDialogo ? "pulso-f6-compartir-plan" : "pulso-gv2-share-package"}>
      {/* En el diálogo el título y la descripción los da la cabecera del kit y las acciones van al pie; en el popover
          del Editor anterior siguen en la tarjeta. */}
      {enDialogo ? <AccionesCompartir>{acciones}</AccionesCompartir> : (
        <div className="pulso-gv2-share-package-head">
          <div className="pulso-gv2-share-package-copy">
            <strong>Plan portátil</strong>
            <small>Composición, estilos y ajustes del informe.</small>
          </div>
          {acciones}
        </div>
      )}

      {entrega.estado.fase !== "inactiva" && (
        <div className="pulso-gv2-share-entrega">
          <ContenedorEntregable estado={entrega.estado} forma="bloque" onCerrar={entrega.cerrar} />
        </div>
      )}

      {!d.habilitado && <MotivoNoDisponible id={motivoId} motivo={d.motivo} />}

      {enDialogo && d.habilitado && !plan && entrega.estado.fase === "inactiva" && (
        <EstadoVacio
          icono={<Package size={18} />}
          titulo="Ningún paquete importado"
          descripcion="Importa un .pulso-graficos.zip para ver qué bases actualiza antes de aplicarlo."
        />
      )}

      {d.habilitado && plan && (
        <>
          <div className="pulso-gv2-share-inspect-summary">
            <span>
              {textoResumenPaquete(plan.summary.n_compatible, plan.summary.n_bases, plan.manifest.n_slides, plan.summary.n_warnings)}
            </span>
            <span>{plan.filename}</span>
          </div>

          <div className="pulso-gv2-share-plan-table" role="group" aria-label="Bases del paquete">
            <div className="pulso-gv2-share-plan-row is-head" aria-hidden="true">
              <span>Base</span>
              <span>Actualmente</span>
              <span>Después de aplicar</span>
              <span>Preguntas que faltan</span>
            </div>
            {plan.bases.map((base, index) => {
              const missing = base.impact.missing_variables;
              const checked = Boolean(estado.seleccionBases[base.base_name] && !base.blocking);
              return (
                <label
                  key={base.base_name}
                  className={`pulso-gv2-share-plan-row${base.blocking ? " is-blocked" : ""}${index === plan.bases.length - 1 ? " is-last" : ""}`}
                >
                  <span>
                    <PulsoSwitch
                      size="sm"
                      checked={checked}
                      disabled={base.blocking}
                      onCheckedChange={(on) => control.elegirBase(base.base_name, on)}
                      ariaLabel={base.base_label || base.base_name}
                    />
                    <strong className="pulso-gv2-share-cell-title">{base.base_label || base.base_name}</strong>
                    <small className="pulso-gv2-share-cell-muted">{base.base_name}</small>
                  </span>
                  <span>
                    <strong className="pulso-gv2-share-cell-title">{laminas(base.current.n_slides)}</strong>
                    <small className="pulso-gv2-share-cell-muted">Formulario y respuestas se conservan</small>
                  </span>
                  <span>
                    <strong className="pulso-gv2-share-cell-title">
                      {formatoConteo(base.incoming.n_slides_applicable)} de {laminas(base.incoming.n_slides_total)}
                    </strong>
                    <small className="pulso-gv2-share-cell-muted">
                      {missing.length > 0 ? "Las preguntas que faltan quedan vacías" : "Sin preguntas faltantes"}
                    </small>
                  </span>
                  <span>
                    {missing.length === 0 ? (
                      <small className="pulso-gv2-share-cell-muted">Ninguna</small>
                    ) : (
                      <small className="pulso-gv2-share-warning">
                        {missing.slice(0, 4).map((v) => `${v.code}: ${v.label}`).join(", ")}
                        {missing.length > 4 ? ` y ${missing.length - 4} más` : ""}
                      </small>
                    )}
                  </span>
                </label>
              );
            })}
          </div>

          <div className="pulso-gv2-share-applybar">
            {estado.confirmarPlan ? (
              <ConfirmacionCompartir
                texto={textoConfirmarPlan(nBases)}
                ocupado={estado.ocupado === "aplicar-plan"}
                onConfirmar={() => void control.confirmarPlan()}
                onCancelar={control.cancelarConfirmacion}
              />
            ) : (
              <PulsoButton variant="primary" onClick={control.pedirConfirmarPlan} disabled={nBases === 0}>
                <Check size={14} aria-hidden="true" />
                Aplicar a {nBases === 1 ? "1 base compatible" : `${formatoConteo(nBases)} bases compatibles`}
              </PulsoButton>
            )}
          </div>
        </>
      )}
    </div>
  );
}
