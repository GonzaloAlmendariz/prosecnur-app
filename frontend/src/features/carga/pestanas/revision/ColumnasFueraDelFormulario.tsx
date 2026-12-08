import type { CargaReviewPropia } from "../../../../api/client";
import { ChipSeleccion } from "../../../../components/ChipSeleccion";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { formatoConteo } from "../../../../lib/formatoNumero";
import {
  ROTULO_DE_ESTADO,
  columnasDelFiltro,
  conteoPorEstado,
  estadoDeColumna,
  rotuloConDato,
  type FiltroDeColumnas,
} from "./comprobacionesModel";
import { avisoDatoPersonal } from "../../reconciliacionModel";
import "../../reconciliacionDatoPersonal.css";

const FILTROS: readonly { clave: FiltroDeColumnas; rotulo: string }[] = [
  { clave: "por-incorporar", rotulo: "Por incorporar" },
  { clave: "incorporadas", rotulo: "Incorporadas" },
  { clave: "todas", rotulo: "Todas" },
];

/**
 * Columnas que traen las respuestas y el formulario no declara (prototipo
 * "carga-revision", columna central): filtros por su estado y una tabla con la
 * columna, el dato que trae y si está incorporada. El estado es la declaración
 * de la base (ADR 0106), el mismo que muestra Carga › Variables: encendida, una
 * columna por incorporar se incorpora con "Incorporar"; una incorporada se
 * quita en Variables.
 *
 * El prototipo dibuja además "Ejemplos" y "Se leería como" (tipo y valores):
 * el motor no los publica en la revisión (`reconciliation.extra` trae nombre,
 * relleno y clase), así que quedan como hueco declarado.
 */
export function ColumnasFueraDelFormulario({
  extras,
  filtro,
  onFiltro,
  marcadas,
  onMarcar,
  ocupado,
}: {
  extras: readonly CargaReviewPropia[];
  filtro: FiltroDeColumnas;
  onFiltro: (filtro: FiltroDeColumnas) => void;
  marcadas: readonly string[];
  onMarcar: (nombre: string, entra: boolean) => void;
  ocupado: boolean;
}) {
  const conteo = conteoPorEstado(extras);
  const filas = columnasDelFiltro(extras, filtro);
  const marcadasSet = new Set(marcadas);
  const maximo = Math.max(1, ...extras.map((e) => e.n_fill));
  const columnas: PulsoTableColumna<CargaReviewPropia>[] = [
    {
      id: "entra",
      encabezado: "Incorporar",
      ancho: 96,
      celda: (e) => (
        <PulsoSwitch
          size="sm"
          checked={e.declarada || marcadasSet.has(e.name)}
          onCheckedChange={(siguiente) => onMarcar(e.name, siguiente)}
          disabled={ocupado || e.declarada}
          ariaLabel={`Incorporar ${e.name}`}
        />
      ),
    },
    {
      id: "columna",
      encabezado: "Columna",
      // Las cuatro suman 606 px: caben en el centro de la mesa a 1440 sin barra horizontal (P33).
      ancho: 180,
      valor: (e) => e.name,
      celda: (e) => {
        const personal = avisoDatoPersonal(e);
        return (
          <>
            <code className="pulso-revision-codigo">{e.name}</code>
            {personal ? (
              <p className="pulso-recon-personal">
                <strong>{personal.rotulo}</strong>
                {personal.causa ? `. ${personal.causa}.` : "."}
              </p>
            ) : null}
          </>
        );
      },
    },
    {
      id: "dato",
      encabezado: "Con dato",
      ancho: 190,
      valor: (e) => e.n_fill,
      celda: (e) => (
        <span className="pulso-revision-dato">
          <span className="pulso-revision-dato-barra" aria-hidden="true">
            <i style={{ inlineSize: `${Math.round((Math.max(0, e.n_fill) / maximo) * 100)}%` }} />
          </span>
          <span>{rotuloConDato(e)}</span>
        </span>
      ),
    },
    {
      id: "estado",
      encabezado: "Estado",
      ancho: 140,
      valor: (e) => ROTULO_DE_ESTADO[estadoDeColumna(e)],
      celda: (e) => {
        const estado = estadoDeColumna(e);
        // `data-decision` conserva los valores que pinta revision.css.
        return <span className="pulso-revision-decision" data-decision={estado === "incorporadas" ? "include" : "pendiente"}>{ROTULO_DE_ESTADO[estado]}</span>;
      },
    },
  ];
  return (
    <div
      className="pulso-revision-columnas pulso-carga-tabla-llena"
      data-huecos-del-motor='"Ejemplos" y "Se leería como": la revisión no publica tipo ni valores de una columna extra'
    >
      <div className="pulso-revision-filtros" role="group" aria-label="Filtrar columnas por estado" data-qa-geometry-group="carga/revision-filtros" data-qa-geometry-contract="intrinsic">
        {FILTROS.map((f) => (
          <ChipSeleccion
            key={f.clave}
            etiqueta={f.rotulo}
            activo={filtro === f.clave}
            onAlternar={() => onFiltro(f.clave)}
            cifra={formatoConteo(conteo[f.clave])}
          />
        ))}
      </div>
      <PulsoTable
        columnas={columnas}
        filas={filas}
        idDeFila={(e) => e.name}
        ariaLabel="Columnas fuera del formulario"
        densidad="comoda"
        altoMaximo={100000}
        vacio={filtro === "por-incorporar" ? "Ninguna columna por incorporar." : "Ninguna columna con este estado."}
      />
    </div>
  );
}
