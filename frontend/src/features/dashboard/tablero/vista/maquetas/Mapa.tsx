/**
 * Mapa con hallazgo: el mapa a la izquierda y, a la derecha, el titular y la cifra del
 * propio mapa (prototipo aprobado, `MAQ.mapa`, `datoMapa`; `22-v14-rec2-*-mapa`). La
 * cifra es el área con la proporción más alta entre las que el motor publica (W3): se
 * elige, no se calcula. Un área de base pequeña no cuenta (R2: un área con 1 caso salía al 100 %); a igual cifra
 * decide el código del área, nunca su rótulo. Sin un área publicada no se dibuja.
 */

import { formatoPorcentaje } from "../../modelo/formato";
import type { Resultado } from "../../modelo/tipos";
import { Apoyo, Cabecera, Pie, Ranura, type MaquetaProps } from "./comun";

const NIVEL: Record<string, string> = { departamento: "departamento", provincia: "provincia", distrito: "distrito" };

/** El área con la cifra más alta y la frase que la acompaña, o `null`. */
export function datoDelMapa(r: Resultado | null, cobertura: boolean): { cifra: string; texto: string } | null {
  const t = r?.territorio;
  if (!t) return null;
  const publicadas = t.areas.filter((a) => a.estado === "publicable" && a.valor !== null && a.etiqueta && !a.base_pequena);
  if (!publicadas.length) return null;
  const top = [...publicadas].sort((a, b) => (b.valor ?? 0) - (a.valor ?? 0) || (a.ubigeo < b.ubigeo ? -1 : a.ubigeo > b.ubigeo ? 1 : 0))[0];
  const nivel = NIVEL[t.nivel] ?? "área";
  const cifra = formatoPorcentaje(top.valor);
  return cobertura
    ? { cifra, texto: `de los casos está en ${top.etiqueta}, el ${nivel} con más casos` }
    : { cifra, texto: `en ${top.etiqueta}, el ${nivel} con la cifra más alta` };
}

export function LaminaMapa(p: MaquetaProps) {
  const carga = p.cargas.a;
  const r = carga?.estado === "listo" ? carga.resultado : null;
  const dato = datoDelMapa(r, p.piezas.a?.original.tipo === "mapa_cobertura" || (p.piezas.a?.original.tipo === "areas" && r?.territorio?.cifra?.tipo === "cobertura"));
  return (
    <>
      <div className="tb-lam-cuerpo is-mapa">
        <Ranura p={p} pieza={p.piezas.a} clase="is-mapa" zoom={1.15} />
        <div className="tb-lam-lado is-mapa">
          <Cabecera p={p} />
          {dato ? (
            <div className="tb-lam-mapa-dato" data-parte="3">
              <b>{dato.cifra}</b>
              <span>{dato.texto}</span>
            </div>
          ) : null}
          <Apoyo texto={p.paso.apoyo} />
        </div>
      </div>
      <Pie p={p} />
    </>
  );
}
