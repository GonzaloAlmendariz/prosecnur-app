// Campaña telefónica › Origen, Material y Entrega (P10, ADR 0155 §1). Material guarda sólo la
// configuración del barrido; nombres y teléfonos viven en el archivo del operativo,
// que Monitoreo telefónico lee como hoy.
//
// Contrato de Superficie: cada pieza es una tarjeta con título (C1) que contiene su
// vacío y su error (C3); el scroll es del panel de la sección (C4).

import { useEffect, useId, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { downloadUrl } from "../../../api/core";
import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { PulsoTextarea } from "../../../components/PulsoTextarea";
import { Activity, CheckCircle2, ClipboardList, ShieldAlert, Table2 } from "../../../vendor/lucide-react";
import { TraspasoAMonitoreo } from "../campanas/TraspasoAMonitoreo";
import { PROPIO_TELEFONICO, filasDelTraspasoTelefonico } from "../campanas/filasDelTraspaso";
import { AsignacionTelefonica } from "./AsignacionTelefonica";
import { BaseDelCliente } from "./BaseDelCliente";
import { DocumentoDelBarrido } from "./DocumentoDelBarrido";
import { OperadoresTelefonicos } from "./OperadoresTelefonicos";
import { RondasTelefonicas, useRondaVista } from "./RondasTelefonicas";
import { TableroDeStatus } from "./TableroDeStatus";
import { partirLista } from "./modeloTelefonico";
import { serializarDireccion } from "../../../lib/navegacion/direccion";
import type { useConfigTelefonica } from "./useConfigTelefonica";
import { CargaDeBloque } from "../../../components/CargaDeBloque";

/** Donde Monitoreo telefónico conecta el Sheets del barrido. */
const A_MONITOREO_FUENTES_TELEFONICO = serializarDireccion({ modulo: "monitoreo", modo: "telefonico", seccion: "insumos", pestana: "fuentes" });

type Datos = ReturnType<typeof useConfigTelefonica>;

const TELEFONOS = [[1, "Uno"], [2, "Dos"], [3, "Tres"], [4, "Cuatro"]] as const;
// T13: RMS dice «Observaciones»; PDM, MDV y CBI, «Observación». Monitoreo no lee esa columna.
const OBSERVACIONES = ["Observación", "Observaciones"] as const;

function Cargando({ datos, titulo }: { datos: Datos; titulo: string }) {
  return (
    <Panel data-qa-geometry-member title={titulo}>
      {datos.error ? <p className="rec-terr-error" role="alert">{datos.error}</p> : <CargaDeBloque label="Leyendo la campaña…" />}
    </Panel>
  );
}

/** Origen › Casos (ADR 0156): rondas y base del cliente arriba; debajo, la llave, los teléfonos y los estratos. */
export function CasosTelefonicos({ datos }: { datos: Datos }) {
  const { config } = datos;
  if (!config) return <Cargando datos={datos} titulo="Casos del barrido" />;
  return <CasosConBase datos={datos} config={config} />;
}

function CasosConBase({ datos, config }: { datos: Datos; config: ConfigTelefonica }) {
  const [vista, elegir] = useRondaVista(config);
  const idLlave = useId();
  return (
    <div className="rec-tel-casos" data-qa-geometry-member data-qa-geometry-group="material-campo/telefonica/casos-bloques" data-qa-geometry-contract="intrinsic">
      <RondasTelefonicas config={config} vista={vista} onElegir={elegir} onNueva={() => { void datos.recargar(); }} />
      <BaseDelCliente config={config} ronda={vista} onEditar={() => document.getElementById(idLlave)?.focus()} />
      <div className="rec-terr-tarjetas rec-tel-pares" data-qa-geometry-member data-qa-geometry-group="material-campo/telefonica/casos-config" data-qa-geometry-contract="equal">
        <ConfiguracionDeCasos datos={datos} idLlave={idLlave} />
      </div>
    </div>
  );
}

function ConfiguracionDeCasos({ datos, idLlave }: { datos: Datos; idLlave: string }) {
  const { config, guardando, guardar, error } = datos;
  const [llave, setLlave] = useState("");
  const [estratos, setEstratos] = useState("");
  const [muestra, setMuestra] = useState("0");
  const [backup, setBackup] = useState("0");
  useEffect(() => {
    if (!config) return;
    setLlave(config.llave);
    setEstratos(config.estratos.join(", "));
    setMuestra(String(config.muestra));
    setBackup(String(config.backup));
  }, [config]);
  if (!config) return <Cargando datos={datos} titulo="Casos del barrido" />;

  const nMuestra = Number(muestra); const nBackup = Number(backup);
  const casosValidos = Number.isInteger(nMuestra) && nMuestra >= 0 && Number.isInteger(nBackup) && nBackup >= 0;
  const cambio = {
    llave: llave.trim() || "Código",
    estratos: partirLista(estratos),
    muestra: nMuestra,
    backup: nBackup,
  };
  const sucio = cambio.llave !== config.llave || cambio.muestra !== config.muestra || cambio.backup !== config.backup
    || cambio.estratos.join("|") !== config.estratos.join("|");

  return (
    <>
      <Panel className="rec-tel-tarjeta" data-entra="sube" data-qa-geometry-member title={<><ClipboardList size={16} aria-hidden /> Casos del barrido</>}>
        <p className="rec-terr-nota">
          Cuántos casos entrega el cliente y cómo se identifican.
        </p>
        <div className="rec-tel-campos" data-qa-geometry-group="material-campo/telefonica/casos-campos" data-qa-geometry-contract="equal">
          <div className="rec-terr-campo">
            <span aria-hidden>Casos de muestra</span>
            <PulsoInput size="sm" type="number" min={0} aria-label="Casos de muestra" value={muestra} disabled={guardando} onChange={(e) => setMuestra(e.target.value)} />
          </div>
          <div className="rec-terr-campo">
            <span aria-hidden>Casos de respaldo</span>
            <PulsoInput size="sm" type="number" min={0} aria-label="Casos de respaldo" value={backup} disabled={guardando} onChange={(e) => setBackup(e.target.value)} />
          </div>
          <div className="rec-terr-campo">
            <span aria-hidden>Llave del caso</span>
            <PulsoInput id={idLlave} size="sm" aria-label="Llave del caso" maxLength={40} placeholder="Código" value={llave} disabled={guardando} onChange={(e) => setLlave(e.target.value)} />
          </div>
        </div>
        <div className="rec-terr-campo">
          <span aria-hidden>Estratos (separados por coma)</span>
          <PulsoTextarea size="sm" lineas={1} lineasMaximas={4} aria-label="Estratos" placeholder="Por ejemplo: Periodo de Llegada, Sede" value={estratos} disabled={guardando} onChange={(e) => setEstratos(e.target.value)} />
        </div>
        <div className="rec-tel-pie">
          {error ? <span className="rec-terr-error" role="alert">{error}</span>
            : !casosValidos ? <span className="rec-terr-nota">Los casos son enteros desde cero.</span>
            : <span className="rec-terr-nota">{sucio ? "Hay cambios sin guardar." : "Sin cambios."}</span>}
          <PulsoButton variant="primary" size="sm" disabled={!sucio || !casosValidos || guardando} onClick={() => void guardar(cambio)}>
            {guardando ? "Guardando…" : "Guardar casos"}
          </PulsoButton>
        </div>
      </Panel>

      <Panel className="rec-tel-tarjeta" data-entra="sube" data-qa-geometry-member title={<><Table2 size={16} aria-hidden /> Contacto</>}>
        <p className="rec-terr-nota">Cómo se llama a cada caso. Se guarda al elegir.</p>
        <div className="rec-tel-ajustes" data-qa-geometry-group="material-campo/telefonica/contacto" data-qa-geometry-contract="intrinsic">
        <div className="rec-tel-ajuste">
        <span>Teléfonos por caso</span>
        <GlidingRadioGroup
          value={config.telefonos}
          options={TELEFONOS}
          getOptionValue={(o) => o[0]}
          onValueChange={(v) => void guardar({ telefonos: v })}
          className="rec-terr-opciones"
          aria-label="Teléfonos por caso"
          getOptionProps={() => ({ disabled: guardando })}
        >
          {(o) => <span>{o[1]}</span>}
        </GlidingRadioGroup>
        </div>
        <div className="rec-tel-ajuste">
        <span>Reemplazo</span>
        <PulsoSwitch size="sm" label="Desde el respaldo" checked={config.reemplazo} disabled={guardando} onCheckedChange={(v) => void guardar({ reemplazo: v })} />
        </div>
        <div className="rec-tel-ajuste">
        <span>Rótulo de la observación</span>
        <GlidingRadioGroup
          value={config.observacion}
          options={OBSERVACIONES}
          getOptionValue={(o) => o}
          onValueChange={(v) => void guardar({ observacion: v })}
          className="rec-terr-opciones"
          aria-label="Rótulo de la observación"
          getOptionProps={() => ({ disabled: guardando })}
        >
          {(o) => <span>{o}</span>}
        </GlidingRadioGroup>
        </div>
        </div>
      </Panel>

      {config.estratos.length ? (
        <Panel className="rec-tel-tarjeta" data-entra="sube" data-qa-geometry-member title={<><ShieldAlert size={16} aria-hidden /> Columnas sensibles</>}>
          <p className="rec-terr-nota">
            Una columna sensible, como el estatus legal, el documento o el correo, va marcada en rojo y no va al Sheets de los
            operadores, donde de los datos personales sólo van nombre y teléfono; tampoco sale en ningún artefacto. Se guarda al elegir.
          </p>
          <div className="rec-tel-ajustes" data-qa-geometry-group="material-campo/telefonica/sensibles" data-qa-geometry-contract="intrinsic">
          {config.estratos.map((e) => (
            <PulsoSwitch
              key={e}
              size="sm"
              label={e}
              checked={config.sensibles.includes(e)}
              disabled={guardando}
              onCheckedChange={(v) => void guardar({ sensibles: v ? [...config.sensibles, e] : config.sensibles.filter((x) => x !== e) })}
            />
          ))}
          </div>
        </Panel>
      ) : null}
    </>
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
  return <OperadoresTelefonicos config={config} guardando={datos.guardando} guardar={datos.guardar} />;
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
  // Igual que la plantilla (collection_barrido_plantilla.R): «Cod pulso» primero; Origen y Tanda sólo con backup;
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
  const navigate = useNavigate();
  return (
    <>
      {/* ADR 0155 §3: el traspaso con la misma tabla que aulas y territorial. */}
      {config ? (
        <TraspasoAMonitoreo
          filas={filasDelTraspasoTelefonico(config)}
          propio={PROPIO_TELEFONICO}
          accion={<PulsoButton variant="primary" size="sm" onClick={() => navigate(A_MONITOREO_FUENTES_TELEFONICO)}><Activity size={15} aria-hidden />Abrir Monitoreo</PulsoButton>}
        />
      ) : null}
      <Panel data-qa-geometry-member title={<><CheckCircle2 size={16} aria-hidden /> Lo que lee Monitoreo</>}>
        {/* R14 del mapa de responsabilidades (2 nov 2026): de dónde sale el Sheets y a dónde va. */}
        <p className="rec-terr-nota">
          La base sale del libro de barrido: Material la construye en el Sheets del estudio, o la entrega en Excel para copiarla ahí, y el
          equipo la llena. Monitoreo conecta ese Sheets en{" "}
          <Link to={A_MONITOREO_FUENTES_TELEFONICO}>Insumos › Fuentes</Link> y desde ahí sigue el avance. Estas columnas son la llave
          de esa lectura: no cambian de nombre.
        </p>
        {lee.length ? (
          <div className="rec-tel-columnas" data-qa-geometry-group="material-campo/telefonica/columnas-que-lee" data-qa-geometry-contract="intrinsic">{lee.map((c) => <span key={c} className="rec-tel-col">{c}</span>)}</div>
        ) : config ? (
          <p className="rec-terr-nota">Esta campaña no declara columnas de lectura para Monitoreo.</p>
        ) : <CargaDeBloque label="Leyendo la campaña…" />}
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
