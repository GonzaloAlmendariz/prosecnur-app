// Salida a campo › Asignación y Preparación › Operadores: el cambio de reparto antes de aplicarlo. Con la campaña en
// curso nada se mueve sin verlo aquí: cuántos casos tiene, recibe y tendrá cada operador y, si se pide, cuáles son.

import { useState } from "react";

import type { CambioDeOperador, CasoQueCambia, RepartoPrevio } from "../../../api/materialTelefonicaRepartoVigente";
import { Alert } from "../../../components/Alert";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { EstadoChip } from "../../../components/EstadoChip";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";
import { filasDelCambio, pendientesDelCambio, resumenDelCambio } from "./modeloCambioDeReparto";

type Props = {
  titulo: string;
  /** `null` mientras se calcula. */
  previa: RepartoPrevio | null;
  error?: string;
  aplicando: boolean;
  onAplicar: () => void;
  onCancelar: () => void;
};

const cifra = (id: string, encabezado: string, de: (o: CambioDeOperador) => number): PulsoTableColumna<CambioDeOperador> => ({
  id, encabezado, ancho: 110, tipo: "cifra", valor: de,
  celda: (o) => (id === "nuevos" ? <b>{formatoConteo(de(o))}</b> : <span className={de(o) ? undefined : "rec-tel-asg-cero"}>{formatoConteo(de(o))}</span>),
});

const COLUMNAS: PulsoTableColumna<CambioDeOperador>[] = [
  { id: "operador", encabezado: "Operador", ancho: 200, celda: (o) => o.operador, valor: (o) => o.operador },
  cifra("actuales", "Casos actuales", (o) => o.actuales),
  cifra("entrega", "Entrega", (o) => o.entrega),
  cifra("recibe", "Recibe", (o) => o.recibe),
  cifra("nuevos", "Casos nuevos", (o) => o.nuevos),
];

const CASOS: PulsoTableColumna<CasoQueCambia>[] = [
  { id: "caso", encabezado: "Caso", ancho: 130, celda: (c) => c.caso, valor: (c) => c.caso },
  { id: "cuota", encabezado: "Cuota", ancho: 120, celda: (c) => c.cuota, valor: (c) => c.cuota },
  { id: "de", encabezado: "Operador actual", ancho: 160, celda: (c) => c.de || "Sin operador", valor: (c) => c.de },
  { id: "a", encabezado: "Operador nuevo", ancho: 160, celda: (c) => c.a || "Sin operador", valor: (c) => c.a },
  { id: "intentos", encabezado: "Intentos", ancho: 90, tipo: "cifra", celda: (c) => formatoConteo(c.intentos), valor: (c) => c.intentos },
  { id: "status", encabezado: "Último status", ancho: 170, celda: (c) => c.status, valor: (c) => c.status },
];

export function CambioDeReparto({ titulo, previa, error, aplicando, onAplicar, onCancelar }: Props) {
  const [conCasos, setConCasos] = useState(false);
  const pendientes = previa ? pendientesDelCambio(previa) : [];
  return (
    <Panel
      className="rec-tel-tarjeta rec-tel-asg-bloque rec-tel-cambio"
      data-qa-geometry-member
      title={titulo}
      actions={<EstadoChip label="Sin aplicar" tone="warn" />}
    >
      <div className="rec-tel-cambio-cuerpo">
        {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
        {!previa && !error ? <CargaDeBloque label="Calculando qué casos cambian" /> : null}
        {previa ? (
          <>
            <p className="rec-tel-cambio-resumen" role="status">{resumenDelCambio(previa)}</p>
            {pendientes.length ? <Alert kind="warn">{pendientes.join(" ")}</Alert> : null}
            <PulsoTable columnas={COLUMNAS} filas={filasDelCambio(previa)} idDeFila={(o) => o.operador} ariaLabel="Casos por operador antes y después del cambio" densidad="compacta" />
            {conCasos ? (
              <PulsoTable columnas={CASOS} filas={previa.casos} idDeFila={(c) => c.caso} ariaLabel="Casos que cambian de operador" densidad="compacta" altoMaximo={320} />
            ) : null}
            {previa.cambian ? <p className="rec-terr-nota">En una hoja de llamadas ya compartida, el operador se cambia en la columna Responsable. Los intentos, el status y la observación de cada caso se conservan.</p> : null}
          </>
        ) : null}
        <div className="rec-tel-asg-acciones">
          <PulsoButton variant="ghost" size="sm" disabled={aplicando} onClick={onCancelar}>Cancelar</PulsoButton>
          {previa?.cambian ? (
            <PulsoButton variant="secondary" size="sm" aria-expanded={conCasos} onClick={() => setConCasos((v) => !v)}>
              {conCasos ? "Ocultar los casos" : `Ver ${formatoConteoDe(previa.cambian, "caso", "casos")}`}
            </PulsoButton>
          ) : null}
          <PulsoButton variant="primary" size="sm" disabled={!previa || aplicando} onClick={onAplicar}>Aplicar</PulsoButton>
        </div>
      </div>
    </Panel>
  );
}
