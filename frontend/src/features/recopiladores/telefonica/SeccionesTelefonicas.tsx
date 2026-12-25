// Campaña telefónica › Origen, Material y Entrega (P10, ADR 0155 §1). Material guarda solo la
// configuración del barrido; nombres y teléfonos viven en el archivo del operativo,
// que Monitoreo telefónico lee como hoy.
//
// Contrato de Superficie: cada pieza es una tarjeta con título (C1) que contiene su
// vacío y su error (C3); el scroll es del panel de la sección (C4).

import { Link } from "react-router-dom";

import { downloadUrl } from "../../../api/core";
import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { Panel } from "../../../components/Panel";
import { CheckCircle2, ShieldAlert } from "../../../vendor/lucide-react";
import { AjustesDeLosCasos } from "./AjustesDeLosCasos";
import { AsignacionTelefonica } from "./AsignacionTelefonica";
import { BaseDelCliente } from "./BaseDelCliente";
import { CierreDelBarrido } from "./CierreDelBarrido";
import { DocumentoDelBarrido } from "./DocumentoDelBarrido";
import { OperadoresTelefonicos } from "./OperadoresTelefonicos";
import { RondasTelefonicas, useRondaVista } from "./RondasTelefonicas";
import { TableroDeStatus } from "./TableroDeStatus";
import { A_MONITOREO_FUENTES_TELEFONICO, TraspasoTelefonico } from "./TraspasoTelefonico";
import type { useConfigTelefonica } from "./useConfigTelefonica";
import { CargaDeBloque } from "../../../components/CargaDeBloque";


type Datos = ReturnType<typeof useConfigTelefonica>;

function Cargando({ datos, titulo }: { datos: Datos; titulo: string }) {
  return (
    <Panel data-qa-geometry-member title={titulo}>
      {datos.error ? <p className="rec-terr-error" role="alert">{datos.error}</p> : <CargaDeBloque label="Leyendo la campaña" />}
    </Panel>
  );
}

/** Origen › Casos (ADR 0156): la base del cliente primero; debajo, los ajustes que no salen del Excel. */
export function CasosTelefonicos({ datos }: { datos: Datos }) {
  const { config } = datos;
  if (!config) return <Cargando datos={datos} titulo="Casos del barrido" />;
  return <CasosConBase datos={datos} config={config} />;
}

function CasosConBase({ datos, config }: { datos: Datos; config: ConfigTelefonica }) {
  const [vista, elegir] = useRondaVista(config);
  const rondas = <RondasTelefonicas config={config} vista={vista} onElegir={elegir} onNueva={() => { void datos.recargar(); }} />;
  // Con una sola ronda no hay nada que elegir: la base va primero y "Nueva ronda" queda al final.
  const variasRondas = config.rondas.length > 1;
  return (
    <div className="rec-tel-casos" data-qa-geometry-member data-qa-geometry-group="material-campo/telefonica/casos-bloques" data-qa-geometry-contract="intrinsic">
      {variasRondas ? rondas : null}
      <BaseDelCliente
        config={config}
        ronda={vista}
        alSubir={() => { void datos.recargar(); }}
        guardar={(cambio) => { void datos.guardar(cambio); }}
        guardando={datos.guardando}
      >
        {(conBase) => <AjustesDeLosCasos datos={datos} config={config} conBase={conBase} />}
      </BaseDelCliente>
      {variasRondas ? null : rondas}
    </div>
  );
}

/** Origen › Status del barrido: el catálogo de Status que usan los operadores. */
export function StatusTelefonico({ datos }: { datos: Datos }) {
  const { config } = datos;
  if (!config) return <Cargando datos={datos} titulo="Status del barrido" />;
  return <TableroDeStatus config={config} guardando={datos.guardando} error={datos.error} guardar={datos.guardar} />;
}

