// Para qué se usa cada columna del Excel del cliente. R lee nombres y valores y propone un uso con su motivo; aquí se
// confirma o se corrige, y con eso queda configurada la campaña (código del caso, teléfonos, estratos y respaldo). El
// mismo diálogo corrige las columnas de una base ya leída, sin volver a subir el archivo.

import { useState } from "react";

import type { ColumnasDelExcel, ConfigTelefonica, UsoDeColumna } from "../../../api/materialTelefonica";
import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { Columns3, Loader2 } from "../../../vendor/lucide-react";
import { cambiosEnLaCampana, elegirUso, faltaEnLosUsos, USOS_DE_COLUMNA, usosPropuestos, type Usos } from "./modeloBaseCliente";

const fmt = (n: number) => n.toLocaleString("es-PE");
const OPCIONES = USOS_DE_COLUMNA.map(([value, label]) => ({ value, label }));

type Props = {
  excel: ColumnasDelExcel;
  config: ConfigTelefonica;
  /** Se corrige una base ya leída: el botón guarda en lugar de leer. */
  corrige: boolean;
  leyendo: boolean;
  error: string | null;
  onLeer: (usos: Usos) => void;
  onCancelar: () => void;
};

export function UsosDeLasColumnas({ excel, config, corrige, leyendo, error, onLeer, onCancelar }: Props) {
  const propuestos = usosPropuestos(excel.columnas);
  const [usos, setUsos] = useState<Usos>(propuestos);
  const falta = faltaEnLosUsos(usos, excel.telefonosMax);
  const cambios = cambiosEnLaCampana(config, usos);
  const accion = corrige ? "Guardar columnas" : "Leer la base";
  return (
    <Dialog
      open
      onOpenChange={(abierto) => { if (!abierto && !leyendo) onCancelar(); }}
      size="lg"
      icon={<Columns3 size={16} />}
      title="Columnas del Excel"
      subtitle={`${excel.archivo ? `${excel.archivo}: ` : ""}${excel.filas === 1 ? "1 fila" : `${fmt(excel.filas)} filas`} y ${excel.columnas.length === 1 ? "1 columna" : `${fmt(excel.columnas.length)} columnas`}`}
      dismissible={!leyendo}
      closeOnOutside={false}
      footer={(
        <>
          {falta ? <span className="rec-tel-usos-falta" role="status">{falta}</span> : null}
          <PulsoButton variant="ghost" size="sm" disabled={leyendo} onClick={onCancelar}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" size="sm" disabled={leyendo || Boolean(falta)} title={falta || undefined} onClick={() => onLeer(usos)}>
            {leyendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : null}
            {leyendo ? "Leyendo la base" : accion}
          </PulsoButton>
        </>
      )}
    >
      {/* Antes de la tabla: con muchas columnas quedaba bajo el desplazamiento y se aceptaba sin verlo. */}
      {cambios.length ? (
        <div className="rec-tel-usos-cambios">
          <b>Cambios en la campaña</b>
          <ul>{cambios.map((c) => <li key={c}>{c}</li>)}</ul>
          {config.barrido.construido ? <p>El libro ya generado conserva sus columnas.</p> : null}
        </div>
      ) : null}
      <table className="rec-tel-usos">
        <thead>
          <tr><th scope="col">Columna</th><th scope="col">Valores</th><th scope="col">Uso</th></tr>
        </thead>
        <tbody>
          {excel.columnas.map((c) => {
            const uso = usos[c.columna] ?? "ninguno";
            return (
              <tr key={c.columna} className={uso === "ninguno" ? "is-sin-uso" : undefined}>
                <th scope="row">{c.columna}</th>
                <td className="rec-tel-usos-ejemplos">{c.ejemplos.length ? c.ejemplos.join(", ") : "Vacía"}</td>
                <td>
                  <PulsoSelect
                    size="sm"
                    value={uso}
                    options={OPCIONES}
                    disabled={leyendo}
                    ariaLabel={`Uso de la columna ${c.columna}`}
                    onValueChange={(v) => setUsos((u) => elegirUso(u, c.columna, v as UsoDeColumna))}
                  />
                  {/* El motivo es de la propuesta: si se eligió otro uso, ya no corresponde. */}
                  <span className="rec-tel-usos-motivo">{uso === c.uso ? c.motivo : ""}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
    </Dialog>
  );
}
