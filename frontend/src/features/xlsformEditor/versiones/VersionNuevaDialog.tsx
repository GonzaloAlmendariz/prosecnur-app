import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import type { UsoEnModulo } from "../../../api/xlsformUsos";
import type { CambioDeVersion } from "./compararVersiones";
import type { VersionEncontrada } from "./useVersionNueva";
import "./versiones.css";

const TONO: Partial<Record<CambioDeVersion["clase"], string>> = { Agregada: "is-mas", Eliminada: "is-menos" };

const deUso = (usos: readonly UsoEnModulo[], codigo: string) => {
  const m = usos.filter((u) => u.variable === codigo).map((u) => u.modulo);
  return m.length ? `En uso en ${m.length > 1 ? `${m.slice(0, -1).join(", ")} y ${m[m.length - 1]}` : m[0]}` : "";
};

export function VersionNuevaDialog({ version, ocupado, puedeAparte, onAparte, onActualizar, onCerrar }: {
  version: VersionEncontrada;
  ocupado: boolean;
  /** Hay lugar para otro cuestionario en el estudio. */
  puedeAparte: boolean;
  onAparte: () => void;
  onActualizar: () => void;
  onCerrar: () => void;
}) {
  const { comparacion: { cambios, preguntas, total }, usos } = version;
  return (
    <Dialog
      open
      onOpenChange={(abierto) => { if (!abierto && !ocupado) onCerrar(); }}
      title={`Versión nueva de "${version.nombre}"`}
      subtitle={cambios.length
        ? `${version.mismoId ? "Mismo identificador" : "La mayoría de los códigos coincide"}. ${preguntas === 1 ? "Cambia 1" : `Cambian ${preguntas}`} de ${total} preguntas`
        : "El archivo es igual al cuestionario del estudio"}
      size="lg"
      footerStatus={puedeAparte ? undefined : "El estudio ya tiene 6 cuestionarios"}
      footer={(
        <>
          <PulsoButton variant="secondary" disabled={ocupado || !puedeAparte} onClick={onAparte}>Importar como cuestionario aparte</PulsoButton>
          <PulsoButton variant="primary" disabled={ocupado || !cambios.length} onClick={onActualizar}>{ocupado ? "Actualizando" : "Actualizar el cuestionario"}</PulsoButton>
        </>
      )}
    >
      {cambios.length ? (
        <ul className="xf-version" aria-label="Cambios del cuestionario">
          {cambios.map((c) => (
            <li key={`${c.clase}-${c.codigo}-${c.pregunta}`}>
              <span className={`xf-version__clase ${TONO[c.clase] ?? ""}`}>{c.clase}</span>
              <span>{c.pregunta}</span>
              <span>{c.detalle || deUso(usos, c.codigo)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </Dialog>
  );
}
