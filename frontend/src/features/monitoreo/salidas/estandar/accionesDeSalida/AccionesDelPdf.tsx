// Las acciones de los dos PDF en el panel de la salida elegida: el de avance (con su portada donde el reporte la
// dibuja) y el de producción (con el título de su portada). Los jobs y sus parámetros son los del motor
// (`useMotorDeSalidas`); el estado del job se sigue en el contenedor del kit, dentro del panel.

import { useId, useState } from "react";

import type { MonitoreoPortadaPdf } from "../../../../../api/monitoreo";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../../../components/PulsoField";
import { PulsoInput } from "../../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { ChevronDown, Download, UsersRound } from "../../../../../vendor/lucide-react";
import { EntregaEnBloque } from "../../../entregas/EntregaEnBloque";
import { CAMPOS_DE_PORTADA } from "../../TarjetaPdfDeAvance";
import { OpcionDeSegmentos, useSegmentosDelPdf } from "./OpcionDeSegmentos";
import type { MotorDeSalidas } from "./useMotorDeSalidas";

/** "Incluir metas": gobierna las secciones de cuotas de los PDF y de los Sheets; es uno solo para todas las salidas. */
export function InterruptorDeMetas({ motor }: { motor: MotorDeSalidas }) {
  if (!motor.ofreceMetasOpcionales) return null;
  return (
    <PulsoSwitch
      size="sm"
      checked={motor.includeTargets}
      onCheckedChange={motor.alternarMetas}
      disabled={!motor.hasSnapshot || motor.pdf.enCurso || motor.produccion.enCurso || motor.otraOperacion}
      label="Incluir metas"
    />
  );
}

/** Por qué no se puede: una línea bajo el botón, enlazada a él para el lector de pantalla. */
function Motivo({ id, texto }: { id: string; texto?: string }) {
  if (!texto) return null;
  return <p id={id} className="mon-sal-acc-motivo">{texto}</p>;
}

export function AccionDelPdfDeAvance({ motor, portada, alCambiarPortada }: {
  motor: MotorDeSalidas;
  /** La portada vive en la portada de Salidas: no se pierde al mirar otra salida. */
  portada: MonitoreoPortadaPdf;
  alCambiarPortada: (portada: MonitoreoPortadaPdf) => void;
}) {
  const [portadaAbierta, setPortadaAbierta] = useState(false);
  const idMotivo = useId();
  const idCampos = useId();
  const { pdf } = motor;
  const escritos = Object.values(portada).filter((v) => (v ?? "").trim() !== "").length;
  const motivo = motor.canGeneratePdf ? undefined : motor.motivoPdfBloqueado;
  // Acreditación: los cortes de Avance › Por segmento, como sección opcional del PDF.
  const conSegmentos = motor.family === "acreditacion";
  const segmentos = useSegmentosDelPdf(conSegmentos && motor.hasSnapshot);
  return (
    <div className="mon-sal-acc" data-salida-accion="pdf-cliente">
      {motor.ofreceMetasOpcionales ? <div className="mon-sal-acc-opciones"><InterruptorDeMetas motor={motor} /></div> : null}
      {conSegmentos ? <OpcionDeSegmentos segmentos={segmentos} deshabilitado={!motor.hasSnapshot || pdf.enCurso} /> : null}
      {motor.ofrecePortada ? (
        <div className="mon-sal-acc-portada">
          <button
            type="button"
            className="mon-sal-acc-desplegar"
            data-estilo-propio
            aria-expanded={portadaAbierta}
            aria-controls={idCampos}
            onClick={() => setPortadaAbierta((v) => !v)}
          >
            <ChevronDown size={14} aria-hidden="true" />
            <span>Portada del PDF</span>
            <small>
              {escritos
                ? `${formatoConteo(escritos)} de ${formatoConteo(CAMPOS_DE_PORTADA.length)} escritos`
                : "Se completa con los datos del corte"}
            </small>
          </button>
          {portadaAbierta ? (
            <div id={idCampos} className="mon-sal-acc-campos-portada">
              <PulsoFieldRow geometryGroup="monitoreo-salidas/pdf/portada" ariaLabel="Portada del PDF" role="group">
                {CAMPOS_DE_PORTADA.map((campo) => (
                  <PulsoField key={campo.clave} label={campo.rotulo} className={campo.ancho === "completo" ? "is-completo" : undefined}>
                    <PulsoInput
                      size="sm"
                      value={portada[campo.clave] ?? ""}
                      maxLength={campo.tope}
                      placeholder={campo.ejemplo}
                      disabled={pdf.enCurso}
                      onChange={(event) => alCambiarPortada({ ...portada, [campo.clave]: event.target.value })}
                    />
                  </PulsoField>
                ))}
              </PulsoFieldRow>
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="mon-sal-acc-botones">
        <PulsoButton
          variant="primary"
          size="sm"
          disabled={!motor.canGeneratePdf || pdf.enCurso}
          aria-describedby={motivo ? idMotivo : undefined}
          onClick={() => { void pdf.ejecutar(() => motor.generatePdf(motor.ofrecePortada ? portada : undefined, conSegmentos ? segmentos.elegidos : [])); }}
        >
          <Download size={14} aria-hidden="true" /> Generar PDF
        </PulsoButton>
      </div>
      <Motivo id={idMotivo} texto={motivo} />
      <EntregaEnBloque entrega={pdf} />
    </div>
  );
}

export function AccionDeProduccion({ motor, titulo, alCambiarTitulo }: {
  motor: MotorDeSalidas;
  /** `null` mientras nadie lo escribe: vale el título sugerido. */
  titulo: string | null;
  alCambiarTitulo: (titulo: string) => void;
}) {
  const idMotivo = useId();
  const { produccion } = motor;
  const valor = titulo ?? motor.productionDefaultTitle;
  const motivo = motor.hasSnapshot ? undefined : "Sincroniza un corte antes de generar producción.";
  return (
    <div className="mon-sal-acc" data-salida-accion="pdf-produccion">
      {motor.ofreceMetasOpcionales ? <div className="mon-sal-acc-opciones"><InterruptorDeMetas motor={motor} /></div> : null}
      <PulsoField label="Título del PDF" hint="Va en la portada y en el encabezado. Ordenado por apellido, con el detalle de cada responsable.">
        <PulsoInput
          size="sm"
          value={valor}
          maxLength={140}
          placeholder={motor.productionDefaultTitle}
          disabled={produccion.enCurso}
          onChange={(event) => alCambiarTitulo(event.target.value)}
        />
      </PulsoField>
      <div className="mon-sal-acc-botones">
        <PulsoButton
          variant="primary"
          size="sm"
          disabled={!motor.canGenerateProductionPdf || produccion.enCurso}
          aria-describedby={motivo ? idMotivo : undefined}
          onClick={() => { void produccion.ejecutar(() => motor.generateProductionPdf(valor.trim() || motor.productionDefaultTitle)); }}
        >
          <UsersRound size={14} aria-hidden="true" /> {motor.productionCopy.button}
        </PulsoButton>
      </div>
      <Motivo id={idMotivo} texto={motivo} />
      <EntregaEnBloque entrega={produccion} />
    </div>
  );
}
