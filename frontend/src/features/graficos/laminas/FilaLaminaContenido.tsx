// El interior de una fila de lámina de la Estructura (número, tipo, título, pregunta, partes y punto de estado) y su
// réplica para el fantasma del arrastre. Lo comparten el botón real de la fila y el `DragOverlay`, para que lo que se
// levanta sea exactamente lo que se tomó.

import { IconoTipo } from "../iconos/IconoTipo";
import { formatoConteo } from "../../../lib/formatoNumero";
import { ETIQUETA_ESTADO } from "./estadoLamina";
import type { ResumenLamina } from "./laminasStore";
import { detalleDeFila, type LaminaEnEstructura } from "./modeloEstructura";

export type MarcaValidacion = "error" | "warning";

const CON_PUNTO = new Set(["error", "aviso", "ruta-anterior"]);

export function puntoDeEstado(resumen: ResumenLamina | undefined, validacion: MarcaValidacion | undefined): { clase: string; texto: string } {
  if (validacion === "error") return { clase: "error", texto: "Tiene un problema que bloquea exportar" };
  if (resumen?.estado === "ruta_anterior") return { clase: "ruta-anterior", texto: "Sale como imagen" };
  if (validacion === "warning" || (resumen && resumen.avisos > 0)) return { clase: "aviso", texto: "Tiene avisos" };
  if (resumen?.estado) return { clase: resumen.estado === "sin_grafico" ? "sin-grafico" : "nativa", texto: ETIQUETA_ESTADO[resumen.estado] };
  return { clase: "sin-ver", texto: "Estado por conocer: se sabe al generar su vista" };
}

type Props = {
  lamina: LaminaEnEstructura;
  resumen: ResumenLamina | undefined;
  punto: { clase: string; texto: string };
};

export function ContenidoFilaLamina({ lamina, resumen, punto }: Props) {
  const detalle = detalleDeFila(lamina);
  return (
    <>
      <span className="pulso-f6-lamina-pos" aria-hidden="true">{lamina.posicion}</span>
      {/* Hallazgo 5: el tipo de composición va en el ícono (su title); el subtítulo es de la pregunta. */}
      <span className="pulso-f6-lamina-tipo" title={lamina.tipoLabel}>
        <IconoTipo clase="lamina" tipo={lamina.tipo} size={20} />
      </span>
      <span className="pulso-f6-lamina-texto">
        <span className="pulso-f6-lamina-titulo">{lamina.titulo}</span>
        {/* X2 H3: la pregunta y "y N más" corren en el mismo renglón y bajan a un segundo si no caben; el conteo no
            reserva ancho fijo. El texto entero queda en el title de la fila. */}
        <span className="pulso-f6-lamina-detalle">
          <span className="pulso-f6-lamina-pregunta">{detalle.texto}</span>
          {detalle.mas > 0 && <span className="pulso-f6-lamina-mas">{` y ${formatoConteo(detalle.mas)} más`}</span>}
        </span>
      </span>
      {resumen && resumen.partes > 1 && (
        <span className="pulso-f6-lamina-partes" aria-hidden="true">×{resumen.partes}</span>
      )}
      {/* Sólo se marca lo que pide atención: el punto vacío en cada lámina sin vista previa era ruido, no un estado. */}
      {CON_PUNTO.has(punto.clase) && <span className={`pulso-f6-punto is-${punto.clase}`} title={punto.texto} aria-hidden="true" />}
    </>
  );
}

/** La réplica de la fila tomada, para el `DragOverlay`: la misma caja y el mismo contenido, sin ser un botón. */
export function FantasmaFilaLamina({ lamina, activa, sangria, resumen, validacion }: {
  lamina: LaminaEnEstructura;
  activa: boolean;
  sangria: 0 | 1 | 2;
  resumen: ResumenLamina | undefined;
  validacion: MarcaValidacion | undefined;
}) {
  return (
    <div className={`pulso-f6-lamina-replica is-sangria-${sangria}${activa ? " is-activa" : ""}`}>
      <ContenidoFilaLamina lamina={lamina} resumen={resumen} punto={puntoDeEstado(resumen, validacion)} />
    </div>
  );
}
