// Telefónica › Entrega › Traspaso a Monitoreo (ADR 0155 §3, etapa 7): la tabla común del traspaso con las filas de
// la campaña telefónica, que leen la configuración (el libro de barrido) y la supervisión (bases y cortes).
//
// Contrato de Superficie: la superficie es la de TraspasoAMonitoreo. Mientras la supervisión se lee, las filas
// dicen "Leyendo" y la carga del kit (CargaDeBloque) publica "todavía no" para que el QA no capture a medias.

import { useNavigate } from "react-router-dom";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { PulsoButton } from "../../../components/PulsoButton";
import { serializarDireccion } from "../../../lib/navegacion/direccion";
import { Activity } from "../../../vendor/lucide-react";
import { TraspasoAMonitoreo } from "../campanas/TraspasoAMonitoreo";
import { PROPIO_TELEFONICO } from "../campanas/filasDelTraspaso";
import { filasDelTraspasoTelefonico, type LecturaDeSupervision } from "./filasDelTraspasoTelefonico";
import { useSupervisionTelefonica } from "./SupervisionTelefonica";

/** Insumos › Fuentes de Monitoreo telefónico, donde se ve el barrido que toma de Material. */
export const A_MONITOREO_FUENTES_TELEFONICO = serializarDireccion({ modulo: "monitoreo", modo: "telefonico", seccion: "insumos", pestana: "fuentes" });

export function TraspasoTelefonico({ config }: { config: ConfigTelefonica }) {
  const navigate = useNavigate();
  const sup = useSupervisionTelefonica(config.campaign_id);
  const lectura: LecturaDeSupervision = sup.datos ?? (sup.cargando ? null : "error");
  return (
    <TraspasoAMonitoreo
      modo="telefonico"
      filas={filasDelTraspasoTelefonico(config, lectura)}
      propio={PROPIO_TELEFONICO}
      accion={<PulsoButton variant="primary" size="sm" onClick={() => navigate(A_MONITOREO_FUENTES_TELEFONICO)}><Activity size={15} aria-hidden />Abrir Monitoreo</PulsoButton>}
      pie={lectura === null ? <CargaDeBloque label="Leyendo la supervisión" /> : null}
    />
  );
}
