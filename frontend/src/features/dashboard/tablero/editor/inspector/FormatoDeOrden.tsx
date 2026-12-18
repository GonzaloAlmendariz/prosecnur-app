/**
 * Sección "Ranking" del inspector para una pregunta de ordenamiento (`bloques/RankingDeOrden.tsx`): cómo se realzan las
 * primeras opciones (`realce`, `realce_n`) y qué dice la columna de la derecha, como en la lámina de Gráficos (`realce`,
 * `cifra_derecha`), y la lectura (`lectura_orden`, `estilo` en la lámina). Escribe en el aspecto (`lectura_orden`,
 * `columna_orden`, `primeros_orden`, `centro`); ninguna cambia una cifra de R.
 */

import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import type { Bloque } from "../../modelo/tipos";
import { Segmentado } from "../controles/Segmentado";
import { ponerAspecto } from "./accionesInspector";
import { SeccionDelInspector } from "./SeccionDelInspector";
import { ListOrdered } from "../../../../../vendor/lucide-react";

const LECTURAS = [
  ["lugares", "Lugares de cada opción"],
  ["eje", "Lugar en el eje"],
  ["mapa", "Mapa de lugares"],
  ["pares", "Preferencia por pares"],
] as const;
const COLUMNAS = [
  ["auto", "Según el ordenamiento"],
  ["posicion", "Posición"],
  ["primeros", "Entre los primeros"],
] as const;
const PRIMEROS = [
  [1, "1"],
  [2, "2"],
  [3, "3"],
  [4, "4"],
  [5, "5"],
] as const;
const REALCES = [
  ["insignias", "Puesto en azul"],
  ["coral", "Puesto en coral"],
  ["llave", "Llave con su rótulo"],
  ["contorno", "Contorno de la barra"],
  ["banda", "Tarjeta detrás"],
  ["filete", "Filete bajo las primeras"],
  ["ninguno", "Sin realce"],
] as const;
const CUANTAS = [
  [2, "2"],
  [3, "3"],
  [4, "4"],
  [5, "5"],
] as const;
const CENTROS = [
  ["promedio", "Promedio"],
  ["mediana", "Mediana"],
] as const;

export function FormatoDeOrden({ bloque }: { bloque: Bloque }) {
  const a = bloque.aspecto;
  const columna = a.columna_orden === "posicion" || a.columna_orden === "primeros" ? a.columna_orden : "auto";
  const n = typeof a.primeros_orden === "number" && a.primeros_orden >= 1 && a.primeros_orden <= 5 ? Math.round(a.primeros_orden) : 3;
  const centro = a.centro === "mediana" ? "mediana" : "promedio";
  const realce = REALCES.find(([v]) => v === a.realce)?.[0] ?? "insignias";
  const cuantas = typeof a.realce_n === "number" && a.realce_n >= 2 && a.realce_n <= 5 ? Math.round(a.realce_n) : 3;
  const lectura = LECTURAS.find(([v]) => v === a.lectura_orden)?.[0] ?? "lugares";
  const resumen = LECTURAS.find(([v]) => v === lectura)?.[1] ?? "";
  // La columna de la derecha solo se elige donde la lámina la deja elegir: en los lugares y en el mapa.
  const conColumna = lectura === "lugares" || lectura === "mapa";
  const conCentro = lectura === "eje" || (conColumna && columna !== "primeros");
  return (
    <SeccionDelInspector icono={ListOrdered} titulo="Ranking" resumen={resumen}>
      <PulsoField label="Lectura">
        <PulsoSelect
          size="sm"
          value={lectura}
          options={LECTURAS.map(([value, label]) => ({ value, label }))}
          onValueChange={(v) => ponerAspecto(bloque, "lectura_orden", v === "lugares" ? undefined : v)}
        />
      </PulsoField>
      {conColumna ? (
        <PulsoField label="Columna de la derecha">
          <PulsoSelect
            size="sm"
            value={columna}
            options={COLUMNAS.map(([value, label]) => ({ value, label }))}
            onValueChange={(v) => ponerAspecto(bloque, "columna_orden", v === "auto" ? undefined : v)}
          />
        </PulsoField>
      ) : null}
      {conColumna && columna === "primeros" ? (
        <PulsoField label="Entre los primeros" group>
          <Segmentado valor={n} opciones={PRIMEROS} alCambiar={(v) => ponerAspecto(bloque, "primeros_orden", v)} etiqueta="Cuántos primeros lugares suma" />
        </PulsoField>
      ) : null}
      {conCentro ? (
        <PulsoField label="Posición" group>
          <Segmentado valor={centro} opciones={CENTROS} alCambiar={(v) => ponerAspecto(bloque, "centro", v === "promedio" ? undefined : v)} etiqueta="Medida de la posición" />
        </PulsoField>
      ) : null}
      <PulsoField label="Realce de las primeras">
        <PulsoSelect
          size="sm"
          value={realce}
          options={REALCES.map(([value, label]) => ({ value, label }))}
          onValueChange={(v) => ponerAspecto(bloque, "realce", v === "insignias" ? undefined : v)}
        />
      </PulsoField>
      {realce !== "ninguno" ? (
        <PulsoField label="Cuántas se realzan" group>
          <Segmentado valor={cuantas} opciones={CUANTAS} alCambiar={(v) => ponerAspecto(bloque, "realce_n", v === 3 ? undefined : v)} etiqueta="Cuántas opciones se realzan" />
        </PulsoField>
      ) : null}
    </SeccionDelInspector>
  );
}
