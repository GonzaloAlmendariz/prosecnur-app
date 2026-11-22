/**
 * Comparación: el mismo bloque con dos filtros, o dos bloques, lado a lado (prototipo
 * aprobado, `MAQ.comparacion`; `22-v14-rec2-editorial-comparacion`). Cada lado dice
 * qué muestra en su ficha: el filtro de su lado ("Sexo: Mujer") o "Total del estudio".
 */

import { tituloDelBloque } from "../../bloques/BloqueMarco";
import type { PiezaDeLamina } from "../../modelo/maquetas";
import { Apoyo, Cabecera, Pie, Ranura, type MaquetaProps } from "./comun";
import { division } from "./Grafico";
import { rotulosDelBloque } from "../../modelo/bases";

function rotuloDelLado(p: MaquetaProps, pieza: PiezaDeLamina | null): string {
  if (!pieza) return "";
  if (p.paso.comparar === "graficos") return tituloDelBloque(pieza.original, rotulosDelBloque(p.tablero, pieza.pagina, pieza.original));
  return pieza.filtro.length ? pieza.filtro.map(p.rotuloDeFiltro).join(" y ") : "Total del estudio";
}

export function Comparacion(p: MaquetaProps) {
  // Con dos filtros, cada lado declara el suyo: la cabecera no repite el del paso.
  const filtroDeCabecera = p.paso.comparar === "graficos" ? p.paso.filtro : [];
  return (
    <>
      <Cabecera p={p} filtro={filtroDeCabecera} />
      {/* Los dos lados son un par: mismo alto siempre y, con la división de partida, mismo ancho (C2). */}
      <div
        className="tb-lam-cuerpo is-par"
        style={division(p.paso.division, 0.5)}
        data-qa-geometry-group="lamina-par"
        data-qa-geometry-contract={p.paso.division === null || p.paso.division === undefined || p.paso.division === 0.5 ? "equal" : "intrinsic"}
      >
        {(["a", "b"] as const).map((lado) => {
          const pieza = p.piezas[lado];
          return (
            <div key={lado} className="tb-lam-par-lado" data-parte="2" data-qa-geometry-capacity="owned">
              <span className="tb-lam-par-rot">{rotuloDelLado(p, pieza) || "Sin bloque"}</span>
              <Ranura p={p} pieza={pieza} clase="is-grafico" zoom={1.05} lado={lado} />
            </div>
          );
        })}
      </div>
      <Apoyo texto={p.paso.apoyo} clase="is-lectura" />
      <Pie p={p} />
    </>
  );
}
