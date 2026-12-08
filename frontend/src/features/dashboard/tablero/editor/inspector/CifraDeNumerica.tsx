/**
 * La cifra de una pregunta numérica en el inspector: promedio o mediana (checklist del Dashboard, R23).
 *
 * - `CifraDeNumerica`: el campo "Cifra" de una cifra o un hallazgo sobre una pregunta numérica.
 * - `CifraDeNumericaEnItem`: el selector de un ítem de la fila de cifras con medida numérica.
 *
 * Lo que se elige y lo que se escribe en el documento vive en `modelo/medidaNumerica.ts`.
 */
import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { esMedidaNumerica, itemConMedidaNumerica, medidaDeBloqueNumerico, OPCIONES_DE_MEDIDA_NUMERICA } from "../../modelo/medidaNumerica";
import type { Bloque, ItemDeCifra } from "../../modelo/tipos";
import { parcharBloque } from "./accionesInspector";

const OPCIONES = OPCIONES_DE_MEDIDA_NUMERICA.map((o) => ({ value: o.value, label: o.label }));

export function CifraDeNumerica({ bloque }: { bloque: Bloque }) {
  const c = bloque.consulta;
  if (!c || !esMedidaNumerica(c.medida) || c.variables.length !== 1 || c.items.length) return null;
  return (
    <PulsoField label="Cifra">
      <PulsoSelect
        size="sm"
        value={c.medida}
        options={OPCIONES}
        onValueChange={(valor) => parcharBloque(bloque.id, { consulta: { ...c, medida: medidaDeBloqueNumerico(c.medida, valor) } })}
      />
    </PulsoField>
  );
}

export function CifraDeNumericaEnItem({ item, rotulo, alCambiar }: { item: ItemDeCifra; rotulo: string; alCambiar: (siguiente: ItemDeCifra) => void }) {
  if (!esMedidaNumerica(item.medida)) return null;
  return (
    <span className="tablero-insp-item-sub">
      <PulsoSelect size="sm" ariaLabel={`Cifra de ${rotulo}`} value={item.medida} options={OPCIONES} onValueChange={(valor) => alCambiar(itemConMedidaNumerica(item, valor))} />
    </span>
  );
}
