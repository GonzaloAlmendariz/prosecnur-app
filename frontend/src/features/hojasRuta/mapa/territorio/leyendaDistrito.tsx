import type { ReactNode } from "react";
import type { CapaLienzo } from "../lienzo/LienzoMapa";
import { leyendaLienzo } from "../lienzo/flotantes";
import type { CapaDentro, SinCalles } from "./capaDentro";
import { leyendaManzanasDistrito, leyendaZonasDistrito } from "./CapaDistritosControles";

/**
 * Leyenda del mapa en la vista de distrito (loop de pulido, L7): dice lo que la capa pinta y nada más. Calles sólo
 * nombra las jerarquías que el distrito tiene (Mariano Melgar no tiene vías expresas y la leyenda las mostraba), y las
 * capas que dibujan el límite de las zonas en segundo plano lo nombran.
 */
const NOMBRE_RANGO: Record<1 | 2 | 3, string> = { 3: "Vía expresa", 2: "Avenida", 1: "Jirón" };

const limiteZona = (
  <span key="zona"><i style={{ background: "transparent", border: "1.5px solid var(--pulso-text-soft)", opacity: 0.6 }} />Límite de zona censal</span>
);

export function leyendaDistrito(o: { capa: CapaDentro; capaLienzo: CapaLienzo; sinCalles: SinCalles | null; rangos: readonly (1 | 2 | 3)[] }): ReactNode {
  if (o.capa === "zonas") return leyendaZonasDistrito();
  if (o.capa === "calles") {
    if (o.sinCalles) return null;
    const rangos = o.rangos.length ? ([3, 2, 1] as const).filter((r) => o.rangos.includes(r)) : ([3, 2, 1] as const);
    return (
      <>
        {rangos.map((r) => <span key={r}><i className="hr-via-muestra" data-rango={r} />{NOMBRE_RANGO[r]}</span>)}
        {limiteZona}
      </>
    );
  }
  if (o.capa === "centros") {
    return (
      <>
        <span key="urbano"><i style={{ background: "var(--pulso-module-routes)", borderRadius: 1 }} />Centro poblado urbano</span>
        <span key="rural"><i style={{ background: "var(--pulso-module-routes)", borderRadius: "50%", transform: "scale(0.8)" }} />Centro poblado rural</span>
      </>
    );
  }
  if (o.capa === "manzanas") return <>{leyendaManzanasDistrito()}{limiteZona}</>;
  return <>{leyendaLienzo("territorio", { capa: o.capaLienzo })}{limiteZona}</>;
}
