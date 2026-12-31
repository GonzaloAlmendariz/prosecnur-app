// Telefónica › Salida a campo › Entrega al equipo: el Sheets donde los operadores anotan cada llamada (ADR 0155 §3).
// Se crea en la carpeta del estudio en Drive o en un Sheets propio pegando su enlace, y Monitoreo lo toma de Material.
// Al crearlo, el analista elige si nace con los casos (código, nombre, teléfonos y operador) o solo con sus columnas.
// Si Monitoreo ya lee un barrido en Google Sheets, la campaña lo toma tal cual (pedido de Gonzalo, 11-12): ese Sheets es
// del cliente, la app solo lo lee; "Dejar de usarlo" vuelve al propio.
//
// Contrato de Superficie: un Panel, miembro del grupo `material-campo/telefonica/salida/entrega` (intrinsic) del shell.

import { useCallback, useState, type ReactNode } from "react";

import {
  apiMaterialTelefonicaBarridoAdoptar,
  apiMaterialTelefonicaBarridoSoltar,
  apiMaterialTelefonicaSheetsDrive,
  type ConfigTelefonica,
  type ResumenBaseDeBarrido,
} from "../../../api/materialTelefonica";
import { mensajeDeError } from "../../../components/errorPresentation";
import { Panel } from "../../../components/Panel";
import { PulsoButton, PulsoButtonEnlace } from "../../../components/PulsoButton";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { fechaConAnio } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { AlertTriangle, ExternalLink, FileSpreadsheet, Link2, UploadCloud } from "../../../vendor/lucide-react";
import { BarridoEnSheets } from "./BarridoEnSheets";
import { textoDeLaDiferencia } from "./modeloComprobaciones";
import { FalloEnDrive, ResultadoEnDrive, useSubirADrive } from "./SubirADrive";

type Props = {
  config: ConfigTelefonica;
  campaignId: string;
  /** Los casos que irían al Sheets; `null` mientras se leen. */
  resumen: ResumenBaseDeBarrido | null;
  /** Hay cambios de los casos por entregar en Excel. */
  hayCambios?: boolean;
  onCambio: () => void;
};

