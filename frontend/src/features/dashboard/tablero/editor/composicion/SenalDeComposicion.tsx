/**
 * Señal de página uniforme, al pie del lienzo (la geometría de la barra de Acomodar, `acomodar/acomodar.css`): dice el
 * hecho en una línea y ofrece una o dos acciones que se aplican de un clic (`modeloComposicion.ts`). Se va sola cuando
 * la página deja de ser uniforme y se puede cerrar; no vuelve en esa página durante la sesión.
 *
 * Es un grupo con nombre, no modal y sin trampa de foco: no toma el foco ni tapa la barra del lienzo. Mientras la vista
 * previa de Acomodar está abierta no se muestra.
 */

import { useMemo } from "react";

import { PulsoButton } from "../../../../../components/PulsoButton";
import { X } from "../../../../../vendor/lucide-react";
import { tieneVista } from "../../bloques/registro";
import { useCapas, useFuenteDeBase } from "../../estado/useBases";
import { useTableroStore } from "../../estado/useTableroStore";
import { baseDePagina } from "../../modelo/bases";
import type { Bloque, Pagina, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { useAcomodo } from "../acomodar/useAcomodo";
import { composicionDePagina, esPaginaUniforme } from "./modeloComposicion";
import { aplicarAccionDeComposicion, cerrarSenal, useComposicion } from "./useComposicion";
import "./composicion.css";

export type SenalDeComposicionProps = {
  tablero: Tablero;
  pagina: Pagina;
  titulo: (b: Bloque) => string;
  /** La base activa del estudio (`BasesDeLaVista.activa`). */
  baseActiva?: string | null;
};

const SIN_VARIABLES: ReadonlyMap<string, VariableDeFuente> = new Map();

export function SenalDeComposicion({ tablero, pagina, titulo, baseActiva }: SenalDeComposicionProps) {
  const cerrada = useComposicion((s) => s.cerradas[pagina.id] === true);
  const enAcomodo = useAcomodo((s) => s.previa !== null);
  const uniforme = esPaginaUniforme(pagina);
  return uniforme && !cerrada && !enAcomodo ? <Senal tablero={tablero} pagina={pagina} titulo={titulo} baseActiva={baseActiva} /> : null;
}

/** Solo se monta con la página uniforme: la fuente y la galería no se consultan en una página que no lo es. */
function Senal({ tablero, pagina, titulo, baseActiva }: SenalDeComposicionProps) {
  const base = baseDePagina(tablero, pagina, baseActiva ?? null);
  const fuente = useFuenteDeBase(base);
  const territorial = useCapas(tablero, base).territorio?.variable ?? null;
  // Mientras la fuente de la base no llega, la del estudio: la lista de opciones de una pregunta es la misma.
  const delEstudio = useTableroStore((s) => s.fuente);
  const lista = fuente?.variables ?? delEstudio?.variables;
  const variables = useMemo(() => (lista ? new Map(lista.map((v) => [v.variable, v])) : SIN_VARIABLES), [lista]);
  const composicion = useMemo(() => composicionDePagina(pagina, { tablero, variables, territorial, titulo, conVista: tieneVista }), [pagina, tablero, variables, territorial, titulo]);
  if (!composicion.plana) return null;
  return (
    <div className="tablero-composicion" role="group" aria-label="Página uniforme" aria-describedby="tablero-composicion-resumen">
      <span className="tablero-composicion-texto">
        <strong>Página uniforme</strong>
        <small id="tablero-composicion-resumen">{composicion.resumen}</small>
      </span>
      <span className="tablero-composicion-acciones" data-qa-geometry-group="tablero/lienzo/composicion" data-qa-geometry-contract="intrinsic">
        {composicion.acciones.map((a) => (
          <PulsoButton key={a.clase} variant="secondary" size="sm" className="tablero-composicion-accion" title={a.rotulo} onClick={() => aplicarAccionDeComposicion(pagina.id, a, variables)}>
            <span className="tablero-composicion-rotulo">{a.rotulo}</span>
          </PulsoButton>
        ))}
      </span>
      <PulsoButton variant="icon" size="sm" aria-label="Cerrar" ayuda="Cerrar" onClick={() => cerrarSenal(pagina.id)}>
        <X size={14} aria-hidden="true" />
      </PulsoButton>
    </div>
  );
}
