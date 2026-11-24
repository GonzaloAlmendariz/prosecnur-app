/**
 * Aviso antes de cambiar la base de una página que ya tiene gráficos: cuántos de ellos usan una pregunta que la
 * base nueva no tiene y quedarían sin pregunta, y cuáles son por su título. Los gráficos con base propia o que
 * comparan bases no cambian.
 *
 * Se abre desde el selector de base de la página y desde su menú. Mientras llegan las preguntas de la base nueva
 * el botón de confirmar espera: la cuenta se da con las preguntas leídas, no se supone.
 */

import { useId } from "react";
import { Dialog } from "../../../../../components/Dialog";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { tituloDelBloque } from "../../bloques/BloqueMarco";
import { useBasesDelEstudio, useFuenteDeBase } from "../../estado/useBases";
import { useTableroStore } from "../../estado/useTableroStore";
import { rotulosDelBloque } from "../../modelo/bases";
import type { Pagina } from "../../modelo/tipos";
import { graficosSinPreguntaAlCambiarDeBase } from "./modeloDeBases";

export type CambioDeBaseDePaginaProps = {
  pagina: Pagina;
  /** Base pedida; `null` cierra el aviso. */
  base: string | null;
  alConfirmar: (base: string) => void;
  alCerrar: () => void;
};

/** "2 de 5 gráficos quedarían sin pregunta", con la concordancia de número. */
export function textoDelCambioDeBase(sinPregunta: number, conPregunta: number, rotulo: string): string {
  if (sinPregunta === 0) {
    return conPregunta === 1 ? `El gráfico de la página tiene su pregunta en la base ${rotulo}.` : `Los ${conPregunta} gráficos de la página tienen su pregunta en la base ${rotulo}.`;
  }
  const cuantos = conPregunta === 1 ? "El gráfico de la página quedaría" : `${sinPregunta} de ${conPregunta} gráficos ${sinPregunta === 1 ? "quedaría" : "quedarían"}`;
  return `${cuantos} sin pregunta: la base ${rotulo} no tiene ${sinPregunta === 1 ? "su pregunta" : "sus preguntas"}.`;
}

export function CambioDeBaseDePagina({ pagina, base, alConfirmar, alCerrar }: CambioDeBaseDePaginaProps) {
  const bases = useBasesDelEstudio();
  const idEspera = useId();
  const fuente = useFuenteDeBase(base ?? "");
  const cuenta = base && fuente ? graficosSinPreguntaAlCambiarDeBase(pagina, fuente.variables.map((v) => v.variable)) : null;
  const rotulo = base ? bases.rotulo(base) : "";
  const documento = useTableroStore((s) => s.documento);
  // Los gráficos que perderían su pregunta, por el título que se ve en la página (con los rótulos de su base actual).
  const titulos = cuenta && documento
    ? cuenta.bloquesSinPregunta.flatMap((id) => {
        const b = pagina.bloques.find((x) => x.id === id);
        return b ? [{ id, titulo: tituloDelBloque(b, rotulosDelBloque(documento, pagina, b, bases.predeterminada)) }] : [];
      })
    : [];
  return (
    <Dialog
      open={base !== null}
      onOpenChange={(abierto) => { if (!abierto) alCerrar(); }}
      size="sm"
      title={`Cambio a la base ${rotulo}`}
      closeLabel="Cerrar el cambio de base"
      footer={(
        <>
          <PulsoButton variant="secondary" size="sm" onClick={alCerrar}>Cancelar</PulsoButton>
          <PulsoButton
            variant="primary"
            size="sm"
            aria-disabled={cuenta ? undefined : true}
            aria-describedby={cuenta ? undefined : idEspera}
            onClick={() => { if (base && cuenta) alConfirmar(base); }}
          >
            Cambiar la base
          </PulsoButton>
        </>
      )}
    >
      <div className="tablero-base-cambio" role="status" aria-busy={cuenta ? undefined : true}>
        <p id={idEspera}>{cuenta ? textoDelCambioDeBase(cuenta.sinPregunta, cuenta.conPregunta, rotulo) : `Leyendo las preguntas de la base ${rotulo}`}</p>
        {titulos.length ? (
          <ul className="tablero-base-cambio-lista" aria-label="Gráficos que quedarían sin pregunta">
            {titulos.map((t) => (
              <li key={t.id}>{t.titulo}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </Dialog>
  );
}
