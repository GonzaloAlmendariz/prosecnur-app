// Entrega › Traspaso: "Sheets del estudio" (prototipo v42, `aulas.entrega.traspaso`). Qué hojas del libro son del
// equipo y cuáles reescribe la app al construir las tablas. Las listas son las del publicador de Monitoreo
// (`.malp_hojas_equipo()` y `.malp_hojas_app()` en api/R/monitoreo_aulas_publicar_libro.R); si cambian allí,
// cambian aquí.

import { Panel } from "../../../components/Panel";
import { FileSpreadsheet } from "../../../vendor/lucide-react";
import "./piezasDeAulas.css";

export const HOJAS_DEL_EQUIPO = ["Aulas Agendadas", "Aulas Aplicadas (Campo)"] as const;
export const HOJAS_DE_LA_APP = ["Base de control", "Plan del día", "Avance de campo", "Avance de agendación"] as const;

export function SheetsDelEstudio() {
  return (
    <Panel
      className="rec-aul-sheets"
      data-qa-geometry-member
      title={<><FileSpreadsheet size={16} aria-hidden /> Sheets del estudio</>}
    >
      <div
        className="rec-aul-sheets-bloques"
        data-qa-geometry-group="material-campo/aulas/entrega/traspaso/sheets-del-estudio"
        data-qa-geometry-contract="intrinsic"
      >
        <section className="rec-aul-bloque" aria-labelledby="rec-aul-sheets-equipo">
          <strong id="rec-aul-sheets-equipo">Del equipo</strong>
          <ul>{HOJAS_DEL_EQUIPO.map((h) => <li key={h}>{h}</li>)}</ul>
          <p>La app solo las siembra si están vacías; después no las toca.</p>
        </section>
        <section className="rec-aul-bloque" aria-labelledby="rec-aul-sheets-app">
          <strong id="rec-aul-sheets-app">De la app</strong>
          <ul>{HOJAS_DE_LA_APP.map((h) => <li key={h}>{h}</li>)}</ul>
          <p>Se actualizan cada vez que se construyen las tablas.</p>
        </section>
      </div>
    </Panel>
  );
}