export function SheetsDelBarrido({ config, campaignId, resumen, hayCambios = false, onCambio }: Props) {
  const { barrido } = config;
  const [conCasos, setConCasos] = useState(false);
  const [propio, setPropio] = useState(false);
  const hayCasos = resumen?.disponible === true;
  const escribir = conCasos && hayCasos;
  // Tras crear, la campaña se relee: `barrido.construido` y su enlace salen de ahí.
  const subir = useCallback(() => apiMaterialTelefonicaSheetsDrive(campaignId, escribir), [campaignId, escribir]);
  const drive = useSubirADrive(subir, onCambio);
  const tomar = useTomarDeMonitoreo(campaignId, onCambio);
  // Si las columnas alcanzan, basta con pasar los cambios: rehacer la pestaña obligaría a copiar las llamadas.
  const soloCasos = hayCambios && barrido.diferencia?.columnas.length === 0 && !barrido.diferencia.ronda;
  const interruptor = (
    <div className="rec-tel-entrega-casos">
      <PulsoSwitch
        size="sm"
        label={barrido.construido ? "Escribir los casos en la pestaña nueva" : "Escribir los casos al crearlo"}
        checked={escribir}
        disabled={!hayCasos || drive.ocupado}
        onCheckedChange={setConCasos}
      />
      <p className="rec-terr-nota">{textoDeLosCasos(resumen, escribir)}</p>
    </div>
  );
  const avisos = (
    <>
      {tomar.error ? <p className="rec-terr-error" role="alert">{tomar.error}</p> : null}
      {drive.fallo ? <FalloEnDrive fallo={drive.fallo} /> : null}
      {drive.hecho ? <ResultadoEnDrive resultado={drive.hecho} /> : null}
    </>
  );

  if (barrido.construido && barrido.url) {
    const abrir = (
      <PulsoButtonEnlace variant="primary" size="sm" href={barrido.url} target="_blank" rel="noopener noreferrer">
        <ExternalLink size={14} aria-hidden /> Abrir el Sheets
      </PulsoButtonEnlace>
    );
    return (
      <Marco
        acciones={barrido.del_cliente ? (
          <>
            <PulsoButton variant="ghost" size="sm" disabled={tomar.ocupado} onClick={tomar.soltar}>
              {tomar.ocupado ? "Soltando" : "Dejar de usarlo"}
            </PulsoButton>
            {abrir}
          </>
        ) : (
          <>
            <PulsoButton variant="secondary" size="sm" disabled={drive.ocupado} aria-busy={drive.ocupado} onClick={drive.ejecutar}
              ayuda="Agrega al Sheets las pestañas del libro que no tenga. Las que existen no se tocan.">
              {drive.ocupado ? "Revisando el Sheets" : "Crear las pestañas que falten"}
            </PulsoButton>
            {abrir}
          </>
        )}
      >
        <dl className="rec-tel-kv">
          <dt>Pestaña</dt><dd>{barrido.pestana ?? "Sin dato"}</dd>
          {barrido.actualizado_en ? <><dt>Creado</dt><dd>{fechaConAnio(barrido.actualizado_en)}</dd></> : null}
          <dt>Monitoreo</dt><dd>{barrido.conectado_en_monitoreo || barrido.monitoreo_lo_toma === "material" ? "Lee este Sheets" : "Todavía no lee este Sheets"}</dd>
        </dl>
        {barrido.del_cliente ? (
          <p className="rec-terr-nota">Es el Sheets que ya leía Monitoreo. La app no escribe en él: los casos, los operadores y los estados se llenan ahí.</p>
        ) : null}
        {barrido.diferencia ? (
          <div className="rec-tel-entrega-diferencia" role="status">
            <AlertTriangle size={14} aria-hidden />
            <span>
              <b>El Sheets no corresponde a la base actual</b>
              <span>
                {textoDeLaDiferencia(barrido.diferencia)}. {soloCasos
                  ? "En \"Archivos e impresos\" se descargan los cambios para pasarlos a la hoja, con las filas nuevas listas para pegar."
                  : "Para rehacer la pestaña sin perder lo anotado, cambia su nombre en el Sheets y pulsa \"Crear las pestañas que falten\"."}
              </span>
            </span>
          </div>
        ) : null}
        {barrido.diferencia && !soloCasos ? interruptor : null}
        {avisos}
      </Marco>
    );
  }

  const deMonitoreo = barrido.de_monitoreo;
  return (
    <Marco
      acciones={(
        <>
          {/* Con un barrido ya conectado en Monitoreo, lo primero es tomarlo; crear otro pasa a secundario. */}
          <PulsoButton variant={deMonitoreo ? "secondary" : "primary"} size="sm" disabled={drive.ocupado} aria-busy={drive.ocupado} onClick={drive.ejecutar}>
            <UploadCloud size={14} aria-hidden /> {drive.ocupado ? "Creando en Drive" : "Crear en Drive"}
          </PulsoButton>
          {deMonitoreo ? (
            <PulsoButton variant="primary" size="sm" disabled={tomar.ocupado} aria-busy={tomar.ocupado} onClick={tomar.adoptar}>
              <Link2 size={14} aria-hidden /> {tomar.ocupado ? "Tomando el Sheets" : "Usar el Sheets que lee Monitoreo"}
            </PulsoButton>
          ) : null}
        </>
      )}
    >
      <p className="rec-terr-nota">
        {deMonitoreo
          ? `Monitoreo ya lee un barrido en Google Sheets (pestaña "${deMonitoreo.pestana}"). Usarlo no escribe en ese documento.`
          : "El documento de Google donde los operadores anotan cada llamada. Queda en la carpeta del estudio en Drive y Monitoreo lo lee de ahí."}
      </p>
      {interruptor}
      {avisos}
      <div className="rec-tel-entrega-propio">
        <PulsoButton variant="ghost" size="sm" aria-expanded={propio} onClick={() => setPropio((v) => !v)}>
          {propio ? "Ocultar el Sheets propio" : "Usar un Sheets propio"}
        </PulsoButton>
        {propio ? <BarridoEnSheets campaignId={campaignId} sensibles={config.sensibles} conCasos={escribir} onHecho={onCambio} /> : null}
      </div>
    </Marco>
  );
}

/** Qué queda en el Sheets según el interruptor. */
export function textoDeLosCasos(resumen: ResumenBaseDeBarrido | null, escribir: boolean): string {
  if (!resumen) return "Leyendo los casos de la campaña.";
  if (!resumen.disponible) return `La hoja se crea sin casos. ${resumen.motivo}`;
  return escribir
    ? `${formatoConteo(resumen.casos)} ${resumen.casos === 1 ? "fila" : "filas"} con el código, el nombre, los teléfonos y el operador de cada caso. Quien tenga acceso al Sheets ve esos datos.`
    : "La hoja se crea sin casos: se copian desde la base de barrido en Excel.";
}

function Marco({ acciones, children }: { acciones: ReactNode; children: ReactNode }) {
  return (
    <Panel
      className="rec-tel-tarjeta rec-tel-entrega-sheets"
      data-entra="sube"
      data-qa-geometry-member
      title={<><FileSpreadsheet size={16} aria-hidden /> Sheets del barrido</>}
      actions={<span className="rec-tel-asg-acciones">{acciones}</span>}
    >
      {children}
    </Panel>
  );
}

/** Tomar o soltar el Sheets de barrido que Monitoreo ya lee; tras cada uno la campaña se relee. */
function useTomarDeMonitoreo(campaignId: string, onCambio: () => void) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const correr = useCallback((pedir: (id: string) => Promise<void>, mensaje: string) => {
    setOcupado(true);
    setError("");
    pedir(campaignId)
      .then(() => onCambio())
      .catch((e: unknown) => setError(mensajeDeError(e, mensaje)))
      .finally(() => setOcupado(false));
  }, [campaignId, onCambio]);
  return {
    ocupado,
    error,
    adoptar: () => correr(apiMaterialTelefonicaBarridoAdoptar, "No se pudo tomar el Sheets de Monitoreo."),
    soltar: () => correr(apiMaterialTelefonicaBarridoSoltar, "No se pudo dejar de usar el Sheets."),
  };
}
