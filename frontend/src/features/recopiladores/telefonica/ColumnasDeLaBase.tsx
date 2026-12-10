// Telefónica › Preparación › Casos: qué columnas pide la base del cliente, antes de subirla (pedido de Gonzalo,
// 2026-12-10: "el programa podría decirte qué columnas necesita primero"). La lista sale de la configuración de la
// campaña (`columnasPedidas`, la misma regla que el backend): Origen solo aparece si la ronda usa respaldo. Con una
// base leída, cada columna dice de qué columna del Excel salió cuando tenía otro nombre.

import type { BaseDelCliente, ConfigTelefonica } from "../../../api/materialTelefonica";
import { columnasPedidas } from "./modeloBaseCliente";

type Props = {
  config: Pick<ConfigTelefonica, "llave" | "telefonos" | "estratos" | "reemplazo">;
  base: BaseDelCliente | null;
};

export function ColumnasDeLaBase({ config, base }: Props) {
  const pedidas = columnasPedidas(config);
  const deOtroNombre = new Map((base?.columnas_emparejadas ?? []).map((c) => [c.columna, c.del_excel] as const));
  return (
    <div className="rec-tel-pedidas" data-qa-geometry-group="material-campo/telefonica/columnas-pedidas" data-qa-geometry-contract="intrinsic">
      <ul className="rec-tel-pedidas-lista" aria-label="Columnas que pide la base del cliente">
        {pedidas.map((p) => (
          <li key={p.columna} className="rec-tel-pedida" data-qa-geometry-member>
            <span className="rec-tel-col">{p.columna}</span>
            <span className="rec-tel-pedida-para">
              {p.para}
              {deOtroNombre.has(p.columna) ? <> Se leyó de la columna "{deOtroNombre.get(p.columna)}".</> : null}
            </span>
            <span className={`rec-tel-pedida-marca${p.obligatoria ? " is-obligatoria" : ""}`}>{p.obligatoria ? "Obligatoria" : "Opcional"}</span>
          </li>
        ))}
      </ul>
      <p className="rec-terr-nota">
        Si el Excel del cliente usa otros nombres, al subirlo se elige qué columna corresponde a cada una; no hace falta renombrarlas.
        {base?.origen_supuesto ? " El Excel no trae Origen: todas sus filas se leyeron como muestra." : ""}
      </p>
    </div>
  );
}
