// Telefónica › Salida a campo › Entrega al equipo: el Sheets del barrido, los archivos e impresos y las indicaciones de uso,
// en una sola pestaña. Reúne lo que estaba en Libro de barrido, Operadores, Asignación y Cierre (ADR 0161, "una acción
// tiene un solo lugar").
//
// Contrato de Superficie: sus paneles son miembros del grupo `material-campo/telefonica/salida/entrega` del shell.

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import type { CambiosSinEntregar } from "../../../api/materialTelefonicaCasos";
import { Panel } from "../../../components/Panel";
import { ClipboardList } from "../../../vendor/lucide-react";
import { ArchivosDelBarrido } from "./ArchivosDelBarrido";
import { useResumenBaseDeBarrido } from "./BaseDeBarrido";
import { SheetsDelBarrido } from "./SheetsDelBarrido";
import "./asignacion.css";
import "./baseCliente.css";
import "./entregaAlEquipo.css";

type Props = { config: ConfigTelefonica; campaignId: string; sinEntregar: CambiosSinEntregar | null; onCambio: () => void };

export function EntregaAlEquipo({ config, campaignId, sinEntregar, onCambio }: Props) {
  const resumen = useResumenBaseDeBarrido(campaignId, config.revision);
  return (
    <>
      <SheetsDelBarrido config={config} campaignId={campaignId} resumen={resumen} hayCambios={sinEntregar !== null} onCambio={onCambio} />
      <ArchivosDelBarrido config={config} campaignId={campaignId} resumen={resumen} sinEntregar={sinEntregar} onCambio={onCambio} />
      <Panel
        className="rec-tel-tarjeta"
        data-entra="sube"
        data-qa-geometry-member
        title={<><ClipboardList size={16} aria-hidden /> Indicaciones para el equipo</>}
      >
        <ul className="rec-tel-lista">
          <li>Los encabezados de la fila 1 y la columna {config.llave} no se cambian: con ellos Monitoreo reconoce cada caso.</li>
          <li>Toda fila con Intentos o Fecha lleva Status. Sin Status, el caso no entra en el avance.</li>
          <li>Para filtrar se usan vistas de filtro. Un filtro común con orden reordena la hoja de todo el equipo.</li>
        </ul>
      </Panel>
    </>
  );
}
