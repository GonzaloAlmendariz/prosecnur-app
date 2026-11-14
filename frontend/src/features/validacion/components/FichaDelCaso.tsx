// "Ficha del caso" en "Cómo se identifica un caso": el número de encuesta y
// quién digitó la ficha. Con ellos la tabla de casos de Hallazgos y el caso
// completo dicen qué ficha física buscar. No son la llave del caso: no cambian
// cómo se guardan las decisiones.
//
// La lista de preguntas la lee `RolesDeclarados` (su marca de lista espera a
// esa lectura). Mientras se lee, o si falla, cada selector muestra el código
// declarado y no afirma que falte en la base (V-07).
import { PulsoButton } from "../../../components/PulsoButton";
import type { InventarioDePreguntas } from "../reglas/campos/BuscadorDePregunta";
import { CampoPregunta } from "../reglas/campos/CampoPregunta";
import type { ExploradorVariable, InstrumentoOperationalConfig } from "../types";

type Identidad = InstrumentoOperationalConfig["identity"];
type CambioDeFicha = Partial<Pick<Identidad, "survey_number_variable" | "typist_variable">>;

export function FichaDelCaso({
  variables,
  inventario,
  numero,
  digitador,
  onChange,
  disabled,
}: {
  variables: readonly ExploradorVariable[];
  inventario: InventarioDePreguntas;
  numero: string;
  digitador: string;
  onChange: (cambio: CambioDeFicha) => void;
  disabled?: boolean;
}) {
  const filas: Array<{ rotulo: string; quitar: string; valor: string; clave: keyof CambioDeFicha }> = [
    { rotulo: "Número de encuesta", quitar: "Quitar el número de encuesta", valor: numero, clave: "survey_number_variable" },
    { rotulo: "Digitador", quitar: "Quitar el digitador", valor: digitador, clave: "typist_variable" },
  ];
  return (
    <div className="pulso-rol-ficha">
      {inventario === "error" ? (
        <p className="pulso-rol-ficha-error" role="alert">
          No se pudo leer la lista de preguntas de la base. Lo declarado se conserva.
        </p>
      ) : null}
      {filas.map((f) => (
        <div key={f.clave} className="pulso-rol-ficha-fila">
          <span className="pulso-rol-ficha-rotulo">{f.rotulo}</span>
          <fieldset className="pulso-rol-ficha-campo" disabled={disabled}>
            <CampoPregunta
              variables={variables}
              inventario={inventario}
              valor={f.valor}
              ariaLabel={f.rotulo}
              onCambio={(v) => onChange({ [f.clave]: v })}
            />
          </fieldset>
          {f.valor ? (
            <PulsoButton variant="ghost" size="sm" aria-label={f.quitar} disabled={disabled} onClick={() => onChange({ [f.clave]: "" })}>
              Quitar
            </PulsoButton>
          ) : (
            <span className="pulso-rol-ficha-hueco" aria-hidden="true" />
          )}
        </div>
      ))}
    </div>
  );
}
