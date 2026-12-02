// Marca del estilo aplicado en la barra del informe (checklist gráficos ACNUR lámina a lámina, ítem 5): con ACNUR u otro
// estilo aplicado, el armado lo dice a la vista y enlaza a su pieza de Identidad. Sin estilo aplicado no hay marca.

import { Link, useLocation } from "react-router-dom";
import { searchDePiezaIdentidad } from "../estilo/direccionIdentidad";
import { useEstiloVigente } from "../plantillas/useEstiloVigente";

export function EstiloEnBarra() {
  const estilo = useEstiloVigente();
  const loc = useLocation();
  if (!estilo) return null;
  return (
    <Link
      className="pulso-chrome-status-chip pulso-f6-barra-chip pulso-f6-barra-estilo"
      to={{ pathname: loc.pathname, search: searchDePiezaIdentidad(loc.search, "linea") }}
      title={`Estilo del informe: ${estilo.nombre}. Se cambia en Identidad.`}
      data-estilo-informe={estilo.id}
    >
      <i className="pulso-f6-barra-estilo-color" style={{ background: estilo.apariencia.barras }} aria-hidden="true" />
      <span className="pulso-f6-barra-estilo-rotulo">Estilo</span>
      <span className="pulso-f6-barra-estilo-nombre">{estilo.nombre}</span>
    </Link>
  );
}
