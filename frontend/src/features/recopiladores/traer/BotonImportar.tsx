// "Importar de otro estudio" en la cabecera de la pestaña que edita esa pieza (guion, Status, códigos, credenciales,
// ficha): abre el mismo diálogo de la lista con esa pieza elegida.

import { useLocation, useNavigate } from "react-router-dom";

import type { TipoDePieza } from "../../../api/materialTraer";
import { PulsoButton } from "../../../components/PulsoButton";
import { conNivel } from "../../../lib/navegacion/direccion";
import { FolderOpen } from "../../../vendor/lucide-react";
import { PANEL_TRAER_DE_OTRO_ESTUDIO } from "../campanas/panelesCampanas";

export function BotonImportar({ pieza }: { pieza: TipoDePieza }) {
  const location = useLocation();
  const navigate = useNavigate();
  const abrir = () => {
    const search = conNivel(conNivel(location.search, "panel", PANEL_TRAER_DE_OTRO_ESTUDIO.id), "foco", pieza);
    navigate({ pathname: location.pathname, search }, { replace: true });
  };
  return (
    <PulsoButton variant="secondary" size="sm" onClick={abrir} data-ayuda="importar" data-retorno={PANEL_TRAER_DE_OTRO_ESTUDIO.id}>
      <FolderOpen size={14} aria-hidden="true" /> Importar de otro estudio
    </PulsoButton>
  );
}
