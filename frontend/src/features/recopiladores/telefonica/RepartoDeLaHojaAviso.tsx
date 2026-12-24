// Salida a campo › Asignación: el reparto de Material frente al que ya trae la hoja de llamadas según la última lectura
// de Monitoreo (collection_telefonica_casos.R). Se toma el de la hoja o se conserva el de Material; las dos decisiones
// se deshacen aquí mismo.

import { useEffect, useState } from "react";

import { apiConservarRepartoDeMaterial, apiRevisionTelefonica, type DiferenciaConLaHoja, type RepartoDeLaHoja } from "../../../api/materialTelefonicaCasos";
import type { AsignacionTelefonica, ConfigDelReparto } from "../../../api/materialTelefonicaReparto";
import { Alert } from "../../../components/Alert";
import { errorLegible } from "../../../components/entregables/generacionModelo";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { fechaConHora } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { AlertTriangle } from "../../../vendor/lucide-react";
import { conteoDe, enumerar } from "./modeloAsignacion";

type Props = {
  campaignId: string;
  datos: ConfigDelReparto;
  vigente: AsignacionTelefonica;
  guardando: boolean;
  pedir: (asignacion: AsignacionTelefonica, responsables?: readonly string[]) => void;
};

const COLUMNAS: PulsoTableColumna<DiferenciaConLaHoja>[] = [
  { id: "cuota", encabezado: "Cuota", ancho: 180, celda: (d) => d.cuota, valor: (d) => d.cuota },
  { id: "casos", encabezado: "Casos", ancho: 80, tipo: "cifra", celda: (d) => formatoConteo(d.casos), valor: (d) => d.casos },
  { id: "hoja", encabezado: "En la hoja", ancho: 200, celda: (d) => d.enLaHoja, valor: (d) => d.enLaHoja },
  { id: "material", encabezado: "En Material", ancho: 320, celda: (d) => (d.enMaterial.length ? enumerar(d.enMaterial) : "Sin operadores"), valor: (d) => d.enMaterial.join(", ") },
];

export function RepartoDeLaHojaAviso({ campaignId, datos, vigente, guardando, pedir }: Props) {
  const [reparto, setReparto] = useState<RepartoDeLaHoja | null>(null);
  const [antes, setAntes] = useState<{ asignacion: AsignacionTelefonica; responsables: string[] } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const ctl = new AbortController();
    // Sin esta lectura la asignación funciona igual: la comparación solo se muestra cuando se pudo hacer.
    apiRevisionTelefonica(campaignId, ctl.signal).then((r) => setReparto(r.reparto)).catch(() => undefined);
    return () => ctl.abort();
  }, [campaignId, datos.revision]);

  const conservar = (huella: string) => {
    setError("");
    apiConservarRepartoDeMaterial(campaignId, huella)
      .then((r) => setReparto(r.reparto))
      .catch((e: unknown) => setError(e instanceof Error ? errorLegible(e).causa : "No se pudo guardar la decisión."));
  };

  if (antes) {
    return (
      <Alert kind="info" acciones={(
        <PulsoButton variant="secondary" size="sm" disabled={guardando} onClick={() => { pedir(antes.asignacion, antes.responsables); setAntes(null); }}>Deshacer</PulsoButton>
      )}>
        Los operadores de cada cuota son los de la hoja de llamadas.
      </Alert>
    );
  }
  if (!reparto?.disponible || reparto.casos === 0) return null;
  const cuenta = `${conteoDe(reparto.casos, "caso lo trabaja", "casos los trabaja", formatoConteo)} otra persona en la hoja de llamadas`;
  if (reparto.conservado) {
    return (
      <Alert kind="info" acciones={<PulsoButton variant="secondary" size="sm" onClick={() => conservar("")}>Ver diferencias</PulsoButton>}>
        {`${cuenta}. Se conserva el reparto de Material.`}
      </Alert>
    );
  }
  const tomar = () => {
    setAntes({ asignacion: vigente, responsables: datos.responsables });
    pedir(
      { ...vigente, operadores_por_cuota: { ...vigente.operadores_por_cuota, ...reparto.propuesta } },
      reparto.nuevos.length ? [...datos.responsables, ...reparto.nuevos] : undefined,
    );
  };
  return (
    <Panel
      className="rec-tel-tarjeta rec-tel-asg-bloque"
      data-qa-geometry-member
      title={<><AlertTriangle size={16} aria-hidden className="rec-tel-asg-aviso-icono" /> {cuenta}</>}
      actions={(
        <span className="rec-tel-asg-acciones">
          <PulsoButton variant="primary" size="sm" disabled={guardando} onClick={tomar}>Tomar el reparto de la hoja</PulsoButton>
          <PulsoButton variant="secondary" size="sm" disabled={guardando} onClick={() => conservar(reparto.huella)}>Conservar el de Material</PulsoButton>
        </span>
      )}
    >
      <p className="rec-terr-nota">
        {`De ${conteoDe(reparto.leidos, "caso", "casos", formatoConteo)} de muestra con responsable${reparto.leidaEn ? `, según la lectura del ${fechaConHora(reparto.leidaEn)}` : ""}.`}
        {reparto.nuevos.length ? ` ${enumerar(reparto.nuevos)} no ${reparto.nuevos.length === 1 ? "está" : "están"} en Operadores y se ${reparto.nuevos.length === 1 ? "agrega" : "agregan"} al tomar el de la hoja.` : ""}
      </p>
      <PulsoTable columnas={COLUMNAS} filas={reparto.diferencias} idDeFila={(d) => `${d.cuota}\u0000${d.enLaHoja}`} ariaLabel="Diferencias de reparto con la hoja de llamadas" densidad="compacta" />
      {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
    </Panel>
  );
}
