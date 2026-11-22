/**
 * Medida y forma de un mapa en el inspector (etapa E6; prototipo
 * `22-v18-lec-hab-mapa-leyenda` y `-mapa-burbujas`).
 *
 * - Muestra: los casos de cada área (mapa de cobertura, sobre la pregunta
 *   territorial) o el resultado de una pregunta en cada área (mapa de
 *   resultado; la opción que colorea se elige en "Cifra").
 * - Forma: áreas rellenas o burbujas sobre el centro de cada área.
 *
 * Sin la pregunta territorial declarada no se ofrece: lo dice y lleva a Datos.
 */

import { GlidingRadioGroup } from "../../../../../components/GlidingRadioGroup";
import { PulsoField } from "../../../../../components/PulsoField";
import type { Bloque, Tablero } from "../../modelo/tipos";
import { parcharBloque, ponerAspecto } from "./accionesInspector";
import { SeccionDelInspector } from "./SeccionDelInspector";

const MUESTRA = [
  ["mapa_cobertura", "Casos por área"],
  ["mapa_resultado", "Resultado de una pregunta"],
] as const;

const FORMA = [
  ["relleno", "Áreas rellenas"],
  ["burbujas", "Burbujas"],
] as const;

export const ES_MAPA = new Set(["mapa_cobertura", "mapa_resultado"]);

/** El bloque con la otra medida: la cobertura cuenta la pregunta territorial; el resultado pide una pregunta. */
export function conMedidaDelMapa(b: Bloque, tipo: "mapa_cobertura" | "mapa_resultado", territorial: string): Pick<Bloque, "tipo" | "consulta"> {
  const base = b.consulta ?? { medida: "frecuencia" as const, variables: [], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false };
  if (tipo === "mapa_cobertura") return { tipo, consulta: { ...base, medida: "frecuencia", variables: [territorial], cruce: null } };
  const variables = base.variables.filter((v) => v !== territorial).slice(0, 1);
  return { tipo, consulta: { ...base, medida: base.medida === "promedio" ? "promedio" : "frecuencia", variables, cruce: null } };
}

export function MedidaDelMapa({ bloque, tablero }: { bloque: Bloque; tablero: Tablero }) {
  const territorial = tablero.territorio?.variable ?? null;
  const tipo = bloque.tipo === "mapa_resultado" ? "mapa_resultado" : "mapa_cobertura";
  const forma = bloque.aspecto.modo_mapa === "burbujas" ? "burbujas" : "relleno";
  return (
    <SeccionDelInspector titulo="Mapa" resumen={`${tipo === "mapa_cobertura" ? "Casos" : "Resultado"}, ${forma === "burbujas" ? "burbujas" : "rellenas"}`}>
      {territorial ? (
        <PulsoField label="Muestra" group>
          <GlidingRadioGroup
            value={tipo}
            options={MUESTRA}
            getOptionValue={(o) => o[0]}
            onValueChange={(t) => parcharBloque(bloque.id, conMedidaDelMapa(bloque, t, territorial))}
            className="tablero-insp-segmentado is-envolvente"
            aria-label="Medida del mapa"
          >
            {(o) => <span>{o[1]}</span>}
          </GlidingRadioGroup>
        </PulsoField>
      ) : (
        <p className="tablero-insp-nota">El estudio no declara su pregunta territorial: se declara en Datos, Territorio.</p>
      )}
      <PulsoField label="Forma" group>
        <GlidingRadioGroup
          value={forma}
          options={FORMA}
          getOptionValue={(o) => o[0]}
          onValueChange={(f) => ponerAspecto(bloque, "modo_mapa", f === "relleno" ? null : f)}
          className="tablero-insp-segmentado is-envolvente"
          aria-label="Forma del mapa"
        >
          {(o) => <span>{o[1]}</span>}
        </GlidingRadioGroup>
      </PulsoField>
    </SeccionDelInspector>
  );
}
