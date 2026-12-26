import { useEffect, useState } from "react";
import {
  apiV2ExplorarDiferencias,
  apiV2ExplorarUnivariado,
  type CambioDeLimpieza,
  type ExplorarDiferencias,
} from "../../../../api/validacion";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { ErrorBlock, LoadingBlock } from "../../../../components/States";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { filasDeMedidas, resumenDeDiferencias, type FilaDeMedida } from "./diferenciasModelo";

type Lectura = { variable: string; medidas: FilaDeMedida[]; dif: ExplorarDiferencias };

const valor = (f: FilaDeMedida, texto: string) => (f.cambia ? <strong>{texto}</strong> : texto);

const MEDIDAS: PulsoTableColumna<FilaDeMedida>[] = [
  { id: "medida", encabezado: "Medida", ancho: 240, celda: (f) => <span title={f.medida}>{f.medida}</span> },
  { id: "recibida", encabezado: "Base recibida", ancho: 140, tipo: "cifra", celda: (f) => valor(f, f.recibida) },
  { id: "limpia", encabezado: "Base limpia", ancho: 140, tipo: "cifra", celda: (f) => valor(f, f.limpia) },
];

const vacio = (texto: string) => texto || "Sin respuesta";

const CAMBIOS: PulsoTableColumna<CambioDeLimpieza>[] = [
  { id: "caso", encabezado: "Caso", ancho: 100, celda: (c) => c.caso, valor: (c) => c.caso },
  { id: "recibido", encabezado: "Recibido", ancho: 120, celda: (c) => <span title={vacio(c.recibido)}>{vacio(c.recibido)}</span>, valor: (c) => c.recibido },
  { id: "limpio", encabezado: "Limpio", ancho: 110, celda: (c) => <span title={vacio(c.limpio)}>{vacio(c.limpio)}</span>, valor: (c) => c.limpio },
  { id: "motivo", encabezado: "Motivo", ancho: 260, celda: (c) => <span title={c.motivo}>{c.motivo || "Sin motivo escrito"}</span>, valor: (c) => c.motivo },
];

/** La pregunta en las dos bases y los casos cuyo valor cambió la limpieza. Solo lectura. */
export default function DiferenciasDeLaPregunta({ baseNombre, variable, cierre }: {
  baseNombre: string | null;
  variable: string;
  cierre: string | null;
}) {
  const [lectura, setLectura] = useState<Lectura | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let vivo = true;
    setError("");
    Promise.all([
      apiV2ExplorarUnivariado(variable, baseNombre, {}, "raw"),
      apiV2ExplorarUnivariado(variable, baseNombre, {}, "final"),
      apiV2ExplorarDiferencias(baseNombre, variable),
    ])
      .then(([recibida, limpia, dif]) => {
        if (vivo) setLectura({ variable, medidas: filasDeMedidas(recibida, limpia), dif });
      })
      .catch((e: Error) => { if (vivo) setError(e.message); });
    return () => { vivo = false; };
  }, [baseNombre, variable, cierre]);

  if (error) return <ErrorBlock label="No se pudieron comparar las dos bases" detail={error} />;
  if (!lectura || lectura.variable !== variable) return <LoadingBlock variant="inline" label="Comparando las dos bases" />;
  const { dif, medidas } = lectura;
  return (
    <div className="vx-diferencias">
      <PulsoTable columnas={MEDIDAS} filas={medidas} idDeFila={(f) => f.medida} ariaLabel="Medidas en las dos bases" densidad="compacta" />
      <p className="vx-diferencias-resumen">
        {dif.comparable
          ? resumenDeDiferencias(dif)
          : "Los casos no se pueden comparar uno por uno porque el proyecto no guarda la fila de origen de cada uno. Se guarda al volver a cerrar la base."}
      </p>
      {dif.cambios.length > 0 && (
        <PulsoTable columnas={CAMBIOS} filas={dif.cambios} idDeFila={(c) => String(c.fila)} ariaLabel="Casos que cambiaron" densidad="compacta" />
      )}
      {dif.n_cambios > dif.cambios.length && (
        <p className="vx-diferencias-resumen">Se muestran los primeros {formatoConteo(dif.cambios.length)}. El registro de decisiones los trae todos.</p>
      )}
    </div>
  );
}
