// Enlace personal por correo en Ajustes del formulario (ver enlacePersonalModel.ts).
// Usa la geometría de Calidad de campo: misma fila, maqueta e interruptor.

import type { XlsformEditorWorkbook } from "../types";
import { Switch } from "../../../components/Switch";
import { MaquetaTipo } from "../kit";
import { aplicarEnlacePersonal, leerEnlacePersonal, NOMBRE_ENLACE } from "./enlacePersonalModel";
import "./calidadCampo.css";

export function EnlacePersonal({ workbook, onEditar }: {
  workbook: XlsformEditorWorkbook | null;
  onEditar: (mutar: (draft: XlsformEditorWorkbook) => void) => void;
}) {
  const estado = leerEnlacePersonal(workbook);
  const activo = estado.estado === "activo";
  return (
    <section className="xfcc" aria-labelledby="xfep-tit" data-testid="xlsform-enlace-personal">
      <header className="xfcc__cab">
        <span className="pulso-section-eyebrow" id="xfep-tit">Encuesta por correo</span>
      </header>
      <div className="xfcc__filas" data-qa-geometry-group="xlsform/enlace-personal" data-qa-geometry-contract="intrinsic">
        <div className="xfcc__fila" data-qa-geometry-member="">
          <span className="xfcc__maq"><MaquetaTipo baseType="hidden" ancho={52} /></span>
          <div className="xfcc__txt">
            <strong>Enlace personal</strong>
            <span>Un campo oculto que llena el enlace de cada persona, para saber quién respondió.</span>
            {activo ? <code>{NOMBRE_ENLACE}</code> : null}
          </div>
          <Switch
            checked={activo}
            disabled={estado.estado === "conflicto"}
            ariaLabel="Enlace personal"
            onToggle={() => onEditar((d) => aplicarEnlacePersonal(d, !activo))}
          />
        </div>
      </div>
      {estado.estado === "conflicto" ? <p className="xfcc__nota" role="status">{estado.causa}</p> : null}
    </section>
  );
}
