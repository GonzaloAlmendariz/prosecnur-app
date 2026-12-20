/**
 * Texto: un párrafo o varios que escribe el analista (`aspecto.texto`), sin
 * cifras (prototipo aprobado, `bloques.js`, `texto`). Los párrafos se separan
 * con una línea en blanco. Un bloque sin texto lo dice en su propio marco.
 */

import type { BloqueProps } from "../modelo/contratoVista";
import { esTituloDeSeccion } from "../modelo/estiloDeBloque";
import { BloqueMarco, textoDelAspecto } from "./BloqueMarco";
import { TituloDeSeccion } from "./TituloDeSeccion";
import { EstadoPorCompletar } from "./estados";

export function parrafos(texto: string | null): string[] {
  return (texto ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Hasta este largo un texto es corto: crece con su caja y va centrado en ella. */
export const TEXTO_CORTO = 240;

export function Texto({ bloque, contexto }: BloqueProps) {
  const ps = parrafos(textoDelAspecto(bloque.aspecto, "texto"));
  if (esTituloDeSeccion(bloque)) return <TituloDeSeccion bloque={bloque} contexto={contexto} />;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} tituloOpcional>
      {ps.length ? (
        // Un texto corto (una o dos frases) no deja media caja vacía: la hoja lo centra y le da letra de lectura más grande.
        <div className="tb-texto" data-corto={ps.join(" ").length <= TEXTO_CORTO ? "si" : undefined}>
          {ps.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      ) : (
        <EstadoPorCompletar titulo="Sin texto" instruccion="El texto se escribe en el panel." modo={contexto.modo} />
      )}
    </BloqueMarco>
  );
}
