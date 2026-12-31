// Analítica y Gráficos trabajan con la base codificada. Si los códigos cambiaron después de aplicarlos, lo dicen
// junto a la cifra de casos y llevan a Aplicar.
import { NavLink, useLocation } from "react-router-dom";

import type { MarcasDeBaseActiva } from "./fasesDeBaseActivaModel";

export function CodigosSinAplicarEnBanda({ marcas }: { marcas: MarcasDeBaseActiva | null }) {
  const { pathname } = useLocation();
  const marca = marcas?.porSeccion.codificacion;
  if (!/^\/(analitica|graficos)(\/|$)/u.test(pathname) || marca?.motivo !== "codigos_cambiaron" || !marca.causa) return null;
  return (
    <NavLink className="pulso-banda-codigos" to="/codificacion?pestana=adaptar" title={`${marca.causa} Abrir Aplicar`}>
      {marca.causa.replace(/ después de aplicar\.?$/u, "")}
    </NavLink>
  );
}
