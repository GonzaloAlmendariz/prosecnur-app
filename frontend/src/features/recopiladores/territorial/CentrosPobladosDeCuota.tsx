// Territorial › Zonas y cuotas: los centros poblados del área de una sede (ADR 0147 §5;
// checklist-distritos-rurales-fase1-2026-12-03, ítem 7). Un centro por fila con lo que campo necesita para llegar y
// no pasarse del tope: dónde queda según el Censo 2017 (distrito, urbano o rural, coordenadas), qué fichas lo llevan
// y quién las lleva. El tope es por centro y suma todas sus fichas.
//
// Contrato de Superficie:
// - C1: `material-campo/territorial/centros-poblados`, la tabla del kit con los centros del área.
// - C2: columnas de ancho declarado; un nombre largo pasa de línea dentro de su celda.
// - C3: sin centros no se dibuja (la sede no tiene área); un centro sin ubicación dice por qué.
// - C4: el scroll es del panel de la sección; la tabla no fija alto propio.

import type { CentroPobladoDeCampana } from "../../../api/materialTerritorial";
import { AbrirEnModulo } from "../../../components/AbrirEnModulo";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo, SIN_CIFRA } from "../../../lib/formatoNumero";
import {
  areaCensalDelCentro,
  coordenadasDelCentro,
  distritoDelCentro,
  distritosDeCentros,
  encuestadoresDelCentro,
  fichasComunes,
  listaDeNombres,
  numerosDeFichas,
  resumenDeCentros,
  rutaDistritoEnHojas,
} from "./modeloCentrosPoblados";

type Props = {
  centros: readonly CentroPobladoDeCampana[];
  /** Quién lleva cada ficha; `null` si la asignación aún no se leyó (la columna no se dibuja). */
  quienDe: ((ficha: string) => readonly string[]) | null;
};

export function CentrosPobladosDeCuota({ centros, quienDe }: Props) {
  if (!centros.length) return null;
  const distritos = distritosDeCentros(centros).slice(0, 3);
  const comunes = fichasComunes(centros);
  const quienComun = comunes && quienDe ? [...new Set(comunes.flatMap((f) => quienDe(f)))] : null;
  const columnas: PulsoTableColumna<CentroPobladoDeCampana>[] = [
    { id: "codigo", encabezado: "Código", ancho: 104, celda: (c) => <span className="rec-cpu-centro-codigo">{c.codigo}</span>, valor: (c) => c.codigo },
    { id: "centro", encabezado: "Centro poblado", ancho: 190, celda: (c) => <b className="rec-cpu-centro-nombre">{c.nombre}</b>, valor: (c) => c.nombre },
    {
      id: "distrito",
      encabezado: "Distrito",
      ancho: 170,
      celda: (c) => <span className="rec-cpu-centro-distrito" data-sin-censo={c.censo ? undefined : ""}>{distritoDelCentro(c)}</span>,
      valor: (c) => distritoDelCentro(c),
    },
    { id: "area", encabezado: "Área", ancho: 72, celda: (c) => areaCensalDelCentro(c) || SIN_CIFRA, valor: (c) => areaCensalDelCentro(c) },
    { id: "coordenadas", encabezado: "Latitud, longitud", ancho: 160, celda: (c) => <span className="rec-cpu-centro-coord">{coordenadasDelCentro(c) || SIN_CIFRA}</span> },
    ...(comunes ? [] : [{
      id: "fichas",
      encabezado: "Fichas",
      ancho: 110,
      celda: (c: CentroPobladoDeCampana) => (c.fichas.length ? numerosDeFichas(c.fichas) : <span className="rec-cpu-centro-falta">Ninguna</span>),
      valor: (c: CentroPobladoDeCampana) => c.fichas.length,
    }]),
    ...(!comunes && quienDe ? [{
      id: "quien",
      encabezado: "Encuestador",
      ancho: 220,
      celda: (c: CentroPobladoDeCampana) => {
        const quien = encuestadoresDelCentro(c, quienDe);
        return quien.length ? listaDeNombres(quien) : <span className="rec-cpu-centro-falta">Sin encuestador</span>;
      },
    }] : []),
    { id: "tope", encabezado: "Tope", ancho: 64, tipo: "cifra", celda: (c) => (c.tope_por_punto != null ? formatoConteo(c.tope_por_punto) : SIN_CIFRA), valor: (c) => c.tope_por_punto },
  ];
  const areas = [...new Set(centros.map((c) => c.area_nombre))];
  return (
    <div className="rec-cpu-fichas rec-cpu-centros" data-qa-geometry-group="material-campo/territorial/centros-poblados" data-qa-geometry-contract="intrinsic" data-qa-geometry-capacity="owned">
      <h4>
        Centros poblados{areas.length === 1 && areas[0] !== "Centros poblados" ? ` de ${areas[0]}` : ""}
        <span>{resumenDeCentros(centros)}</span>
      </h4>
      {comunes ? (
        <p className="rec-cpu-centros-quien">
          {comunes.length
            ? <>Los llevan {comunes.length === 1 ? "la ficha" : "las fichas"} {numerosDeFichas(comunes)}{quienComun ? (quienComun.length ? <>, con {listaDeNombres(quienComun)}</> : <>, <span className="rec-cpu-centro-falta">sin encuestador</span></>) : null}.</>
            : <span className="rec-cpu-centro-falta">Ninguna ficha lleva estos centros poblados.</span>}
        </p>
      ) : null}
      <PulsoTable
        columnas={columnas}
        filas={centros}
        idDeFila={(c) => `${c.area_id}-${c.codigo}`}
        ariaLabel="Centros poblados del área"
        densidad="compacta"
        altoMaximo={100000}
      />
      {distritos.length ? (
        <div className="rec-cpu-centros-pie">
          {distritos.map((d) => (
            <AbrirEnModulo key={d.ubigeo} modulo="hojas-ruta" ruta={rutaDistritoEnHojas(d.ubigeo)} vista={distritos.length > 1 ? d.nombre : "el mapa"} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
