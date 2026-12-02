// Ficha de un campo de auditoría (2026-12-02): qué registra el dispositivo y, en inicio y fin, el control de tiempo
// (ocultos/modeloAuditoria.ts). No se pregunta ni se imprime: no tiene texto ni reglas que editar.

import { TriangleAlert } from "../../../vendor/lucide-react";
import { tipoPregunta } from "../kit/tiposPregunta";
import { AvisosFicha } from "../canvas/ficha/AvisosFicha";
import { CabeceraDesdeDatos } from "../canvas/ficha/CabeceraFicha";
import { CampoCodigo } from "../canvas/ficha/CampoCodigo";
import { BloqueFicha } from "../canvas/ficha/piezasFicha";
import type { DatosFicha } from "../canvas/ficha/tiposFicha";
import { insertarMetadatos } from "../state/metadatos";
import { EXPLICACION_AUDITORIA, agregarDuracion, controlDeTiempo } from "./modeloAuditoria";
import "./ocultos.css";

export function FichaAuditoria({ datos }: { datos: DatosFicha }) {
  const { node, survey, avisos, acciones } = datos;
  const base = node.typeInfo.base;
  const esTiempo = base === "start" || base === "end";
  const ctl = survey && esTiempo ? controlDeTiempo(survey) : null;
  const falta = ctl ? (!ctl.inicio ? "inicio" : !ctl.fin ? "fin" : null) : null;
  const explicacion = EXPLICACION_AUDITORIA[base] ?? `${tipoPregunta(base).nombre}: lo registra el dispositivo.`;

  return (
    <section className="xfh-caja" data-qa-geometry-group="xlsform/ficha-bloques" data-qa-geometry-contract="intrinsic">
      <CabeceraDesdeDatos datos={datos} posicion="Campo de auditoría, lo registra el dispositivo" conTipo />
      <AvisosFicha avisos={avisos} />
      <BloqueFicha titulo={esTiempo ? "Control de tiempo" : "Registro"}>
        <p className="xfo-explicacion">{explicacion}</p>
        {falta ? (
          <div className="xfh-aviso is-warn xfo-aviso" role="status">
            <TriangleAlert size={15} aria-hidden="true" />
            <div>
              <b>Falta el {falta === "inicio" ? "inicio" : "fin"}: no se podrá medir la duración</b>
              <p>La duración se calcula con la hora de inicio y la de fin de la entrevista.</p>
              <button
                type="button"
                className="xfh-boton xfo-aviso__accion"
                onClick={() => acciones.editarFormulario((d) => { insertarMetadatos(d, [falta === "inicio" ? "start" : "end"]); })}
              >
                Agregar el {falta}
              </button>
            </div>
          </div>
        ) : null}
        {ctl && !falta ? (
          <div className="xfo-duracion">
            {ctl.duracion != null ? (
              <>
                <p>La duración de la entrevista se guarda en <code>{survey ? (survey.rows[ctl.duracion]?.[survey.columns.indexOf("name")] ?? "") : ""}</code>, en minutos.</p>
                <button type="button" className="xfh-boton" onClick={() => acciones.seleccionarFila(ctl.duracion!)}>Ver el cálculo</button>
              </>
            ) : (
              <>
                <p>La base tendrá la hora de inicio y la de fin, pero no la duración.</p>
                <button type="button" className="xfh-boton" onClick={() => acciones.editarFormulario((d) => { agregarDuracion(d.survey); })}>Agregar la duración en minutos</button>
              </>
            )}
          </div>
        ) : null}
      </BloqueFicha>
      <BloqueFicha titulo="Código">
        <CampoCodigo valor={node.name} survey={survey} onCambio={(v) => acciones.campo("name", v)} />
      </BloqueFicha>
    </section>
  );
}
