/**
 * Qué capítulos del sustento metodológico se pueden escribir hoy.
 *
 * Vive en Entregables porque es donde alguien pediría el documento, y la
 * pregunta que hay que poder contestar ahí es si el documento estaría completo.
 *
 * No es una barra de progreso: **separa lo que falta por trabajo de lo que
 * falta por depender de otro módulo**. Mezclarlos haría parecer que el
 * documento avanza cuando no puede, que es la forma habitual en que un
 * indicador de cobertura miente.
 */
import { BookOpen, Check, Circle, ExternalLink } from "../../../../vendor/lucide-react";
import { resumenSustento, seccionesSustento } from "./sustentoSecciones";
import type { CalcMuestraAulasState, CalcMuestraEstudio, CalcMuestraWorkspace } from "../../../../api/client";
import "./sustentoCobertura.css";
import { fmtInt } from "../../sharedCore";
import { Panel } from "../../../../components/Panel";

export function SustentoCoberturaCard({
  estudio,
  workspace,
  aulasState,
}: {
  estudio: CalcMuestraEstudio | null | undefined;
  workspace: CalcMuestraWorkspace | null | undefined;
  aulasState: CalcMuestraAulasState | null | undefined;
}) {
  const secciones = seccionesSustento({ estudio, workspace, aulasState });
  const r = resumenSustento(secciones);

  return (
    <Panel
      className="cmv2-sustento"
      aria-labelledby="cmv2-sustento-titulo"
      title={<span id="cmv2-sustento-titulo">El sustento metodológico, capítulo por capítulo</span>}
      hint="Qué se puede escribir hoy y qué no"
    >
      <p className="cmv2-sustento-resumen">
        <b>{r.disponibles} de {r.total}</b> capítulos se pueden escribir con lo que el
        estudio tiene ahora.
        {r.pendientes.length > 0 && <> Faltan <b>{fmtInt(r.pendientes.length)}</b> por trabajo del propio módulo.</>}
        {r.externas.length > 0 && <> {r.externas.length === 1 ? "Uno depende" : `${fmtInt(r.externas.length)} dependen`} de otro módulo y no se resuelve{r.externas.length === 1 ? "" : "n"} trabajando acá.</>}
      </p>
      <ol className="cmv2-sustento-lista">
        {secciones.map((s) => (
          <li key={s.id} data-estado={s.disponible ? "listo" : s.origen === "externo" ? "externo" : "pendiente"}>
            <span className="cmv2-sustento-titulo" title={`${s.numero}. ${s.titulo}`}>
              <span className="cmv2-sustento-marca" aria-hidden="true">
                {s.disponible ? <Check size={13} /> : s.origen === "externo" ? <ExternalLink size={13} /> : <Circle size={13} />}
              </span>
              <span className="cmv2-sustento-nombre"><b>{s.numero}.</b> {s.titulo}</span>
            </span>
            {/* De dónde sale, en lenguaje llano (el campo literal va en title,
                para quien lo mantenga), y el motivo cuando falta: un «no
                disponible» sin razón no sirve. */}
            <small className="cmv2-sustento-detalle" title={s.disponible ? s.campo : undefined}>
              {s.disponible ? s.fuente : s.falta}
            </small>
          </li>
        ))}
      </ol>
      <small className="cmv2-sustento-nota">
        <BookOpen size={12} aria-hidden="true" /> El documento no inventa contenido:
        recoge lo que ya calculan el sustento técnico, el relato, la bitácora del
        libro y el propio motor, y lo ordena en el registro de un informe.
      </small>
    </Panel>
  );
}
