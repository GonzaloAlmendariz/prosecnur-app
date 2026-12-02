// Revisión › Material de una UMP (prototipo v42, `territorial.revision.hojas`): todo lo que lleva el encuestador
// para una UMP, en miniatura: la ficha (cara 1 y cara 2), la hoja de ruteo y la de consolidados. Son las mismas
// maquetas de Material, con el encuestador y los supervisores del Plan de campo; la hoja real es el PDF.
//
// "PDF de prueba" genera las tres piezas de la UMP elegida (la ficha con `ficha-ump` y las dos hojas con `papel`).
// "PDF del lote" genera las hojas de ruteo y de consolidados de todas las titulares; las fichas de todas las UMP
// salen en el paquete de campo (Entrega › Paquetes), porque no hay un PDF de fichas por lote.
//
// Contrato de Superficie: el panel es miembro del grupo de la pestaña que declara el shell; las miniaturas son un
// grupo `equal` (mismo marco A4) y la rejilla es dueña de su vacío (C3). El scroll es del panel de la sección (C4).

import { useState } from "react";
import { Link } from "react-router-dom";

import { apiHojasRutaFichaUmp } from "../../../api/hojasRuta";
import { apiMaterialTerritorialPapel, type AsignacionTerritorial, type UnidadesTerritoriales } from "../../../api/materialTerritorial";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { Eye, Printer } from "../../../vendor/lucide-react";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import { rotuloZona } from "../../hojasRuta/mapa/territorio/resumenDistrito";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { useFormatos } from "./HojasDeCampo";
import { MaquetaDeConsolidados, MaquetaDeRuteo } from "./MaquetaDeHoja";
import { MaquetaFicha, parejaDeUnidad } from "./MaquetaFicha";
import { MiniaturaA4 } from "./MiniaturaA4";
import { personalDeFicha } from "./modeloSupervisores";
import { PastillaDePaso } from "./PastillaDePaso";
import "./maquetaDeHoja.css";
import "./revisionTerritorial.css";

type Props = {
  campaignId: string;
  unidades: UnidadesTerritoriales;
  /** La asignación leída por la campaña; `null` mientras se lee o si no se pudo leer. */
  asignacion: AsignacionTerritorial | null;
  /** Entrega › Paquetes, donde sale el paquete de campo con las fichas de todas las UMP. */
  hrefPaquetes: string;
};

