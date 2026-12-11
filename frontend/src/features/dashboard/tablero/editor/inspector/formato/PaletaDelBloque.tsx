/**
 * Sección "Paleta" del grupo Formato, en los bloques que distinguen sus opciones por color (escala apilada, cruce
 * apilado, dona): las paletas del catálogo como muestras, con los colores que tomaría la lista de la pregunta. Elegir
 * una es la misma operación que en Datos > Paletas (`editor/colores/aplicarPaleta`): los colores van por lista, así
 * que cambian en todas las preguntas que la usan. La escala divergente pinta con los tonos fijos de su estándar y no
 * la ofrece.
 */

import { Palette } from "../../../../../../vendor/lucide-react";
import { useCapasVigentes } from "../../../estado/baseVigente";
import { useFuenteDeBase } from "../../../estado/useBases";
import { listasDeLaFuente, muestrasDePaleta, opcionesEnRampa, PALETAS, paletaVigente, TIPOS_DE_PALETA, type TipoDePaleta } from "../../../modelo/paletas";
import { varianteDelBloque } from "../../../modelo/varianteDeBloque";
import type { Bloque, Tablero } from "../../../modelo/tipos";
import { aplicarPaletaALista } from "../../colores/aplicarPaleta";
import { pintura } from "../../colores/presentacion";
import { TarjetaDePaleta } from "../../colores/TarjetaDePaleta";
import { SeccionDelInspector } from "../SeccionDelInspector";
import "../../colores/colores.css";
import { escalasDeAnalitica } from "../../../modelo/operaciones";

/** Tipos de bloque que pintan cada opción de su pregunta con el color de su lista. */
const CON_PALETA: ReadonlySet<Bloque["tipo"]> = new Set<Bloque["tipo"]>(["escala", "cruce", "dona"]);

/** Las paletas del catálogo que van de un extremo a otro (para la marca de apta para daltonismo). */
const ORDENADAS: ReadonlySet<TipoDePaleta> = new Set(["escala", "secuencial", "divergente"]);

export const AJUSTES_DE_PALETA = ["Paleta", "Colores", ...TIPOS_DE_PALETA.map((t) => PALETAS[t].nombre)] as const;

/** ¿El bloque ofrece la paleta? Solo los que distinguen opciones por color; la escala divergente tiene sus tonos fijos. */
export function ofrecePaleta(bloque: Pick<Bloque, "tipo" | "aspecto" | "consulta">): boolean {
  if (!CON_PALETA.has(bloque.tipo) || !bloque.consulta?.variables.length) return false;
  return !(bloque.tipo === "escala" && varianteDelBloque(bloque) === "divergente");
}

export function PaletaDelBloque({ bloque, tablero }: { bloque: Bloque; tablero: Tablero }) {
  const capas = useCapasVigentes(tablero);
  const fuente = useFuenteDeBase(capas.base_datos);
  const variable = bloque.consulta?.variables[0];
  const pregunta = fuente?.variables.find((v) => v.variable === variable);
  const lista = fuente && pregunta?.lista ? listasDeLaFuente(fuente, escalasDeAnalitica(fuente)).find((l) => l.lista === pregunta.lista) : undefined;
  if (!lista) return null;
  const k = opcionesEnRampa(lista).length;
  const vigente = paletaVigente(capas.paletas, lista);
  return (
    <SeccionDelInspector icono={Palette} titulo="Paleta" resumen={vigente ? PALETAS[vigente].nombre : "Propia"}>
      <ul className="tablero-colores-tarjetas tablero-insp-paletas" aria-label="Paletas" data-qa-geometry-group={`tablero/inspector/paletas/${bloque.id}`} data-qa-geometry-contract="equal">
        {TIPOS_DE_PALETA.map((t) => {
          const muestras = muestrasDePaleta(t, k);
          return (
            <TarjetaDePaleta
              key={t}
              nombre={PALETAS[t].nombre}
              colores={muestras.map((c) => c.hex)}
              pinturas={muestras.map((c) => pintura(c, "normal"))}
              ordenada={ORDENADAS.has(t)}
              seleccionada={vigente === t}
              alAplicar={() => aplicarPaletaALista(capas.base_datos, lista, t)}
            />
          );
        })}
      </ul>
      <p className="tablero-insp-nota">Cambia en todas las preguntas con estas opciones.</p>
    </SeccionDelInspector>
  );
}
