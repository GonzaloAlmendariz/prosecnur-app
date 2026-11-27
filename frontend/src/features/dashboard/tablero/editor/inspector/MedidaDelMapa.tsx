/**
 * Medida y forma de un mapa en el inspector (etapa E6; prototipo
 * `22-v18-lec-hab-mapa-leyenda` y `-mapa-burbujas`).
 *
 * - Muestra: los casos de cada área (mapa de cobertura, sobre la pregunta
 *   territorial) o el resultado de una pregunta en cada área (mapa de
 *   resultado; la opción que colorea se elige en "Cifra").
 * - Forma: áreas rellenas, burbujas sobre el centro de cada área o, en el mapa de
 *   cobertura, zonas.
 *
 * Sin la pregunta territorial declarada no se ofrece: lo dice y lleva a Datos.
 */

import { PulsoField } from "../../../../../components/PulsoField";
import type { Bloque, Tablero } from "../../modelo/tipos";
import { parcharBloque, ponerAspecto } from "./accionesInspector";
import { Segmentado } from "../controles/Segmentado";
import { SeccionDelInspector } from "./SeccionDelInspector";
import { Map as IconoDeMapa } from "../../../../../vendor/lucide-react";
import { useCapasVigentes } from "../../estado/baseVigente";

const MUESTRA = [
  ["mapa_cobertura", "Casos por área"],
  ["mapa_resultado", "Resultado de una pregunta"],
] as const;

type FormaDelMapa = "relleno" | "burbujas" | "zonas";

const FORMA: readonly (readonly [FormaDelMapa, string])[] = [
  ["relleno", "Áreas rellenas"],
  ["burbujas", "Burbujas"],
];

/** Las zonas (`modelo/zonas.ts`) solo dibujan los casos por área: el mapa de resultado no las ofrece. */
const FORMA_CON_ZONAS: readonly (readonly [FormaDelMapa, string])[] = [...FORMA, ["zonas", "Zonas"]];

const RESUMEN_DE_FORMA: Readonly<Record<FormaDelMapa, string>> = { relleno: "rellenas", burbujas: "burbujas", zonas: "zonas" };

export const ES_MAPA = new Set(["mapa_cobertura", "mapa_resultado"]);

/** El bloque con la otra medida: la cobertura cuenta la pregunta territorial; el resultado pide una pregunta. */
export function conMedidaDelMapa(b: Bloque, tipo: "mapa_cobertura" | "mapa_resultado", territorial: string): Pick<Bloque, "tipo" | "consulta"> {
  const base = b.consulta ?? { medida: "frecuencia" as const, variables: [], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null };
  if (tipo === "mapa_cobertura") return { tipo, consulta: { ...base, medida: "frecuencia", variables: [territorial], cruce: null } };
  const variables = base.variables.filter((v) => v !== territorial).slice(0, 1);
  return { tipo, consulta: { ...base, medida: base.medida === "promedio" ? "promedio" : "frecuencia", variables, cruce: null } };
}

export function MedidaDelMapa({ bloque, tablero }: { bloque: Bloque; tablero: Tablero }) {
  const capas = useCapasVigentes(tablero);
  const territorial = capas.territorio?.variable ?? null;
  const tipo = bloque.tipo === "mapa_resultado" ? "mapa_resultado" : "mapa_cobertura";
  const forma: FormaDelMapa = bloque.aspecto.modo_mapa === "burbujas" ? "burbujas" : bloque.aspecto.modo_mapa === "zonas" ? "zonas" : "relleno";
  const conZonas = bloque.tipo === "mapa_cobertura";
  return (
    <SeccionDelInspector icono={IconoDeMapa} titulo="Mapa" resumen={`${tipo === "mapa_cobertura" ? "Casos" : "Resultado"}, ${RESUMEN_DE_FORMA[forma]}`}>
      {territorial ? (
        <PulsoField label="Muestra" group>
          <Segmentado valor={tipo} opciones={MUESTRA} alCambiar={(t) => parcharBloque(bloque.id, conMedidaDelMapa(bloque, t, territorial))} etiqueta="Medida del mapa" />
        </PulsoField>
      ) : (
        <p className="tablero-insp-nota">El estudio no declara su pregunta territorial: se declara en Datos, Territorio.</p>
      )}
      <PulsoField label="Forma" group>
        <Segmentado valor={forma === "zonas" && !conZonas ? "relleno" : forma} opciones={conZonas ? FORMA_CON_ZONAS : FORMA} alCambiar={(f) => ponerAspecto(bloque, "modo_mapa", f === "relleno" ? null : f)} etiqueta="Forma del mapa" />
      </PulsoField>
    </SeccionDelInspector>
  );
}
