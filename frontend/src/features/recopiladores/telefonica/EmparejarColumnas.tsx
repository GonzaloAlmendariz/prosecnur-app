// Al subir la base del cliente: si al Excel le falta por nombre una columna obligatoria, o trae una con otro nombre
// que se le parece, se elige cuál es cuál antes de leerlo (pedido de Gonzalo, 2026-12-10). Nunca por posición: cada
// columna de la campaña se elige de la lista de encabezados del Excel. Lo elegido viaja a R, que renombra antes de
// leer; el Excel del cliente no se toca.

import { useState } from "react";

import type { EmparejamientoDeColumnas } from "../../../api/materialTelefonica";
import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { Columns3, Loader2 } from "../../../vendor/lucide-react";
import { columnaRepetida, columnasAEnviar, eleccionInicial, obligatoriasSinElegir } from "./modeloBaseCliente";

const NINGUNA = "__ninguna__";
const fmt = (n: number) => n.toLocaleString("es-PE");

type Props = {
  emparejamiento: EmparejamientoDeColumnas;
  leyendo: boolean;
  error: string | null;
  onLeer: (columnas: Record<string, string>) => void;
  onCancelar: () => void;
};

export function EmparejarColumnas({ emparejamiento, leyendo, error, onLeer, onCancelar }: Props) {
  const { pedidas, columnas, archivo, filas } = emparejamiento;
  const [eleccion, setEleccion] = useState<Record<string, string>>(() => eleccionInicial(pedidas));
  const faltan = obligatoriasSinElegir(pedidas, eleccion);
  const repetida = columnaRepetida(eleccion);
  const aviso = faltan.length
    ? `Falta elegir ${faltan.length === 1 ? "la columna" : "las columnas"} ${faltan.map((c) => `"${c}"`).join(", ")}.`
    : repetida
      ? `La columna "${repetida}" del Excel quedó elegida dos veces.`
      : null;
  const opciones = [
    { value: NINGUNA, label: "No está en el Excel" },
    ...columnas.map((c) => ({ value: c, label: c })),
  ];
  return (
    <Dialog
      open
      onOpenChange={(abierto) => { if (!abierto && !leyendo) onCancelar(); }}
      size="md"
      icon={<Columns3 size={16} />}
      title="Emparejar columnas"
      dismissible={!leyendo}
      closeOnOutside={false}
      footer={(
        <>
          <PulsoButton variant="ghost" size="sm" disabled={leyendo} onClick={onCancelar}>Cancelar</PulsoButton>
          <PulsoButton
            variant="primary"
            size="sm"
            disabled={leyendo || Boolean(aviso)}
            onClick={() => onLeer(columnasAEnviar(pedidas, eleccion))}
          >
            {leyendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : null}
            {leyendo ? "Leyendo el Excel" : "Leer el Excel"}
          </PulsoButton>
        </>
      )}
    >
      <p className="rec-tel-emparejar-intro">
        {archivo ? `${archivo}: ` : ""}{filas === 1 ? "1 fila" : `${fmt(filas)} filas`} y {columnas.length === 1 ? "1 columna" : `${fmt(columnas.length)} columnas`}.
        Elige qué columna del Excel corresponde a cada una que pide la campaña.
      </p>
      <ul className="rec-tel-emparejar" aria-label="Columnas de la campaña y del Excel">
        {pedidas.map((p) => {
          const valor = eleccion[p.columna] || NINGUNA;
          const sinElegir = p.obligatoria && valor === NINGUNA;
          return (
            <li key={p.columna} className="rec-tel-emparejar-fila">
              <span className="rec-tel-emparejar-pedida">
                <b>{p.columna}</b>
                <span>{p.obligatoria ? "Obligatoria" : "Opcional"}. {p.para}</span>
              </span>
              <PulsoSelect
                size="sm"
                value={valor === NINGUNA && p.obligatoria ? undefined : valor}
                options={p.obligatoria ? opciones.filter((o) => o.value !== NINGUNA) : opciones}
                placeholder="Elige la columna"
                invalid={sinElegir}
                disabled={leyendo}
                ariaLabel={`Columna del Excel para ${p.columna}`}
                onValueChange={(v) => setEleccion((e) => ({ ...e, [p.columna]: v === NINGUNA ? "" : v }))}
              />
            </li>
          );
        })}
      </ul>
      {aviso ? <p className="rec-terr-nota" role="status">{aviso}</p> : null}
      {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
    </Dialog>
  );
}
