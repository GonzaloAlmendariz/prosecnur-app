// La acción de la base final en el panel de la salida elegida. En territorial, el paquete para Procesamiento
// (data filtrada, XLSForm, auditoría y manifest) con su universo; en los otros modos la base se trae desde
// Procesamiento › Carga, que la valida y la codifica con su formulario.

import { useId } from "react";
import { useNavigate } from "react-router-dom";

import type { MonitoreoProcessingHandoffUniverse } from "../../../../../api/monitoreo";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { ArrowUpRight, Download } from "../../../../../vendor/lucide-react";
import { ArchivosSueltos } from "../../../entregas/ArchivosSueltos";
import { EntregaEnBloque } from "../../../entregas/EntregaEnBloque";
import { monitoreoProcessingHandoffDetail } from "../../motorDeSalidasModelo";
import { UNIVERSOS_DEL_PAQUETE, type EntregaDeProcesamiento } from "./useEntregaDeProcesamiento";
import type { MotorDeSalidas } from "./useMotorDeSalidas";

export function AccionDeLaBaseFinal({ motor, paquete }: { motor: MotorDeSalidas; paquete: EntregaDeProcesamiento }) {
  const navegar = useNavigate();
  const idMotivo = useId();
  if (motor.family !== "territorial") {
    return (
      <div className="mon-sal-acc" data-salida-accion="base-final">
        <p className="mon-sal-acc-texto">La base del corte se carga en Procesamiento con su formulario, para validarla y codificarla.</p>
        <div className="mon-sal-acc-botones">
          <PulsoButton variant="secondary" size="sm" nav onClick={() => navegar("/carga")}>
            <ArrowUpRight size={14} aria-hidden="true" /> Ir a Carga
          </PulsoButton>
        </div>
      </div>
    );
  }
  const { entrega, universo, elegirUniverso, sueltos, descargar } = paquete;
  const detalle = paquete.paquete ? monitoreoProcessingHandoffDetail(paquete.paquete) : "";
  const motivo = motor.canGenerateProcessingPackage ? undefined : "Sincroniza un corte con respuestas antes de armar el paquete.";
  return (
    <div className="mon-sal-acc" data-salida-accion="base-final">
      <PulsoField label="Respuestas del paquete">
        <PulsoSelect
          size="sm"
          value={universo}
          disabled={entrega.enCurso}
          onValueChange={(valor) => elegirUniverso(valor as MonitoreoProcessingHandoffUniverse)}
          options={UNIVERSOS_DEL_PAQUETE.map((u) => ({ value: u.valor, label: u.rotulo }))}
        />
      </PulsoField>
      <div className="mon-sal-acc-botones">
        <PulsoButton
          variant="primary"
          size="sm"
          disabled={!motor.canGenerateProcessingPackage || entrega.enCurso}
          aria-describedby={motivo ? idMotivo : undefined}
          onClick={descargar}
        >
          <Download size={14} aria-hidden="true" /> Descargar paquete
        </PulsoButton>
      </div>
      {motivo ? <p id={idMotivo} className="mon-sal-acc-motivo">{motivo}</p> : null}
      <EntregaEnBloque
        entrega={entrega}
        pie={paquete.paquete && entrega.estado.fase === "lista" ? (
          <>
            {detalle ? <span className="mon-entrega-nota">{detalle}</span> : null}
            <ArchivosSueltos archivos={sueltos} etiqueta="Archivos sueltos del paquete para Procesamiento" />
          </>
        ) : undefined}
      />
    </div>
  );
}
