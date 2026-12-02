// Chip del formato en la barra del informe (revamp "formato del informe", fase 1): la portada y una lámina del formato
// vigente, una sobre otra, y su nombre. Enlaza a la pestaña Formato, donde se ve entero y se cambia. Antes sólo salía
// con un estilo aplicado; ahora Pulso también es un formato y se nombra.

import { Link, useLocation } from "react-router-dom";
import { searchDeFormato } from "../estilo/direccionIdentidad";
import { useFormatoVigente } from "../formato/useFormatos";
import "../formato/formato.css";

export function EstiloEnBarra() {
  const f = useFormatoVigente();
  const loc = useLocation();
  return (
    <Link
      className="pulso-chrome-status-chip pulso-f6-barra-chip pulso-f6-barra-estilo"
      to={{ pathname: loc.pathname, search: searchDeFormato(loc.search) }}
      title={`Formato del informe: ${f.nombre}. Se ve y se cambia en la pestaña Formato.`}
      data-estilo-informe={f.id}
    >
      <span className="pulso-formato-pila" aria-hidden="true">
        <i style={{ background: f.portada.fondo }} />
        <i style={{ background: f.lamina.fondo }}>
          <b style={{ background: f.lamina.titulo.color }} />
          <u style={{ background: f.graf.principal }} />
        </i>
      </span>
      <span className="pulso-f6-barra-estilo-nombre">Formato {f.nombre}</span>
    </Link>
  );
}
