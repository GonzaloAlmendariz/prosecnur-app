import { Sello } from "../../../xlsformEditor/kit/Sello";
import { TIPO_ETIQUETA, TIPO_TONO, TIPO_XLSFORM, type TipoVariable } from "./tiposVariable";

/**
 * Tipo de la variable con el glifo del editor de formularios, teñido con el
 * color del tipo de pregunta (`--tipo-*`, el mismo mapa `TIPO_TONO` del punto
 * de la lista y de los chips): relleno suave, borde y glifo del tono. Corto,
 * sólo el sello (con su nombre accesible); largo, sello y nombre.
 */
export default function InsigniaTipo({ tipo, larga = false }: { tipo: TipoVariable; larga?: boolean }) {
  const etiqueta = TIPO_ETIQUETA[tipo] ?? TIPO_ETIQUETA.mixto;
  const base = TIPO_XLSFORM[tipo] ?? TIPO_XLSFORM.mixto;
  const tono = TIPO_TONO[tipo] ?? "neutro";
  if (!larga) {
    return (
      <span className="vx-insignia" data-tono={tono} title={etiqueta.larga}>
        <Sello baseType={base} size={20} title={etiqueta.larga} className="vx-sello-tipo" />
      </span>
    );
  }
  return (
    <span className="vx-insignia is-larga" data-tono={tono} title={etiqueta.larga}>
      <Sello baseType={base} size={18} className="vx-sello-tipo" />
      {etiqueta.larga}
    </span>
  );
}