export function MaterialDeUnaUmp({ campaignId, unidades, asignacion, hrefPaquetes }: Props) {
  const units = unidades.units;
  const [elegida, setElegida] = useState(units[0]?.unit_id ?? "");
  const unidad = units.find((u) => u.unit_id === elegida) ?? units[0] ?? null;
  const indice = unidad ? units.indexOf(unidad) : -1;
  const ir = (paso: -1 | 1) => { const destino = units[indice + paso]; if (destino) setElegida(destino.unit_id); };
  const { formatos } = useFormatos(campaignId);
  const ficha = useGeneracion({ titulo: "Ficha de la UMP", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "la" });
  const ruteo = useGeneracion({ titulo: "Hoja de ruteo", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "la" });
  const consolidados = useGeneracion({ titulo: "Hoja de consolidados", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "la" });
  const generando = [ficha, ruteo, consolidados].some((g) => g.estado.fase === "en_curso");
  const titulares = units.filter((u) => u.role === "titular").length;
  const totalUmp = units.length;

  if (!unidad) return null;
  const personal = personalDeFicha(asignacion, unidad);
  const prueba = () => {
    void ficha.ejecutar(() => apiHojasRutaFichaUmp(unidad.unit_id, "pdf"), { titulo: `Ficha de ${unidad.label}` });
    void ruteo.ejecutar(() => apiMaterialTerritorialPapel(campaignId, "ruteo", { unidad: unidad.unit_id }), { titulo: `Hoja de ruteo de ${unidad.label}` });
    void consolidados.ejecutar(() => apiMaterialTerritorialPapel(campaignId, "consolidados", { unidad: unidad.unit_id }), { titulo: `Hoja de consolidados de ${unidad.label}` });
  };
  const lote = () => {
    void ruteo.ejecutar(() => apiMaterialTerritorialPapel(campaignId, "ruteo", { alcance: "titulares" }), { titulo: "Hojas de ruteo de las titulares" });
    void consolidados.ejecutar(() => apiMaterialTerritorialPapel(campaignId, "consolidados", { alcance: "titulares" }), { titulo: "Hojas de consolidados de las titulares" });
  };
  // Las hojas de ruteo y de consolidados son tablas anchas: se dibujan a 900 px para que ninguna cabecera se parta.
  const piezas = [
    { id: "cara-1", rotulo: "Ficha, cara 1", hoja: <MaquetaFicha unidad={unidad} pareja={parejaDeUnidad(units, unidad)} campaignId={campaignId} personal={personal} cara={1} /> },
    { id: "cara-2", rotulo: "Ficha, cara 2", hoja: <MaquetaFicha unidad={unidad} campaignId={campaignId} cara={2} /> },
    {
      id: "ruteo",
      rotulo: "Hoja de ruteo",
      hoja: <MaquetaDeRuteo unidad={unidad} caras={1} encuestador={personal ? personal.encuestador || null : undefined} extras={formatos?.extras_ruteo ?? []} criterio={formatos?.columna_criterio ?? ""} />,
    },
    {
      id: "consolidados",
      rotulo: "Hoja de consolidados",
      hoja: <MaquetaDeConsolidados unidad={unidad} extras={formatos?.extras_consolidado ?? []} criterio={formatos?.columna_criterio ?? ""} codigos={formatos?.codigos} />,
    },
  ];

  return (
    <Panel
      className="rec-terr-material-ump"
      data-qa-geometry-member
      title={<><Eye size={16} aria-hidden /> Material de una UMP</>}
      actions={(
        <>
          <PulsoButton variant="secondary" size="sm" disabled={generando || unidades.stale} onClick={prueba} title={`Ficha, hoja de ruteo y hoja de consolidados de ${unidad.label}`}>
            <Printer size={14} aria-hidden /> PDF de prueba
          </PulsoButton>
          <PulsoButton variant="primary" size="sm" disabled={!titulares || generando || unidades.stale} onClick={lote} title="Hojas de ruteo y de consolidados de todas las titulares">
            <Printer size={14} aria-hidden /> PDF del lote
          </PulsoButton>
        </>
      )}
    >
      <div className="rec-terr-revision-barra">
        <div className="rec-terr-campo">
          <span aria-hidden>UMP</span>
          <PulsoSelect
            size="sm"
            ariaLabel="UMP del material"
            value={elegida || undefined}
            onValueChange={setElegida}
            options={units.map((u) => ({ value: u.unit_id, label: `${u.label}, ${nombreDistrito(u.distrito)}${u.zona ? `, zona ${rotuloZona(u.zona)}` : ""}` }))}
          />
          <PastillaDePaso indice={indice} total={totalUmp} onIr={ir} cosa="UMP" />
        </div>
      </div>
      <ul
        key={unidad.unit_id}
        className="rec-terr-miniaturas"
        aria-label={`Material de ${unidad.label}`}
        data-qa-geometry-group="material-campo/territorial/revision/hojas/miniaturas"
        data-qa-geometry-contract="equal"
        data-qa-geometry-capacity="owned"
      >
        {piezas.map((p) => (
          <li key={p.id} className="rec-terr-miniatura-tarjeta">
            <MiniaturaA4 lienzo={p.id === "ruteo" || p.id === "consolidados" ? 900 : 720}>{p.hoja}</MiniaturaA4>
            <span className="rec-terr-miniatura-pie"><strong>{p.rotulo}</strong></span>
          </li>
        ))}
      </ul>
      <p className="rec-terr-nota">Las fichas de todas las UMP salen en el paquete de campo, en <Link to={hrefPaquetes}>Paquetes</Link>.</p>
      <div className="rec-terr-revision-entregables">
        <ContenedorEntregable estado={ficha.estado} forma="bloque" onCerrar={ficha.cerrar} />
        <ContenedorEntregable estado={ruteo.estado} forma="bloque" onCerrar={ruteo.cerrar} />
        <ContenedorEntregable estado={consolidados.estado} forma="bloque" onCerrar={consolidados.cerrar} />
      </div>
    </Panel>
  );
}
