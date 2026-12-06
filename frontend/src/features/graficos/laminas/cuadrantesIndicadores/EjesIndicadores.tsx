// F3.4 (ADR 0153 §4): la tarjeta de los cuadrantes de indicadores. El indicador de cada eje (`vars[0]` horizontal,
// `vars[1]` vertical) y los nombres de los cuadrantes. El cruce, las líneas y el destacado van como campos de la tarjeta
// (argsDatosGrafico).

import VariablePicker from "../../VariablePicker";
import { indicadoresDeRanura } from "../../indicadoresEnLamina";
import { CUADRANTES, NOMBRE_NEUTRO, ROTULO_CUADRANTE, conNombre, nombresDe } from "../matriz/modeloMatrizCuadrantes";
import "../brecha/brechaEntreGrupos.css";

type Props = { args: Readonly<Record<string, unknown>>; onCambio: (patch: Record<string, unknown>) => void };

const EJES = [
  { i: 0, rotulo: "Eje horizontal", falta: "Falta el indicador del eje horizontal" },
  { i: 1, rotulo: "Eje vertical", falta: "Falta el indicador del eje vertical" },
] as const;

/** Los dos indicadores guardados, en su posición; un hueco queda como cadena vacía. */
export function ejesDe(args: Readonly<Record<string, unknown>>): [string, string] {
  const v = Array.isArray(args.vars) ? args.vars.map((x) => (typeof x === "string" ? x : "")) : [];
  return [v[0] ?? "", v[1] ?? ""];
}

/** El parche al elegir (o quitar) el indicador de un eje: `vars` conserva siempre las dos posiciones. */
export function conEje(args: Readonly<Record<string, unknown>>, i: 0 | 1, ref: string | null): Record<string, unknown> {
  const ejes = ejesDe(args);
  ejes[i] = ref ?? "";
  return { vars: ejes };
}

export function EjesIndicadores({ args, onCambio }: Props) {
  const ejes = ejesDe(args);
  const nombres = nombresDe(args);
  const ranura = indicadoresDeRanura("p_cuadrantes_indicadores", "vars");
  return (
    <div className="pulso-f6-brecha" data-qa-geometry-group="graficos/f6-cuadrantes-indicadores" data-qa-geometry-contract="intrinsic">
      {EJES.map(({ i, rotulo, falta }) => (
        <div key={i} className="pulso-f6-dato is-apilado">
          <span className="pulso-f6-dato-rotulo">{rotulo}</span>
          <div className="pulso-f6-dato-control">
            <VariablePicker value={ejes[i] || null} onChange={(v) => onCambio(conEje(args, i, v))} placeholder={falta} {...ranura} />
          </div>
        </div>
      ))}
      <div className="pulso-f6-dato is-apilado">
        <span className="pulso-f6-dato-rotulo">Nombres de los cuadrantes</span>
        {CUADRANTES.map((q) => (
          <label key={q} className="pulso-f6-matriz-cuadrante">
            <span className="pulso-f6-dato-ayuda">{ROTULO_CUADRANTE[q]}</span>
            <input className="pulso-f6-input" value={nombres[q] ?? ""} placeholder={NOMBRE_NEUTRO[q]}
                   onChange={(e) => onCambio(conNombre(args, q, e.target.value))} />
          </label>
        ))}
      </div>
    </div>
  );
}
