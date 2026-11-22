/**
 * "Efecto en el estudio" (plan de construcción, E8; captura `22-v15-maq-datos-minimo`): por cada combinación de
 * filtros del tablero, cuántas tienen base pequeña o ningún caso con la regla de cifras vigente. Sale del resumen
 * previo del tablero publicado (`GET /paquete/resumen`, `efecto`), solo con conteos: no publica nada. Lo muestran
 * Datos > Cifras y bases y Publicación > Paquete.
 */

import { CifrasEnTarjeta } from "../../../../components/CifrasEnTarjeta";
import { Panel } from "../../../../components/Panel";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { Gauge } from "../../../../vendor/lucide-react";
import type { EfectoEnElEstudio } from "../modelo/tipos";
import { cifrasDelEfecto, lineaDelEfecto } from "./modeloPublicacion";
import "./publicacion.css";

export function PanelEfecto({ efecto, cargando = false, error = null }: { efecto: EfectoEnElEstudio | null; cargando?: boolean; error?: string | null }) {
  let contenido;
  if (efecto) {
    contenido = (
      <>
        <CifrasEnTarjeta
          grupo="tablero/efecto-en-el-estudio"
          cifras={cifrasDelEfecto(efecto).map((c) => ({ id: c.id, rotulo: c.rotulo, valor: formatoConteo(c.valor), nota: c.nota ?? undefined, ...(c.tono ? { tono: c.tono } : {}) }))}
        />
        <p className="tablero-publicacion-nota">{lineaDelEfecto(efecto)}</p>
      </>
    );
  } else if (cargando) {
    contenido = <p className="tablero-datos-parrafo" aria-busy="true">Contando los casos de cada combinación de filtros</p>;
  } else if (error) {
    contenido = <p className="tablero-datos-parrafo">{`No se pudo contar: ${error}`}</p>;
  } else {
    contenido = <p className="tablero-datos-parrafo">El tablero todavía no tiene páginas: el efecto se cuenta sobre las combinaciones de filtros de lo que se publicaría.</p>;
  }
  return (
    <Panel
      className="tablero-datos-panel"
      title={<span className="tablero-datos-titulo"><Gauge size={16} aria-hidden="true" />Efecto en el estudio</span>}
      data-qa-geometry-group="tablero/efecto"
      data-qa-geometry-contract="intrinsic"
    >
      {contenido}
    </Panel>
  );
}
