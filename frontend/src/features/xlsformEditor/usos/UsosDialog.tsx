import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import type { UsoEnModulo } from "../../../api/xlsformUsos";
import { useUsos } from "./UsosEnModulos";
import "./usos.css";

/** "Filtro, mapa, 1 gráfico": solo la primera con mayúscula. */
const enumerar = (partes: readonly string[]) => partes.map((t, i) => (i ? t.charAt(0).toLowerCase() + t.slice(1) : t)).join(", ");

function Filas({ filas }: { filas: readonly (readonly [string, string])[] }) {
  return <dl className="xf-usos">{filas.map(([k, v]) => <div key={k}><dt title={k}>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

/** De una pregunta, un renglón por módulo. De varias, uno por pregunta con los módulos que la usan. */
function ListaDeUsos({ usos }: { usos: readonly UsoEnModulo[] }) {
  const codigos = [...new Set(usos.map((u) => u.variable))];
  return codigos.length === 1
    ? <Filas filas={usos.map((u) => [u.modulo, enumerar(u.detalle)])} />
    : <Filas filas={codigos.map((c) => [c, usos.filter((u) => u.variable === c).map((u) => u.modulo).join(", ")])} />;
}

const SIN_CODIGO_NUEVO = "La base cargada conserva el código anterior. Con el código nuevo, esos módulos no encontrarían los datos.";

export function CambioDeCodigoDialog({ de, a, usos, onConservar, onCambiar }: {
  de: string;
  a: string;
  usos: readonly UsoEnModulo[];
  onConservar: () => void;
  onCambiar: (enModulos: boolean) => void;
}) {
  const { compartida, conRespuestas } = useUsos();
  const ajena = compartida(de);
  return (
    <Dialog
      open
      onOpenChange={(abierto) => { if (!abierto) onConservar(); }}
      title="Cambio de código"
      subtitle={`De ${de} a ${a}`}
      size="md"
      footer={(
        <>
          <PulsoButton variant={conRespuestas ? "primary" : "secondary"} onClick={onConservar}>Conservar el código anterior</PulsoButton>
          <PulsoButton variant={conRespuestas ? "secondary" : "primary"} onClick={() => onCambiar(!ajena)}>
            {ajena ? "Cambiar solo en el formulario" : "Cambiar en todos los módulos"}
          </PulsoButton>
        </>
      )}
    >
      <ListaDeUsos usos={usos} />
      {ajena ? <p className="xf-usos__nota">Otro formulario del estudio tiene el mismo código. En los módulos se cambia a mano.</p>
        : conRespuestas ? <p className="xf-usos__nota">{SIN_CODIGO_NUEVO}</p> : null}
    </Dialog>
  );
}

export function EliminarConUsosDialog({ usos, referencias, onCancelar, onEliminar }: {
  usos: readonly UsoEnModulo[];
  referencias: number;
  onCancelar: () => void;
  onEliminar: () => void;
}) {
  const codigos = new Set(usos.map((u) => u.variable));
  return (
    <Dialog
      open
      onOpenChange={(abierto) => { if (!abierto) onCancelar(); }}
      title={codigos.size === 1 ? "Eliminar una pregunta en uso" : `Eliminar ${codigos.size} preguntas en uso`}
      subtitle={codigos.size === 1 ? [...codigos][0] : undefined}
      size="md"
      footer={(
        <>
          <PulsoButton variant="secondary" onClick={onCancelar}>Cancelar</PulsoButton>
          <PulsoButton variant="danger" onClick={onEliminar}>Eliminar</PulsoButton>
        </>
      )}
    >
      <ListaDeUsos usos={usos} />
      {referencias > 0 ? <p className="xf-usos__nota">En el cuestionario rompe {referencias} {referencias === 1 ? "referencia" : "referencias"}.</p> : null}
    </Dialog>
  );
}
