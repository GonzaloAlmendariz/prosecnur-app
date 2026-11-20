// Importar una asignación hecha fuera de la app (CSV, XLSX o RDS): una fila por
// persona con su identificador, y si los hay, público, estrato, grupo de la
// prueba de horarios y brazo del correo personal. La usan la prueba de horarios
// (paso de asignación) y el correo personal. Lo importado reemplaza lo anterior.

import { useRef } from "react";

import { apiImportarAsignacion, type ImportacionDeAsignacion } from "../../../api/mailMedicion";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteo } from "../../../lib/formatoNumero";
import { FileUp, Loader2 } from "../../../vendor/lucide-react";
import { fechaHoraLegible } from "./modeloSeguimiento";
import { Resultado } from "./piezas";
import { useMedicionStore } from "./storeMedicion";
import { useOperacion } from "./useOperacion";

const plural = (n: number, a: string, b: string) => (n === 1 ? a : b);

/** Las líneas del resumen de una importación; `brazos` sólo en el correo personal. */
export function lineasDeImportacion(r: ImportacionDeAsignacion, conBrazos: boolean): string[] {
  const lineas = r.publicos.map((p) => `${p.publico}: ${formatoConteo(p.n)} ${plural(p.n, "persona", "personas")}.`);
  if (conBrazos) {
    lineas.push(`Correo personal: ${formatoConteo(r.brazo_personal)}. Control: ${formatoConteo(r.brazo_control)}.`);
  } else {
    lineas.push(`En la prueba de horarios: ${formatoConteo(r.en_prueba)} ${plural(r.en_prueba, "persona", "personas")}.`);
  }
  if (r.duplicados) lineas.push(`${formatoConteo(r.duplicados)} ${plural(r.duplicados, "fila repetida quedó fuera", "filas repetidas quedaron fuera")}.`);
  return lineas;
}

export function ImportarAsignacion({ conBrazos = false }: { conBrazos?: boolean }) {
  const importado = useMedicionStore((s) => s.estado?.importado ?? null);
  const entrada = useRef<HTMLInputElement>(null);
  const op = useOperacion<ImportacionDeAsignacion>();

  const importar = (archivo: File) => op.correr(async () => {
    const r = await apiImportarAsignacion(archivo);
    const st = useMedicionStore.getState();
    await st.cargar({ silencioso: true });
    void st.cargarResultados();
    return r;
  }, "No se pudo importar la asignación.");

  return (
    <div className="rec-med-importar" data-qa-geometry-group="material-campo/correo/seguimiento/importar" data-qa-geometry-contract="intrinsic">
      <span className="rec-seg-acciones">
        <input
          ref={entrada}
          type="file"
          accept=".csv,.xlsx,.rds,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="pulso-sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            e.target.value = "";
            if (archivo) void importar(archivo);
          }}
        />
        <PulsoButton variant="secondary" size="sm" disabled={op.corriendo} title="CSV, XLSX o RDS" onClick={() => entrada.current?.click()}>
          {op.corriendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <FileUp size={14} aria-hidden />} Importar asignación
        </PulsoButton>
        {importado && !op.resultado ? (
          <span className="rec-seg-nota">
            {importado.archivo}: {formatoConteo(importado.filas)} {plural(importado.filas, "fila", "filas")}
            {importado.en ? `, importada el ${fechaHoraLegible(importado.en)}` : ""}.
          </span>
        ) : null}
      </span>
      {op.error ? <p className="rec-seg-error" role="alert">{op.error}</p> : null}
      {op.resultado ? (
        <Resultado
          titulo={`${formatoConteo(op.resultado.filas)} ${plural(op.resultado.filas, "persona importada", "personas importadas")}.`}
          lineas={lineasDeImportacion(op.resultado, conBrazos).map((texto) => ({ texto }))}
        />
      ) : null}
    </div>
  );
}
