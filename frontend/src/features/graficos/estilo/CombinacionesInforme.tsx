// Combinaciones de color del informe (Gonzalo, 2026-12-22). Una fila de tarjetas arriba de Portada, títulos, sección y
// pie: cada una dibuja su portada y una lámina con sus colores y, al elegirla, fija todos de una vez (dos pasos
// deshacibles: los colores del informe y el color del título). Después cada color se puede afinar en su fila.

import { useCallback } from "react";
import type { EstiloCliente } from "../../../api/graficosEstilo";
import { AccionPrincipal, TarjetaAccionable } from "../../../components/TarjetaAccionable";
import { usePlanStore } from "../store";
import { useFormatoAplicado } from "../estiloInforme/useFormatoAplicado";
import type { MapaPresets } from "../estiloInforme/modeloEstiloInforme";
import { useFormatoPulso } from "../formato/useFormatos";
import { COLORES_FORMATO } from "./modeloFormatoInforme";
import { COMBINACIONES, combinacionVigente, conCombinacion, type Combinacion } from "./modeloCombinaciones";
import { colorTituloDelPlan, colorTituloPropio, conColorTitulo, sinColorTitulo } from "./modeloTituloLamina";

type Cambiar = (f: (e: EstiloCliente) => EstiloCliente) => void;

const defecto = (clave: string) => COLORES_FORMATO.find((c) => c.clave === clave)?.defecto ?? "#FFFFFF";

export function CombinacionesInforme({ estilo, onCambiar }: { estilo: EstiloCliente; onCambiar: Cambiar }) {
  const presets = usePlanStore((s) => s.presets) as MapaPresets;
  const setPresets = usePlanStore((s) => s.setPresets);
  const formato = useFormatoAplicado();
  const pulso = useFormatoPulso();
  const tituloPropio = colorTituloPropio(presets, formato) ? colorTituloDelPlan(presets) : undefined;
  const vigente = combinacionVigente(estilo, tituloPropio);

  const elegir = useCallback((c: Combinacion) => {
    onCambiar((e) => conCombinacion(e, c));
    const actual = usePlanStore.getState().presets as MapaPresets;
    setPresets(c.colores ? conColorTitulo(actual, c.colores.titulo) : sinColorTitulo(actual, formato));
  }, [onCambiar, setPresets, formato]);

  return (
    <div className="pulso-f6-fi-combinaciones" role="group" aria-labelledby="f6-fi-combinaciones">
      <h4 id="f6-fi-combinaciones" className="pulso-f6-fi-grupo-titulo">Combinaciones</h4>
      <ul className="pulso-f6-fi-combinaciones-lista" data-qa-geometry-group="graficos/f6-fi-combinaciones" data-qa-geometry-contract="equal">
        {COMBINACIONES.map((c) => {
          const col = c.colores ?? {
            titulo: pulso.lamina.titulo.color, portada_fondo: defecto("portada_fondo"), portada_titulo_color: defecto("portada_titulo_color"),
            portada_acento: defecto("portada_acento"), portada_filete: defecto("portada_filete"), seccion_color: defecto("seccion_color"),
            pie_linea_color: defecto("pie_linea_color"),
          };
          const elegida = vigente === c.id;
          return (
            <TarjetaAccionable key={c.id} as="li" seleccionada={elegida} className="pulso-f6-fi-combinacion" data-qa-geometry-member>
                <span className="pulso-f6-fi-combinacion-minis" aria-hidden="true">
                  <span className="pulso-f6-fi-mini is-portada" style={{ background: col.portada_fondo }}>
                    <i className="is-ante" style={{ background: col.portada_acento }} />
                    <i className="is-titulo" style={{ background: col.portada_titulo_color }} />
                    <i className="is-titulo is-corto" style={{ background: col.portada_titulo_color }} />
                    <i className="is-filete" style={{ background: col.portada_filete }} />
                  </span>
                  <span className="pulso-f6-fi-mini is-lamina">
                    <i className="is-num" style={{ background: col.seccion_color }} />
                    <i className="is-titulo" style={{ background: col.titulo }} />
                    <i className="is-barra" />
                    <i className="is-barra is-corta" />
                    <i className="is-pie" style={{ background: col.pie_linea_color }} />
                  </span>
                </span>
                <AccionPrincipal className="pulso-f6-fi-combinacion-nombre" aria-pressed={elegida} onClick={() => elegir(c)}>
                  {c.nombre}
                </AccionPrincipal>
            </TarjetaAccionable>
          );
        })}
      </ul>
    </div>
  );
}