/** Origen › Operadores: quiénes llaman (ADR 0155 §4). */
export function OperadoresDeLaCampana({ datos }: { datos: Datos }) {
  const { config } = datos;
  if (!config) return <Cargando datos={datos} titulo="Operadores" />;
  return <OperadoresTelefonicos config={config} guardando={datos.guardando} guardar={datos.guardar} onCambio={() => { void datos.recargar(); }} />;
}

/** Entrega › Asignación a operadores: el reparto de los casos de cada cuota. */
export function AsignacionDeLaCampana({ datos, hrefOperadores }: { datos: Datos; hrefOperadores: string }) {
  const { config } = datos;
  if (!config) return <Cargando datos={datos} titulo="Operadores por cuota" />;
  return <AsignacionTelefonica config={config} hrefOperadores={hrefOperadores} onCambio={() => { void datos.recargar(); }} />;
}

/** Material › Libro de barrido: el Sheets donde trabajan los operadores. */
export function LibroTelefonico({ datos, campaignId, hrefCasos }: { datos: Datos; campaignId: string; hrefCasos: string }) {
  const { config } = datos;
  if (!config) return <Cargando datos={datos} titulo="Libro de barrido" />;
  // Igual que la plantilla (collection_barrido_plantilla.R): "Cod pulso" primero; Origen y Tanda solo con backup;
  // la cola de campo contigua y el reemplazo al final (T12). Las columnas se arman en DocumentoDelBarrido.
  return (
    <DocumentoDelBarrido
      config={config}
      campaignId={campaignId}
      hrefCasos={hrefCasos}
      hrefFuentes={A_MONITOREO_FUENTES_TELEFONICO}
      onCambio={() => { void datos.recargar(); }}
    />
  );
}

export function EntregaTelefonica({ config }: { config: ConfigTelefonica | null }) {
  const lee = config?.lee_monitoreo ?? [];
  return (
    <>
      {/* ADR 0155 §3: el traspaso con la misma tabla que aulas y territorial (etapa 7: libro en Drive y supervisión). */}
      {config ? <TraspasoTelefonico config={config} /> : null}
      {config ? <CierreDelBarrido config={config} /> : null}
      <Panel data-qa-geometry-member title={<><CheckCircle2 size={16} aria-hidden /> Lo que lee Monitoreo</>}>
        {/* R14 del mapa de responsabilidades (2 nov 2026): de dónde sale el Sheets y a dónde va. */}
        <p className="rec-terr-nota">
          La base sale del libro de barrido, que Material sube al Drive del estudio (o construye en un Sheets propio) y el equipo
          llena. Monitoreo lo toma de Material y lo muestra en{" "}
          <Link to={A_MONITOREO_FUENTES_TELEFONICO}>Insumos › Fuentes</Link>, desde donde sigue el avance. Estas columnas son la llave
          de esa lectura: no cambian de nombre.
        </p>
        {lee.length ? (
          <div className="rec-tel-columnas" data-qa-geometry-group="material-campo/telefonica/columnas-que-lee" data-qa-geometry-contract="intrinsic">{lee.map((c) => <span key={c} className="rec-tel-col">{c}</span>)}</div>
        ) : config ? (
          <p className="rec-terr-nota">Esta campaña no declara columnas de lectura para Monitoreo.</p>
        ) : <CargaDeBloque label="Leyendo la campaña" />}
      </Panel>
      {/* Par de "Lo que lee Monitoreo": comparten alto en la fila y el aire bajo la lista es suyo (C3). */}
      <Panel data-qa-geometry-member data-qa-geometry-capacity="owned" title={<><ShieldAlert size={16} aria-hidden /> Antes de abrir el Sheets al equipo</>}>
        <ul className="rec-tel-lista">
          <li>No cambies los encabezados de la fila 1 ni la llave: Monitoreo deja de reconocer el barrido.</li>
          <li>Status es obligatorio en cuanto hay Intentos o Fecha: una fila sin Status sale del avance.</li>
          <li>Para filtrar, usa vistas de filtro; un filtro con orden reordena la hoja de todos.</li>
        </ul>
      </Panel>
    </>
  );
}
