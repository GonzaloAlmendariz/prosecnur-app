// La hoja de conteo de una zona o sede en maqueta (etapa 10, prototipo v42 `territorialc.material.conteo`): la
// cabecera con la unidad, el encuestador y la fecha, y la tabla con una dimensión de la cuota en columnas, cada una
// partida en Cuota, Marcas y Logradas, y las demás en filas. Es la estructura del PDF
// (`collection_territorial_papel_conteo.R`); la hoja real es el PDF. Modelo puro en `modeloMatrizDeCuota.ts`.

import type { ZonaDeCuotas } from "../../../api/materialTerritorial";
import { SIN_CIFRA, formatoConteo } from "../../../lib/formatoNumero";
import { nombreDeUnidad } from "./modeloCuotas";
import { dimensionesDeConteo, hojaDeConteo } from "./modeloMatrizDeCuota";
import "./maquetaFicha.css";
import "./revisionTerritorial.css";

type Props = {
  unidad: ZonaDeCuotas;
  /** Clave de la dimensión que va en columnas; sin ella, la primera declarada. */
  dimColumnas?: string | null;
  /** Quién lleva la zona según la asignación; `null` sin encuestador, `undefined` si no se leyó. */
  encuestador?: string | null;
};

export function MaquetaDeConteo({ unidad, dimColumnas = null, encuestador }: Props) {
  const hoja = hojaDeConteo(unidad, dimColumnas);
  const nombre = nombreDeUnidad(unidad);
  // La cabecera de las filas nombra las dimensiones que van en ellas, como el PDF ("Edad", "Sexo y Edad").
  const cabezaFilas = dimensionesDeConteo(unidad).filter((d) => d.clave !== hoja.enColumnas?.clave).map((d) => d.etiqueta).join(" y ") || "Perfil";
  return (
    <div className="rec-maqueta rec-maqueta--una-cara rec-terr-conteo" aria-label={`Estructura de la hoja de conteo de ${nombre}`}>
      <div className="rec-maqueta-cara" data-qa-geometry-group="material-campo/territorial/maqueta-conteo" data-qa-geometry-contract="intrinsic">
        <span className="rec-maqueta-cara-rotulo">Hoja de conteo</span>
        <header className="rec-maqueta-cab">
          <span>
            <strong>{nombre}</strong>
            <small>Total de la {unidad.tipo_unidad === "sede" ? "sede" : "zona"}: {formatoConteo(hoja.total)}</small>
          </span>
          <span className="rec-maqueta-codigo"><b>{unidad.id_zona}</b></span>
        </header>
        <dl className="rec-terr-conteo-campos">
          <div>
            <dt>Encuestador</dt>
            {encuestador ? <dd>{encuestador}</dd> : <dd className="rec-maqueta-en-blanco"><span className="pulso-sr-only">en blanco</span></dd>}
          </div>
          <div><dt>Fecha</dt><dd className="rec-maqueta-en-blanco"><span className="pulso-sr-only">en blanco</span></dd></div>
        </dl>
        {/* La rejilla del papel, como la cuota de la ficha (MaquetaFicha): una maqueta, no una tabla de datos. La primera
            columna lleva las filas; cada columna de la dimensión elegida se parte en Cuota, Marcas y Logradas.
            Exenta del barrido geométrico: las casillas vacías de Marcas y Logradas son el papel donde campo anota, no
            capacidad sin dueño, y medirlas como miembros da un capacity-drift que no es rotura. */}
        <div className="rec-terr-conteo-marco">
          <div className="rec-terr-conteo-rejilla" data-qa-geometry-exento style={{ gridTemplateColumns: `minmax(96px, auto) repeat(${hoja.columnas.length * 3}, minmax(0, 1fr))` }}>
            <span className="rec-terr-conteo-cab es-filas">{cabezaFilas}</span>
            {hoja.columnas.map((c) => <span key={c.clave} className="rec-terr-conteo-cab es-grupo">{c.rotulo}</span>)}
            {hoja.columnas.map((c) => [
              <span key={`${c.clave}-cuota`} className="rec-terr-conteo-cab es-parte">Cuota</span>,
              <span key={`${c.clave}-marcas`} className="rec-terr-conteo-cab es-parte">Marcas</span>,
              <span key={`${c.clave}-logradas`} className="rec-terr-conteo-cab es-parte">Logradas</span>,
            ])}
            {hoja.filas.map((f) => [
              <span key={`${f.clave}-rotulo`} className="rec-terr-conteo-fila">{f.rotulo}</span>,
              ...f.cuotas.map((n, i) => [
                <span key={`${f.clave}-${hoja.columnas[i].clave}-cuota`} className="rec-terr-conteo-celda es-cuota">{n === null ? SIN_CIFRA : formatoConteo(n)}</span>,
                <span key={`${f.clave}-${hoja.columnas[i].clave}-marcas`} className="rec-terr-conteo-celda es-marcas" />,
                <span key={`${f.clave}-${hoja.columnas[i].clave}-logradas`} className="rec-terr-conteo-celda es-logradas" />,
              ]),
            ])}
          </div>
        </div>
      </div>
    </div>
  );
}
