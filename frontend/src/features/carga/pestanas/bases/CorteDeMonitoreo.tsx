// "Corte de Monitoreo" en el inspector de una base: las respuestas de la base y las que cuentan en el corte vigente.
// Actualizar la base siempre lo decide una persona.

import { useState } from "react";
import { apiCargaMantenerBase, type BaseFrenteAlCorte, type CambioDeCaso, type CasoDistinto } from "../../../../api/cargaCorteMonitoreo";
import { Dialog } from "../../../../components/Dialog";
import { EstadoChip } from "../../../../components/EstadoChip";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { ErrorBlock } from "../../../../components/States";
import { fechaConHora, fechaCorta } from "../../../../lib/formatoFecha";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { GitCompareArrows, RefreshCw } from "../../../../vendor/lucide-react";
import type { CorteDeMonitoreoLeido } from "./useCorteDeMonitoreo";

const CAMBIO: Record<CambioDeCaso, string> = {
  nueva: "Nueva en el corte",
  no_cuenta: "Dejó de contar",
  retirada: "Ya no está en el corte",
};

const COLUMNAS: PulsoTableColumna<CasoDistinto>[] = [
  { id: "caso", encabezado: "Caso", ancho: 310, celda: (c) => <code>{c.caso}</code>, valor: (c) => c.caso },
  { id: "cambio", encabezado: "Cambio", ancho: 160, celda: (c) => CAMBIO[c.cambio], valor: (c) => CAMBIO[c.cambio] },
  { id: "motivo", encabezado: "Motivo", ancho: 190, celda: (c) => c.motivo, valor: (c) => c.motivo },
];

/** "495 respuestas que cuentan", "1 respuesta que cuenta". */
const queCuentan = (n: number) => (n === 1 ? "1 respuesta que cuenta" : `${formatoConteoDe(n, "respuesta")} que cuentan`);

/** Lo distinto por tipo de cambio: "15 nuevas, 3 que dejaron de contar y 1 que ya no está". */
export function resumenDeDiferencias(b: Pick<BaseFrenteAlCorte, "nuevas" | "noCuentan" | "retiradas">): string {
  const partes = [
    b.nuevas ? formatoConteoDe(b.nuevas, "nueva") : "",
    b.noCuentan ? `${b.noCuentan} que ${b.noCuentan === 1 ? "dejó" : "dejaron"} de contar` : "",
    b.retiradas ? `${b.retiradas} que ya no ${b.retiradas === 1 ? "está" : "están"}` : "",
  ].filter(Boolean);
  return partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}` : partes[0] ?? "";
}

export function CorteDeMonitoreo({ base, etiqueta, leido, ocupado, onActualizar }: {
  base: string;
  etiqueta: string;
  leido: CorteDeMonitoreoLeido;
  ocupado: boolean;
  /** Trae el corte sobre la base, con su confirmación. */
  onActualizar: (comparada: BaseFrenteAlCorte) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const comparacion = leido.comparacion;
  const comparada = comparacion?.bases.find((b) => b.base === base);
  if (!comparacion?.corte) return null;

  if (comparacion.pendiente) {
    return (
      <div className="pulso-bases-corte">
        <p className="pulso-bases-dato">Corte del {fechaConHora(comparacion.corte)}</p>
        {leido.error ? <ErrorBlock label="No se pudo comparar" detail={leido.error} /> : null}
        <div className="pulso-bases-acciones">
          <PulsoButton variant="secondary" size="sm" disabled={ocupado || leido.comparando} onClick={leido.comparar}>
            <GitCompareArrows size={13} aria-hidden="true" />{leido.comparando ? "Comparando" : "Comparar con el corte"}
          </PulsoButton>
        </div>
      </div>
    );
  }
  if (!comparada) return null;

  const mantener = async () => {
    setGuardando(true);
    setError("");
    try {
      await apiCargaMantenerBase(base);
      leido.marcarMantenida(base);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setGuardando(false);
    }
  };
  const actualizar = comparada.deMonitoreo ? (
    <PulsoButton variant="primary" size="md" disabled={ocupado} onClick={() => { setAbierto(false); onActualizar(comparada); }}>
      <RefreshCw size={14} aria-hidden="true" />Actualizar la base
    </PulsoButton>
  ) : null;
  const total = comparada.nuevas + comparada.noCuentan + comparada.retiradas;

  return (
    <div className="pulso-bases-corte">
      <dl className="pulso-bases-hechos">
        <div>
          <dt>Esta base</dt>
          <dd>{formatoConteoDe(comparada.respuestas, "respuesta")}</dd>
        </div>
        <div>
          <dt>Corte del {fechaCorta(comparacion.corte)}</dt>
          <dd>{queCuentan(comparada.corteRespuestas)}</dd>
        </div>
      </dl>
      <div className="pulso-bases-corte-estado">
        {comparada.coincide
          ? <EstadoChip label="Al día con el corte" tone="success" />
          : comparada.mantenida
            ? <EstadoChip label="Se mantiene esta base" tone="neutral" detail="La diferencia vuelve a mostrarse con el siguiente corte." />
            : <EstadoChip label="Distinta del corte de Monitoreo" tone="warn" />}
      </div>
      {error ? <ErrorBlock label="No se pudo guardar" detail={error} /> : null}
      {comparada.coincide ? null : (
        <div className="pulso-bases-acciones">
          <PulsoButton variant="secondary" size="sm" aria-haspopup="dialog" onClick={() => setAbierto(true)}>
            <GitCompareArrows size={13} aria-hidden="true" />Ver las diferencias
          </PulsoButton>
          {comparada.mantenida ? null : (
            <PulsoButton variant="ghost" size="sm" disabled={ocupado || guardando} onClick={() => void mantener()}>
              Mantener esta base
            </PulsoButton>
          )}
        </div>
      )}
      <Dialog
        open={abierto}
        onOpenChange={setAbierto}
        title="Diferencias con el corte de Monitoreo"
        subtitle={`${etiqueta}, corte del ${fechaConHora(comparacion.corte)}`}
        icon={<GitCompareArrows size={18} aria-hidden="true" />}
        alto={comparada.identificador ? "fijo" : "contenido"}
        footer={actualizar}
      >
        <div className="pulso-bases-corte-detalle">
          {comparada.identificador ? (
            <>
              <p className="pulso-bases-dato">
                {resumenDeDiferencias(comparada)}.
                {comparada.casos.length < total ? ` Se listan los primeros ${comparada.casos.length} casos.` : ""}
              </p>
              <PulsoTable
                columnas={COLUMNAS}
                filas={comparada.casos}
                idDeFila={(c) => `${c.cambio}:${c.caso}`}
                ariaLabel="Casos distintos entre la base y el corte"
                densidad="compacta"
              />
            </>
          ) : (
            <p className="pulso-bases-dato">
              La base y el corte no comparten un identificador de caso. Solo se compararon los totales: {formatoConteoDe(comparada.respuestas, "respuesta")} en la base y {queCuentan(comparada.corteRespuestas)} en el corte.
            </p>
          )}
          {comparada.deMonitoreo ? null : (
            <p className="pulso-bases-dato">Esta base vino de un archivo. Para usar el corte, se elige Monitoreo en "Cambiar la fuente".</p>
          )}
        </div>
      </Dialog>
    </div>
  );
}
