// Cabecera del filtro elegido (rediseño 2026-11-19): de qué preguntas depende y qué pregunta filtra sus opciones,
// en dos tarjetas unidas por una flecha. Reemplaza el título suelto y la frase larga del motor. Cada tarjeta tiene el
// alto de su contenido y las dos columnas se centran en la flecha; cada pregunta de la que depende va en su tarjeta.

import { ArrowRight } from "../../../vendor/lucide-react";
import type { BuilderNode } from "../types";
import { tipoPregunta } from "../kit/tiposPregunta";
import type { AnalisisFiltro } from "./modeloFiltros";

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function RelacionFiltro({ a, porNombre }: { a: AnalisisFiltro; porNombre: ReadonlyMap<string, BuilderNode> }) {
  const tipo = (nombre: string) => tipoPregunta(porNombre.get(nombre)?.typeInfo.base ?? "").nombre;
  return (
    <div className="xfz-rel" data-qa-geometry-group="xlsform/filtros-relacion" data-qa-geometry-contract="intrinsic">
      <div className="xfz-rel__madres" data-qa-geometry-member="" data-qa-geometry-group="xlsform/filtros-dependencias" data-qa-geometry-contract="intrinsic">
        {a.entradas.length ? a.entradas.map((e) => (
          <div key={e.nombre} className="xfz-rel__tarjeta" data-qa-geometry-member="">
            <span className="xfz-rel__rot">Depende de</span>
            <b className="xfz-rel__tit">{e.etiqueta}</b>
            <span className="xfz-rel__sub">
              {tipo(e.nombre)}{e.respuestas ? `, ${plural(e.respuestas.length, "respuesta", "respuestas")}` : ""} <code>{e.nombre}</code>
            </span>
          </div>
        )) : (
          <div className="xfz-rel__tarjeta is-sin" data-qa-geometry-member="">
            <span className="xfz-rel__rot">Depende de</span>
            <b className="xfz-rel__tit">Ninguna respuesta</b>
            <span className="xfz-rel__sub">Muestra lo mismo en toda entrevista</span>
          </div>
        )}
      </div>
      <span className="xfz-rel__flecha" aria-hidden="true"><ArrowRight size={18} /></span>
      <div className="xfz-rel__tarjeta is-destino" data-qa-geometry-member="">
        <span className="xfz-rel__rot">Filtra sus opciones</span>
        <b className="xfz-rel__tit">{a.etiqueta}</b>
        <span className="xfz-rel__sub">
          {tipoPregunta(a.baseType).nombre}, lista <code>{a.lista || "sin lista"}</code> con {plural(a.opciones.length, "opción", "opciones")}
        </span>
      </div>
    </div>
  );
}
