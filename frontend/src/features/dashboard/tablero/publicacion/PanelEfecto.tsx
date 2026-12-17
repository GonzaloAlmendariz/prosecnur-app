/**
 * "Efecto en el estudio" (plan de construcción, E8; captura `22-v15-maq-datos-minimo`): por cada combinación de
 * filtros del tablero, cuántas tienen base pequeña o ningún caso con la regla de cifras vigente. Sale del resumen
 * previo del tablero publicado (`GET /paquete/resumen`, `efecto`), solo con conteos: no publica nada. Lo muestran
 * Datos > Cifras y bases y Publicación > Paquete.
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { CifrasEnTarjeta } from "../../../../components/CifrasEnTarjeta";
import { SeccionDeHoja } from "../editor/controles/Hoja";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { Gauge } from "../../../../vendor/lucide-react";
import type { EfectoEnElEstudio } from "../modelo/tipos";
import { cifrasDelEfecto, lineaDelEfecto } from "./modeloPublicacion";
import "./publicacion.css";

export function PanelEfecto({
  efecto,
  cargando = false,
  error = null,
  onReintentar,
}: {
  efecto: EfectoEnElEstudio | null;
  cargando?: boolean;
  error?: string | null;
  onReintentar?: () => void;
}) {
  let contenido;
  if (efecto && efecto.grupos === 0) {
    // Sin filtros no hay combinaciones que contar: se dice en una línea, sin tarjetas en cero.
    contenido = <p className="tablero-hoja-vacio">{lineaDelEfecto(efecto)}</p>;
  } else if (efecto) {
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
    contenido = (
      <div className="tablero-efecto-error" role="alert">
        <p className="tablero-datos-parrafo">{`No se pudo contar: ${error}`}</p>
        {onReintentar ? (
          <PulsoButton variant="secondary" size="sm" onClick={onReintentar}>
            Reintentar
          </PulsoButton>
        ) : null}
      </div>
    );
  } else {
    contenido = <p className="tablero-hoja-vacio">El tablero no tiene páginas.</p>;
  }
  return (
    <SeccionDeHoja titulo="Efecto en el estudio" icono={Gauge} grupo="tablero/efecto">
      {contenido}
    </SeccionDeHoja>
  );
}
