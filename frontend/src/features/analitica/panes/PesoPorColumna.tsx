// Peso tomado de una columna de la base (contrato E4-E7, R2).
//
// Una medición anterior suele traer su peso ya calculado (`factor_ponderacion`
// en el .sav). Recalibrarla sería otro método; aquí se declara que el peso ES
// esa columna. La config vive en la de la base activa
// (`analitica_config_por_base[[base]].ponderacion`), así que cada base declara
// el suyo: se cambia de base con el selector de Analítica.

import type { VariableInstrumento } from "../../../api/client";
import { PulsoSelect, type PulsoSelectOption } from "../../../components/PulsoSelect";
import { nombreDeBase, useBasesDelEstudio } from "../basesDelEstudio";
import { Segmentado } from "../ponderacion/Segmentado";
import type { LecturaVariables } from "./variablesDeLaBase";
import "./PesoPorColumna.css";

export type PesoPorColumnaProps = {
  modo: "calibracion" | "columna";
  pesoColumna: string;
  /** La lectura de las variables de la base activa: cargando, lista o error. */
  lectura: LecturaVariables;
  baseActiva: string | null;
  onModo: (modo: "calibracion" | "columna") => void;
  onColumna: (columna: string) => void;
};

/** Candidatas a peso: numéricas, con las que nombran un peso primero. */
export function columnasCandidatasAPeso(variables: readonly VariableInstrumento[]): VariableInstrumento[] {
  const pareceraPeso = (v: VariableInstrumento) => /pond|peso|weight|factor|wgt/i.test(v.name);
  return variables
    .filter((v) => v.numerica && !v.categorica)
    .sort((a, b) => Number(pareceraPeso(b)) - Number(pareceraPeso(a)) || a.name.localeCompare(b.name, "es"));
}

/**
 * Lo que el control dice en lugar del selector. "No tiene columnas numéricas"
 * sólo tras una respuesta real sin candidatas: mientras carga, o si la lectura
 * falló, no se sabe y no se afirma (F7). `null`: se muestra el selector.
 */
export function avisoColumnasDePeso(
  lectura: LecturaVariables,
  pesoColumna: string,
): { tipo: "cargando" | "error" | "sin-numericas"; texto: string } | null {
  if (lectura.tipo === "cargando") return { tipo: "cargando", texto: "Cargando las columnas de la base…" };
  if (lectura.tipo === "error") {
    return { tipo: "error", texto: "No se pudieron leer las columnas de la base. Vuelve a abrir Ponderación para reintentar." };
  }
  if (columnasCandidatasAPeso(lectura.variables).length === 0 && !pesoColumna) {
    return { tipo: "sin-numericas", texto: "Esta base no tiene columnas numéricas. Un peso tomado de una columna necesita una." };
  }
  return null;
}

/** Las opciones del selector de la columna de peso: la declarada que falta primero, luego las candidatas. */
export function opcionesDeColumnaDePeso(candidatas: readonly VariableInstrumento[], pesoColumna: string): PulsoSelectOption[] {
  const faltante = pesoColumna && !candidatas.some((v) => v.name === pesoColumna)
    ? [{ value: pesoColumna, label: `${pesoColumna} (no está en la base)` }]
    : [];
  return [
    ...faltante,
    ...candidatas.map((v) => ({
      value: v.name,
      label: v.label && v.label !== v.name ? `${v.name}: ${v.label}` : v.name,
      textValue: v.name,
    })),
  ];
}

export function PesoPorColumna({
  modo,
  pesoColumna,
  lectura,
  baseActiva,
  onModo,
  onColumna,
}: PesoPorColumnaProps) {
  const candidatas = columnasCandidatasAPeso(lectura.tipo === "lista" ? lectura.variables : []);
  const aviso = avisoColumnasDePeso(lectura, pesoColumna);
  // Sólo con la lista leída se sabe si la columna declarada falta en la base.
  const declarada = lectura.tipo === "lista" && pesoColumna && !candidatas.some((v) => v.name === pesoColumna);
  // La base por su nombre, no por el identificador ("default"): se lee al cambiar de base.
  const bases = useBasesDelEstudio(baseActiva ?? "", Boolean(baseActiva));
  return (
    <section
      className="pulso-peso-columna"
      aria-labelledby="pulso-peso-columna-titulo"
      data-qa-geometry-group="analitica-peso-origen"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="pulso-peso-columna-head" data-qa-geometry-member>
        <strong id="pulso-peso-columna-titulo">De dónde sale el peso</strong>
        {baseActiva && bases ? (
          <small>Se guarda para "{nombreDeBase(bases, baseActiva)}". Cada base declara el suyo.</small>
        ) : null}
      </div>
      {/* El segmentado del kit: una parada de tabulador y las flechas eligen. */}
      <div className="pulso-peso-columna-origen" data-qa-geometry-member>
        <Segmentado
          etiquetadoPor="pulso-peso-columna-titulo"
          valor={modo}
          onCambio={onModo}
          opciones={[
            { valor: "calibracion", rotulo: "Calcular pesos", ayuda: "Los pesos salen del peso base y de las metas de la población." },
            { valor: "columna", rotulo: "Tomarlo de una columna", ayuda: "El peso es una columna que la base ya trae, como el factor de una medición anterior." },
          ]}
        />
      </div>

      {modo === "columna" && (
        <div className="pulso-peso-columna-cuerpo" data-qa-geometry-member>
          {aviso ? (
            // C3/C5: el vacío es del control y dice cuál es: cargando, error
            // de lectura o vacío legítimo de la base tras una respuesta real.
            <p
              className="pulso-peso-columna-aviso"
              data-peso-columnas={aviso.tipo}
              role={aviso.tipo === "error" ? "alert" : "status"}
            >
              {aviso.texto}
              {pesoColumna && aviso.tipo !== "sin-numericas" ? ` Columna declarada: ${pesoColumna}.` : ""}
            </p>
          ) : (
            <div className="pulso-peso-columna-campo">
              <span aria-hidden="true">Columna de peso</span>
              <PulsoSelect
                size="sm"
                className="pulso-peso-columna-selector"
                ariaLabel="Columna de peso"
                value={pesoColumna || undefined}
                onValueChange={onColumna}
                placeholder="Elige una columna numérica"
                invalid={Boolean(declarada)}
                options={opcionesDeColumnaDePeso(candidatas, pesoColumna)}
              />
            </div>
          )}
          {declarada && (
            <p className="pulso-peso-columna-aviso">
              La columna {pesoColumna} no está en esta base. Los reportes fallarán hasta que elijas otra.
            </p>
          )}
          <p className="pulso-peso-columna-nota">
            Frecuencias, cruces y dimensiones usan esa columna como peso. Los valores vacíos
            cuentan como cero. No hay diagnóstico previo: el efecto se ve en los reportes y en la
            ficha técnica.
          </p>
        </div>
      )}
    </section>
  );
}
