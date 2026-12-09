import type { ReactNode } from "react";
import type { CapaLienzo } from "../lienzo/LienzoMapa";
import { leyendaLienzo } from "../lienzo/flotantes";
import type { CapaDentro, SinCalles } from "./capaDentro";
import { leyendaManzanasDistrito, leyendaZonasDistrito } from "./CapaDistritosControles";
import "./panelCapa.css";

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
    const rural = "color-mix(in srgb, var(--pulso-module-routes) 45%, var(--pulso-mapa-fondo))";
    return (
      <>
        <span key="urbano"><i style={{ background: "var(--pulso-module-routes)", borderRadius: "50%" }} />Urbano</span>
        <span key="rural"><i style={{ background: rural, border: "1px solid var(--pulso-module-routes)", borderRadius: "50%" }} />Rural</span>
        <span key="vacio"><i style={{ background: "var(--pulso-mapa-fondo)", border: "1.25px solid var(--pulso-module-routes)", opacity: 0.8, borderRadius: "50%", transform: "scale(0.6)" }} />Sin habitantes</span>
        <span key="tamano">
          <svg className="hr-ccpp-tamanos" width="30" height="16" viewBox="0 0 30 16" aria-hidden="true">
            <circle cx="4" cy="12" r="3" />
            <circle cx="20" cy="8" r="7.5" />
          </svg>
          Tamaño según habitantes
        </span>
      </>
    );
  }
  if (o.capa === "manzanas") return <>{leyendaManzanasDistrito()}{limiteZona}</>;
  return <>{leyendaLienzo("territorio", { capa: o.capaLienzo })}{limiteZona}</>;
}
