// Territorial › Origen: la muestra rural por centros poblados que se seleccionó en Hojas de ruta (ADR 0158 §8). Un
// bloque por distrito con cada centro elegido, sus encuestas, su reemplazo y dónde queda según el Censo 2017.
//
// Contrato de Superficie:
// - C1: `material-campo/territorial/muestra-rural`, la tabla del kit con los centros elegidos del distrito.
// - C2: columnas de ancho declarado; un grupo de centros con nombre largo pasa de línea dentro de su celda.
// - C3: sin muestra rural no se dibuja; un centro sin ubicación lo dice en su celda.
// - C4: el scroll es del panel de la sección; la tabla no fija alto propio.

import type { CentroRuralDeCampana, DistritoRuralDeCampana } from "../../../api/materialTerritorial";
import { AbrirEnModulo } from "../../../components/AbrirEnModulo";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo, SIN_CIFRA } from "../../../lib/formatoNumero";
import { listaDeNombres, rutaDistritoEnHojas } from "./modeloCentrosPoblados";
import "./cuotaPorUnidad.css";

const coordenadas = (c: CentroRuralDeCampana) => (c.lat != null && c.lon != null ? `${c.lat.toFixed(6)}, ${c.lon.toFixed(6)}` : "");

const columnas: PulsoTableColumna<CentroRuralDeCampana>[] = [
  { id: "codigo", encabezado: "Código", ancho: 104, celda: (c) => <span className="rec-cpu-centro-codigo">{c.upm}</span>, valor: (c) => c.upm },
  {
    id: "centro",
    encabezado: "Centro poblado",
    ancho: 220,
    celda: (c) => (
      <span>
        <b className="rec-cpu-centro-nombre">{listaDeNombres(c.nombres)}</b>
        {c.cierto ? <span className="rec-rural-cierto">Con certeza</span> : null}
      </span>
    ),
    valor: (c) => c.nombres.join(", "),
  },
  { id: "encuestas", encabezado: "Encuestas", ancho: 88, tipo: "cifra", celda: (c) => formatoConteo(c.encuestas), valor: (c) => c.encuestas },
  {
    id: "reemplazo",
    encabezado: "Reemplazo",
    ancho: 200,
    celda: (c) => (c.reemplazoNombres.length ? listaDeNombres(c.reemplazoNombres) : c.cierto ? "No lleva" : <span className="rec-cpu-centro-falta">Sin reemplazo</span>),
  },
  { id: "coordenadas", encabezado: "Latitud, longitud", ancho: 160, celda: (c) => <span className="rec-cpu-centro-coord">{coordenadas(c) || SIN_CIFRA}</span> },
];

export function MuestraRuralDeCampana({ distritos }: { distritos: readonly DistritoRuralDeCampana[] }) {
  if (!distritos.length) return null;
  return (
    <>
      {distritos.map((d) => (
        <div key={d.ubigeo} className="rec-cpu-fichas rec-cpu-centros" data-qa-geometry-group="material-campo/territorial/muestra-rural" data-qa-geometry-contract="intrinsic" data-qa-geometry-capacity="owned">
          <h4>
            Muestra rural de {d.distrito || d.ubigeo}
            <span>
              {formatoConteo(d.centros.length)} {d.centros.length === 1 ? "centro poblado" : "centros poblados"}, {formatoConteo(d.encuestas)} encuestas
            </span>
          </h4>
          <PulsoTable columnas={columnas} filas={d.centros} idDeFila={(c) => c.upm} ariaLabel={`Centros poblados elegidos en ${d.distrito || d.ubigeo}`} densidad="compacta" altoMaximo={100000} />
          <div className="rec-cpu-centros-pie">
            <AbrirEnModulo modulo="hojas-ruta" ruta={rutaDistritoEnHojas(d.ubigeo)} vista="el mapa" />
          </div>
        </div>
      ))}
    </>
  );
}
