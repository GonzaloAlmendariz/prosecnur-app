/**
 * Texto: un párrafo o varios que escribe el analista (`aspecto.texto`), sin
 * cifras (prototipo aprobado, `bloques.js`, `texto`). Los párrafos se separan
 * con una línea en blanco. Un bloque sin texto lo dice en su propio marco.
 */

import type { BloqueProps } from "../modelo/contratoVista";
import { BloqueMarco, textoDelAspecto } from "./BloqueMarco";
import { EstadoPorCompletar } from "./estados";

export function parrafos(texto: string | null): string[] {
  return (texto ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function Texto({ bloque, contexto }: BloqueProps) {
  const ps = parrafos(textoDelAspecto(bloque.aspecto, "texto"));
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} tituloOpcional>
      {ps.length ? (
        <div className="tb-texto">
          {ps.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      ) : (
        <EstadoPorCompletar titulo="Sin texto" instruccion="Escribe el texto en el panel." modo={contexto.modo} />
      )}
    </BloqueMarco>
  );
}
