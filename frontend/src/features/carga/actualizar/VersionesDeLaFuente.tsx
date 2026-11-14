// C-10: bajo la zona de "Actualizar", la versión actual de la base y la copia
// anterior con "Volver a esta". Ver `versionesDeLaFuenteModel.ts`.

import type { ReactNode } from "react";
import { Panel } from "../../../components/Panel";
import { ArchivoEnUnaLinea } from "../pestanas/bases/ArchivoEnUnaLinea";
import type { DatoDeVersion } from "./versionesDeLaFuenteModel";

function Datos({ datos }: { datos: readonly DatoDeVersion[] }) {
  return (
    <dl className="pulso-actualizar-version-datos">
      {datos.map((d) => (
        <div key={d.rotulo}>
          <dt>{d.rotulo}</dt>
          <dd>{d.esArchivo ? <ArchivoEnUnaLinea nombre={d.valor} /> : d.valor}</dd>
        </div>
      ))}
    </dl>
  );
}

export function VersionesDeLaFuente({ actual, anterior, volver }: {
  actual: readonly DatoDeVersion[];
  /** `null`: el motor no tiene una copia legible a la que volver. */
  anterior: readonly DatoDeVersion[] | null;
  /** El botón "Volver a esta", con su estado. */
  volver: ReactNode;
}) {
  if (actual.length === 0 && !anterior) return null;
  return (
    <div className="pulso-actualizar-versiones" data-qa-geometry-group="carga/actualizar-versiones" data-qa-geometry-contract="intrinsic">
      {actual.length ? (
        <Panel title="Versión actual" className="pulso-actualizar-version">
          <Datos datos={actual} />
        </Panel>
      ) : null}
      {anterior ? (
        <Panel title="Versión anterior" className="pulso-actualizar-version" actions={volver}>
          <Datos datos={anterior} />
        </Panel>
      ) : null}
    </div>
  );
}
