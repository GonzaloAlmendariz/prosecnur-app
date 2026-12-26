// Campaña telefónica › Origen, Material y Entrega (P10, ADR 0155 §1). Material guarda solo la
// configuración del barrido; nombres y teléfonos viven en el archivo del operativo,
// que Monitoreo telefónico lee como hoy.
//
// Contrato de Superficie: cada pieza es una tarjeta con título (C1) que contiene su
// vacío y su error (C3); el scroll es del panel de la sección (C4).

import { Link } from "react-router-dom";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import type { CambiosSinEntregar, FilaDelLibro } from "../../../api/materialTelefonicaCasos";
import { Alert } from "../../../components/Alert";
import { Panel } from "../../../components/Panel";
import { CheckCircle2 } from "../../../vendor/lucide-react";
import { AjustesDeLosCasos } from "./AjustesDeLosCasos";
import { AsignacionTelefonica } from "./AsignacionTelefonica";
import { BaseDelCliente } from "./BaseDelCliente";
import { CierreDelBarrido } from "./CierreDelBarrido";
import { EntregaAlEquipo } from "./EntregaAlEquipo";
import { LibroDeBarrido } from "./LibroDeBarrido";
import { OperadoresTelefonicos } from "./OperadoresTelefonicos";
import { RondasTelefonicas, useRondaVista } from "./RondasTelefonicas";
import { TableroDeStatus } from "./TableroDeStatus";
import { A_MONITOREO_FUENTES_TELEFONICO, TraspasoTelefonico } from "./TraspasoTelefonico";
import { textoSinEntregar } from "./modeloSinEntregar";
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
export function CasosTelefonicos({ datos, sinEntregar, hrefEntrega, rondaDelModelo }: { datos: Datos; sinEntregar: CambiosSinEntregar | null; hrefEntrega: string; rondaDelModelo: boolean }) {
  const { config } = datos;
  if (!config) return <Cargando datos={datos} titulo="Casos del barrido" />;
  return <CasosConBase sinEntregar={sinEntregar} hrefEntrega={hrefEntrega} datos={datos} config={config} rondaDelModelo={rondaDelModelo} />;
}

function CasosConBase({ datos, config, sinEntregar, hrefEntrega, rondaDelModelo }: { datos: Datos; sinEntregar: CambiosSinEntregar | null; hrefEntrega: string; config: ConfigTelefonica; rondaDelModelo: boolean }) {
  const [vista, elegir] = useRondaVista(config);
  const rondas = <RondasTelefonicas config={config} vista={vista} onElegir={elegir} onNueva={() => { void datos.recargar(); }} />;
  // Con una sola ronda no hay nada que elegir: la base va primero y "Nueva ronda" queda al final. Si la campaña ya es
  // una ronda del Modelo de Monitoreo, la siguiente es otra campaña y aquí no se cuenta otra vez.
  const variasRondas = config.rondas.length > 1;
  return (
    <div className="rec-tel-casos" data-qa-geometry-member data-qa-geometry-group="material-campo/telefonica/casos-bloques" data-qa-geometry-contract="intrinsic">
      {sinEntregar ? (
        <Alert kind="warn" acciones={<Link className="rec-tel-comprobacion-enlace" to={hrefEntrega}>Ver la entrega</Link>}>
          {`${textoSinEntregar(sinEntregar)} desde la última entrega. El equipo todavía no tiene estos cambios.`}
        </Alert>
      ) : null}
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
      {variasRondas || rondaDelModelo ? null : rondas}
    </div>
  );
}

/** Origen › Estados del barrido: el catálogo de estados que usan los operadores. */
export function StatusTelefonico({ datos }: { datos: Datos }) {
  const { config } = datos;
  if (!config) return <Cargando datos={datos} titulo="Estados del barrido" />;
  return <TableroDeStatus config={config} guardando={datos.guardando} error={datos.error} guardar={datos.guardar} />;
}

/** Origen › Operadores: quiénes llaman (ADR 0155 §4). */
export function OperadoresDeLaCampana({ datos }: { datos: Datos }) {
  const { config } = datos;
  if (!config) return <Cargando datos={datos} titulo="Operadores" />;
  return <OperadoresTelefonicos config={config} guardando={datos.guardando} guardar={datos.guardar} onCambio={() => { void datos.recargar(); }} />;
}

/** Salida a campo › Asignación a operadores: el reparto de los casos de cada cuota. */
export function AsignacionDeLaCampana({ datos, hrefOperadores, hrefEntrega }: { datos: Datos; hrefOperadores: string; hrefEntrega: string }) {
  const { config } = datos;
  if (!config) return <Cargando datos={datos} titulo="Operadores por cuota" />;
  return <AsignacionTelefonica config={config} hrefOperadores={hrefOperadores} hrefEntrega={hrefEntrega} onCambio={() => { void datos.recargar(); }} />;
}

/** Preparación › Libro de barrido: las hojas y las columnas donde trabajan los operadores. */
export function LibroTelefonico({ datos, primeras, campaignId, hrefEntrega }: { datos: Datos; primeras: readonly FilaDelLibro[]; campaignId: string; hrefEntrega: string }) {
  const { config } = datos;
  if (!config) return <Cargando datos={datos} titulo="Libro de barrido" />;
  return <LibroDeBarrido config={config} primeras={primeras} campaignId={campaignId} hrefEntrega={hrefEntrega} onCambio={() => { void datos.recargar(); }} />;
}

/** Salida a campo › Entrega al equipo: el Sheets, los archivos y los impresos. */
export function EntregaDeLaCampana({ datos, campaignId, sinEntregar }: { datos: Datos; sinEntregar: CambiosSinEntregar | null; campaignId: string }) {
  const { config } = datos;
  if (!config) return <Cargando datos={datos} titulo="Sheets del barrido" />;
  return <EntregaAlEquipo sinEntregar={sinEntregar} config={config} campaignId={campaignId} onCambio={() => { void datos.recargar(); }} />;
}

export function EntregaTelefonica({ config }: { config: ConfigTelefonica | null }) {
  const lee = config?.lee_monitoreo ?? [];
  return (
    <>
      {/* ADR 0155 §3: el traspaso con la misma tabla que aulas y territorial (etapa 7: libro en Drive y supervisión). */}
      {config ? <TraspasoTelefonico config={config} /> : null}
      {config ? <CierreDelBarrido config={config} /> : null}
      <Panel className="rec-tel-lectura" data-qa-geometry-member title={<><CheckCircle2 size={16} aria-hidden /> Columnas que lee Monitoreo</>}>
        <p className="rec-terr-nota">
          Del Sheets del barrido, Monitoreo cuenta el avance con estas columnas, en{" "}
          <Link to={A_MONITOREO_FUENTES_TELEFONICO}>Insumos › Fuentes</Link>. No cambian de nombre.
        </p>
        {lee.length ? (
          <div className="rec-tel-columnas" data-qa-geometry-group="material-campo/telefonica/columnas-que-lee" data-qa-geometry-contract="intrinsic">{lee.map((c) => <span key={c} className="rec-tel-col">{c}</span>)}</div>
        ) : config ? (
          <p className="rec-terr-nota">Esta campaña no declara columnas de lectura para Monitoreo.</p>
        ) : <CargaDeBloque label="Leyendo la campaña" />}
      </Panel>
    </>
  );
}
