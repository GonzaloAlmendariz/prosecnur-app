// Para qué se usa cada columna del Excel del cliente. R lee nombres y valores y propone un uso con su motivo; aquí se
// confirma o se corrige, y con eso queda configurada la campaña (código del caso, teléfonos, estratos y respaldo). El
// mismo diálogo corrige las columnas de una base ya leída, sin volver a subir el archivo.

import { useState } from "react";

import type { ColumnaDelExcel, ColumnasDelExcel, ConfigTelefonica, UsoDeColumna } from "../../../api/materialTelefonica";
import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { Columns3, Loader2 } from "../../../vendor/lucide-react";
import { cambiosEnLaCampana, elegirUso, faltaEnLosUsos, USOS_DE_COLUMNA, telefonosPorCaso, usosPropuestos, type Usos } from "./modeloBaseCliente";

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
  onElegirHoja: (hoja: string) => void;
  onCancelar: () => void;
};

export function UsosDeLasColumnas({ excel, config, corrige, leyendo, error, onLeer, onElegirHoja, onCancelar }: Props) {
  const propuestos = usosPropuestos(excel.columnas);
  const [usos, setUsos] = useState<Usos>(propuestos);
  const falta = faltaEnLosUsos(usos, excel.telefonosMax);
  const cambios = cambiosEnLaCampana(config, usos, telefonosPorCaso(usos, excel));
  const usoDe = (c: ColumnaDelExcel) => usos[c.columna] ?? "ninguno";
  const columnas: PulsoTableColumna<ColumnaDelExcel>[] = [
    { id: "columna", encabezado: "Columna", ancho: 160, celda: (c) => <span className={usoDe(c) === "ninguno" ? "rec-tel-usos-sin-uso" : "rec-tel-usos-columna"}>{c.columna}</span> },
    { id: "valores", encabezado: "Valores", ancho: 250, celda: (c) => c.ejemplos.length ? c.ejemplos.join(", ") : "Vacía" },
    {
      id: "uso", encabezado: "Uso", ancho: 185,
      celda: (c) => (
        <PulsoSelect
          size="sm"
          value={usoDe(c)}
          options={OPCIONES}
          disabled={leyendo}
          ariaLabel={`Uso de la columna ${c.columna}`}
          onValueChange={(v) => setUsos((u) => elegirUso(u, c.columna, v as UsoDeColumna))}
        />
      ),
    },
    // El motivo es de la propuesta: si se eligió otro uso, ya no corresponde.
    { id: "motivo", encabezado: "Motivo de la propuesta", ancho: 300, celda: (c) => usoDe(c) === c.uso ? c.motivo : "" },
  ];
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
      {excel.hojas.length > 1 ? (
        <div className="rec-tel-usos-hoja">
          <b>Hoja con la base</b>
          <PulsoSelect
            size="sm"
            value={excel.hoja}
            options={excel.hojas.map((h) => ({ value: h, label: h }))}
            disabled={leyendo}
            ariaLabel="Hoja con la base"
            onValueChange={onElegirHoja}
          />
        </div>
      ) : null}
      {excel.avisos.length ? <ul className="rec-tel-avisos-lectura">{excel.avisos.map((a) => <li key={a}>{a}</li>)}</ul> : null}
      {/* Antes de la tabla: con muchas columnas quedaba bajo el desplazamiento y se aceptaba sin verlo. */}
      {cambios.length ? (
        <div className="rec-tel-usos-cambios">
          <b>Cambios en la campaña</b>
          <ul>{cambios.map((c) => <li key={c}>{c}</li>)}</ul>
          {config.barrido.construido ? <p>El libro ya generado conserva sus columnas.</p> : null}
        </div>
      ) : null}
      <div className="rec-tel-usos">
        <PulsoTable columnas={columnas} filas={[...excel.columnas]} idDeFila={(c) => c.columna} ariaLabel="Uso de cada columna del Excel" />
      </div>
      {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
    </Dialog>
  );
}
