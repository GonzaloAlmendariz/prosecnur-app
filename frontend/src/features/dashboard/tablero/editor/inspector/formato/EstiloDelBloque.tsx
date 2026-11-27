/**
 * Sección "Estilo" del grupo Formato: el énfasis del bloque (`modelo/estiloDeBloque.ts`). Tarjeta o destacado, en un
 * segmentado; en un bloque de texto, además, el interruptor que lo vuelve título de
 * sección; en un gráfico de una serie, las seis muestras de su tono. Escribe `aspecto.estilo` y `aspecto.color`: no
 * cambian cifras ni el tamaño del bloque.
 */

import { PulsoField } from "../../../../../../components/PulsoField";
import { PulsoSwitch } from "../../../../../../components/PulsoSwitch";
import { Square } from "../../../../../../vendor/lucide-react";
import { COLORES_DE_BLOQUE, colorDelBloque, conColor, conEstilo, estiloDelBloque, NOMBRE_DE_COLOR, NOMBRE_DE_ESTILO, TIPOS_CON_COLOR, type ColorDeBloque, type EstiloDeBloque } from "../../../modelo/estiloDeBloque";
import type { Bloque } from "../../../modelo/tipos";
import { Segmentado } from "../../controles/Segmentado";
import { parcharBloque } from "../accionesInspector";
import { SeccionDelInspector } from "../SeccionDelInspector";
import { Restablecer } from "./Restablecer";

export const AJUSTES_DE_ESTILO = ["Estilo", "Énfasis", NOMBRE_DE_ESTILO.tarjeta, NOMBRE_DE_ESTILO.destacado, NOMBRE_DE_ESTILO.seccion, "Color", ...Object.values(NOMBRE_DE_COLOR)] as const;

const MARCOS: readonly (readonly [EstiloDeBloque, string])[] = [
  ["tarjeta", NOMBRE_DE_ESTILO.tarjeta],
  ["destacado", NOMBRE_DE_ESTILO.destacado],
];

export function ponerEstilo(bloque: Bloque, estilo: EstiloDeBloque) {
  if (estiloDelBloque(bloque) !== estilo) parcharBloque(bloque.id, { aspecto: conEstilo(bloque.aspecto, estilo) });
}

export function ponerColor(bloque: Bloque, color: ColorDeBloque) {
  if (colorDelBloque(bloque) !== color) parcharBloque(bloque.id, { aspecto: conColor(bloque.aspecto, color) });
}

/** Seis muestras, sin color libre: la muestra entera es la opción (`role="radio"`), con el nombre del tono. */
function MuestrasDeColor({ bloque }: { bloque: Bloque }) {
  const elegido = colorDelBloque(bloque);
  return (
    <PulsoField label="Color" group>
      <div className="tablero-muestras" role="radiogroup" aria-label="Color del bloque" data-qa-geometry-group={`tablero/inspector/color/${bloque.id}`} data-qa-geometry-contract="equal">
        {COLORES_DE_BLOQUE.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            className="tablero-muestra"
            data-color={c}
            aria-checked={c === elegido}
            aria-label={NOMBRE_DE_COLOR[c]}
            title={NOMBRE_DE_COLOR[c]}
            tabIndex={c === elegido ? 0 : -1}
            data-qa-geometry-member
            onClick={() => ponerColor(bloque, c)}
            onKeyDown={(e) => {
              const paso = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
              if (!paso) return;
              e.preventDefault();
              const siguiente = COLORES_DE_BLOQUE[(COLORES_DE_BLOQUE.indexOf(c) + paso + COLORES_DE_BLOQUE.length) % COLORES_DE_BLOQUE.length];
              ponerColor(bloque, siguiente);
              (e.currentTarget.parentElement?.querySelector(`[data-color="${siguiente}"]`) as HTMLElement | null)?.focus();
            }}
          />
        ))}
      </div>
    </PulsoField>
  );
}

export function EstiloDelBloque({ bloque }: { bloque: Bloque }) {
  const estilo = estiloDelBloque(bloque);
  const deSeccion = estilo === "seccion";
  return (
    <SeccionDelInspector
      icono={Square}
      titulo="Estilo"
      resumen={NOMBRE_DE_ESTILO[estilo]}
      acciones={<Restablecer parte="Estilo" activo={estilo !== "tarjeta" || colorDelBloque(bloque) !== 1} alRestablecer={() => parcharBloque(bloque.id, { aspecto: conColor(conEstilo(bloque.aspecto, "tarjeta"), 1) })} />}
    >
      {bloque.tipo === "texto" ? <PulsoSwitch size="sm" label={NOMBRE_DE_ESTILO.seccion} checked={deSeccion} onCheckedChange={(si) => ponerEstilo(bloque, si ? "seccion" : "tarjeta")} /> : null}
      {deSeccion ? null : (
        <PulsoField label="Énfasis" group>
          <Segmentado valor={estilo} opciones={MARCOS} alCambiar={(e) => ponerEstilo(bloque, e)} etiqueta="Énfasis del bloque" />
        </PulsoField>
      )}
      {TIPOS_CON_COLOR.has(bloque.tipo) ? <MuestrasDeColor bloque={bloque} /> : null}
    </SeccionDelInspector>
  );
}
