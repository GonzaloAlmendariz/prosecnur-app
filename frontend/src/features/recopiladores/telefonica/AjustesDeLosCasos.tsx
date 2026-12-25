// Telefónica › Preparación › Casos: lo que no sale del Excel. Con una base leída quedan tres ajustes (reemplazo,
// rótulo de la observación y columnas sensibles): el código, los teléfonos, los estratos y las cantidades se corrigen
// en "Columnas del Excel". Sin base, además, la declaración a mano, para el estudio que trabaja con la selección de
// Cálculo de muestra o llena el libro por su cuenta.
//
// Contrato de Superficie: miembros del grupo de `BaseDelCliente` (intrinsic). La declaración a mano va contraída
// mientras la campaña no la use.

import { useEffect, useState } from "react";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { PulsoTextarea } from "../../../components/PulsoTextarea";
import { ClipboardList, Settings2 } from "../../../vendor/lucide-react";
import { partirLista } from "./modeloTelefonico";
import type { useConfigTelefonica } from "./useConfigTelefonica";

type Datos = ReturnType<typeof useConfigTelefonica>;

const TELEFONOS = [[1, "Uno"], [2, "Dos"], [3, "Tres"], [4, "Cuatro"]] as const;
// T13: RMS dice "Observaciones"; PDM, MDV y CBI, "Observación". Monitoreo no lee esa columna.
const OBSERVACIONES = ["Observación", "Observaciones"] as const;

type Props = { datos: Datos; config: ConfigTelefonica; conBase: boolean };

export function AjustesDeLosCasos({ datos, config, conBase }: Props) {
  const declarada = config.muestra + config.backup > 0 || config.estratos.length > 0;
  const [abierta, setAbierta] = useState(declarada);
  return (
    <>
      {conBase ? null : (
        <Panel
          className="rec-tel-tarjeta"
          data-entra="sube"
          data-qa-geometry-member
          title={<><ClipboardList size={16} aria-hidden /> Declaración sin Excel</>}
          actions={abierta ? null : <PulsoButton variant="secondary" size="sm" onClick={() => setAbierta(true)}>Declarar los casos</PulsoButton>}
        >
          <p className="rec-terr-nota">Para una campaña que sale de Cálculo de muestra o cuyo libro llena el equipo.</p>
          {abierta ? <Declaracion datos={datos} config={config} /> : null}
        </Panel>
      )}
      {conBase || declarada ? <Ajustes datos={datos} config={config} conBase={conBase} /> : null}
    </>
  );
}

function Declaracion({ datos, config }: { datos: Datos; config: ConfigTelefonica }) {
  const { guardando, guardar, error } = datos;
  const [llave, setLlave] = useState(config.llave);
  const [estratos, setEstratos] = useState(config.estratos.join(", "));
  const [muestra, setMuestra] = useState(String(config.muestra));
  const [backup, setBackup] = useState(String(config.backup));
  useEffect(() => {
    setLlave(config.llave);
    setEstratos(config.estratos.join(", "));
    setMuestra(String(config.muestra));
    setBackup(String(config.backup));
  }, [config]);

  const nMuestra = Number(muestra); const nBackup = Number(backup);
  const casosValidos = Number.isInteger(nMuestra) && nMuestra >= 0 && Number.isInteger(nBackup) && nBackup >= 0;
  const cambio = { llave: llave.trim() || "Código", estratos: partirLista(estratos), muestra: nMuestra, backup: nBackup };
  const sucio = cambio.llave !== config.llave || cambio.muestra !== config.muestra || cambio.backup !== config.backup
    || cambio.estratos.join("|") !== config.estratos.join("|");

  return (
    <>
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
          <span aria-hidden>Columna del código del caso</span>
          <PulsoInput size="sm" aria-label="Columna del código del caso" maxLength={40} placeholder="Código" value={llave} disabled={guardando} onChange={(e) => setLlave(e.target.value)} />
        </div>
      </div>
      <div className="rec-terr-campo">
        <span aria-hidden>Estratos (separados por coma)</span>
        <PulsoTextarea size="sm" lineas={1} lineasMaximas={4} aria-label="Estratos" placeholder="Por ejemplo: Sede, Grupo de edad" value={estratos} disabled={guardando} onChange={(e) => setEstratos(e.target.value)} />
      </div>
      <div className="rec-tel-pie">
        {error ? <span className="rec-terr-error" role="alert">{error}</span>
          : !casosValidos ? <span className="rec-terr-nota">Los casos son enteros desde cero.</span>
          : <span className="rec-terr-nota">{sucio ? "Hay cambios sin guardar." : "Sin cambios."}</span>}
        <PulsoButton variant="primary" size="sm" disabled={!sucio || !casosValidos || guardando} onClick={() => void guardar(cambio)}>
          {guardando ? "Guardando" : "Guardar casos"}
        </PulsoButton>
      </div>
    </>
  );
}

function Ajustes({ datos, config, conBase }: Props) {
  const { guardando, guardar } = datos;
  return (
    <Panel className="rec-tel-tarjeta" data-entra="sube" data-qa-geometry-member title={<><Settings2 size={16} aria-hidden /> Ajustes de los casos</>}>
      <div className="rec-tel-ajustes" data-qa-geometry-group="material-campo/telefonica/contacto" data-qa-geometry-contract="intrinsic">
        {conBase ? null : (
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
        )}
        <div className="rec-tel-ajuste">
          <span>Reemplazo de quien no contesta</span>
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
        {config.estratos.length ? (
          <div className="rec-tel-ajuste">
            <span>
              Estratos sensibles
              <small>No van al libro de los operadores ni a los archivos que se entregan.</small>
            </span>
            <span className="rec-tel-sensibles">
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
            </span>
          </div>
        ) : null}
      </div>
      {conBase && datos.error ? <p className="rec-terr-error" role="alert">{datos.error}</p> : null}
    </Panel>
  );
}
