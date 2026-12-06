// Cuántas veces se repite una repetición, desde su ficha: lo decide el encuestador, un número fijo o lo que responde
// una pregunta anterior. Escribe `repeat_count`; antes solo se podía teclear en el Editor XLSForm (2026-12-03).

import { PulsoField } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { Segmented, type SegmentedOption } from "../../kit";
import { SelectorPregunta, type OpcionPregunta } from "../../kit/SelectorPregunta";
import { stripMarkdown } from "../../helpers/markdown";
import type { BuilderStructure, CatalogSummary } from "../../types";
import { ListadoRepeticion } from "./ListadoRepeticion";
import { leerListado, listadosPosibles, type FiltroListado } from "./modeloListado";
import { numeroDePregunta } from "./modeloFicha";
import {
  calculosDeVuelta,
  calculosPendientes,
  cuentaPorConteo,
  escribirCuenta,
  leerCuenta,
  preguntasParaCuenta,
  type CuentaRepeticion as Cuenta,
} from "./modeloRepeticion";
import { CodigoXlsform } from "./piezasFicha";
import { VueltaPorLista } from "./VueltaPorLista";
import { leerVueltaPorLista, PREFIJO_OPCIONES } from "./modeloVueltaPorLista";

type Modo = "encuestador" | "fijo" | "pregunta" | "lista" | "listado";
const MODOS: readonly SegmentedOption<Modo>[] = [
  { value: "encuestador", label: "Lo decide el encuestador" },
  { value: "fijo", label: "Número fijo" },
  { value: "pregunta", label: "Según una respuesta" },
  { value: "lista", label: "Por cada opción de una lista" },
  { value: "listado", label: "Por cada fila de un listado" },
];

export function CuentaRepeticion({ raw, structure, filaRepeticion, onCambio, onCalculosDeVuelta, catalogs = [], onListado, onDatoDeVuelta, onVueltaPorLista }: {
  raw: string;
  structure: BuilderStructure | null;
  filaRepeticion: number;
  onCambio: (repeatCount: string) => void;
  /** Crea o pone al día el código y el texto de la opción de cada vuelta, para la pregunta dada. */
  onCalculosDeVuelta?: (pregunta: string) => void;
  catalogs?: readonly CatalogSummary[];
  /** Escribe que la repetición recorre un listado anterior, todas sus filas o las que cumplen el filtro. */
  onListado?: (listado: string, filtro: FiltroListado | null) => void;
  /** Trae a cada vuelta un dato de la fila del listado (su nombre). */
  onDatoDeVuelta?: (listado: string, pregunta: string) => void;
  /** Da una vuelta por cada opción de la lista: copia sus códigos antes de la repetición y escribe `repeat_count`. */
  onVueltaPorLista?: (lista: string) => void;
}) {
  const listado = leerListado(raw, structure);
  const listados = listadosPosibles(structure, filaRepeticion);
  const conListado = !!onListado && (!!listado || listados.length > 0);
  const cuenta = leerCuenta(raw);
  const porLista = onVueltaPorLista ? leerVueltaPorLista(raw, structure, filaRepeticion, catalogs) : null;
  const listasConOpciones = catalogs.filter((c) => c.items.length > 0);
  const conLista = !!onVueltaPorLista && (!!porLista || listasConOpciones.length > 0);
  const modo: Modo | "mano" = listado && onListado ? "listado" : porLista ? "lista" : cuenta.modo;
  // Los códigos copiados de una lista se eligen en su propio modo, no como "pregunta que da el número".
  const candidatas = preguntasParaCuenta(structure, filaRepeticion).filter((n) => !(onVueltaPorLista && n.name.startsWith(PREFIJO_OPCIONES)));
  const opciones: OpcionPregunta[] = candidatas.map((n) => ({
    valor: n.name,
    numero: String(numeroDePregunta(structure, n.rowIndex) ?? ""),
    texto: stripMarkdown(n.label || n.name),
    baseType: n.typeInfo.base,
  }));
  const escribir = (c: Cuenta) => onCambio(escribirCuenta(c));
  const cambiarModo = (m: Modo) => {
    if (m === "listado") { if (listados.length && onListado) onListado(listados[listados.length - 1]!.name, null); return; }
    if (m === "lista") { if (listasConOpciones.length && onVueltaPorLista) onVueltaPorLista(listasConOpciones[0]!.listName); return; }
    if (m === "encuestador") escribir({ modo: "encuestador" });
    else if (m === "fijo") escribir({ modo: "fijo", n: cuenta.modo === "fijo" ? cuenta.n : 3 });
    else {
      const primera = candidatas[candidatas.length - 1];
      escribir({ modo: "pregunta", pregunta: primera?.name ?? "", conteo: cuentaPorConteo(primera) });
    }
  };

  return (
    <div className="xfh-cuenta">
      {modo === "mano" && cuenta.modo === "mano" ? (
        <>
          <span className="xfh-det__sub">Cuántas veces sale de una expresión escrita a mano; se cambia en el Editor XLSForm.</span>
          <CodigoXlsform lineas={[{ columna: "repeat_count", raw: cuenta.raw }]} />
        </>
      ) : (
        <>
          <Segmented<Modo> value={modo === "mano" ? "encuestador" : modo} options={MODOS.filter((m) => (m.value !== "listado" || conListado) && (m.value !== "lista" || conLista))}
            onChange={cambiarModo} size="sm" aria-label="Cuántas veces se repite" />
          {modo === "listado" && listado && onListado && onDatoDeVuelta ? (
            <ListadoRepeticion lectura={listado} structure={structure} filaRepeticion={filaRepeticion} catalogs={catalogs} onListado={onListado} onDato={onDatoDeVuelta} />
          ) : null}
          {modo === "lista" && porLista && onVueltaPorLista ? (
            <VueltaPorLista lectura={porLista} structure={structure} filaRepeticion={filaRepeticion} catalogs={catalogs} onLista={onVueltaPorLista} />
          ) : null}
          {modo !== "listado" && cuenta.modo === "encuestador" && <span className="xfh-det__sub">El encuestador agrega una vuelta por cada caso al llenar.</span>}
          {modo !== "listado" && modo !== "lista" && cuenta.modo === "fijo" && (
            <PulsoField label="Vueltas">
              <PulsoInput numeric type="number" min={1} max={200} value={cuenta.n} onChange={(e) => escribir({ modo: "fijo", n: Number(e.target.value) || 1 })} />
            </PulsoField>
          )}
          {modo !== "listado" && modo !== "lista" && cuenta.modo === "pregunta" && (
            opciones.length ? (
              <PulsoField label="Pregunta que da el número">
                <SelectorPregunta
                  opciones={opciones}
                  valor={cuenta.pregunta}
                  etiqueta="Pregunta que da el número de vueltas"
                  placeholder="Sin elegir"
                  onCambio={(name) => escribir({ modo: "pregunta", pregunta: name, conteo: cuentaPorConteo(candidatas.find((n) => n.name === name)) })}
                />
              </PulsoField>
            ) : (
              <span className="xfh-det__sub">Antes de esta sección no hay una pregunta de número entero, cálculo o selección múltiple que dé el número.</span>
            )
          )}
          {modo !== "listado" && modo !== "lista" && cuenta.modo === "pregunta" && cuenta.conteo && <span className="xfh-det__sub">Una vuelta por cada opción marcada.</span>}
          {modo !== "listado" && modo !== "lista" && cuenta.modo === "pregunta" && cuenta.conteo && cuenta.pregunta && onCalculosDeVuelta ? (
            <OpcionDeCadaVuelta structure={structure} filaRepeticion={filaRepeticion} pregunta={cuenta.pregunta} onCrear={onCalculosDeVuelta} />
          ) : null}
          {cuenta.modo !== "encuestador" && modo !== "lista" && raw.trim() && <CodigoXlsform lineas={[{ columna: "repeat_count", raw: raw.trim() }]} />}
        </>
      )}
    </div>
  );
}

/** El código y el texto de la opción que toca en cada vuelta: dos cálculos que se citan en las preguntas de adentro. */
function OpcionDeCadaVuelta({ structure, filaRepeticion, pregunta, onCrear }: {
  structure: BuilderStructure | null;
  filaRepeticion: number;
  pregunta: string;
  onCrear: (pregunta: string) => void;
}) {
  const calculos = calculosDeVuelta(structure, filaRepeticion);
  const pendientes = calculosPendientes(calculos, pregunta);
  const hay = calculos.codigo || calculos.texto;
  return (
    <div className="xfh-vuelta" data-testid="opcion-de-cada-vuelta">
      <strong className="xfh-vuelta__titulo">Opción de cada vuelta</strong>
      {calculos.codigo && calculos.texto && !pendientes ? (
        <dl className="xfh-vuelta__lista">
          <dt>Texto de la opción</dt>
          <dd><code className="xfh-vuelta__ref">{`\${${calculos.texto.name}}`}</code></dd>
          <dt>Código de la opción</dt>
          <dd><code className="xfh-vuelta__ref">{`\${${calculos.codigo.name}}`}</code></dd>
        </dl>
      ) : (
        <span className="xfh-det__sub">
          {hay
            ? "Los cálculos de la opción citan otra pregunta que la que da las vueltas."
            : "Para preguntar por la opción de cada vuelta, la repetición necesita dos cálculos: su código y su texto."}
        </span>
      )}
      {pendientes ? (
        <div className="xfh-det__pie">
          <button type="button" className="xfh-boton" onClick={() => onCrear(pregunta)}>
            {hay ? "Actualizar código y texto de la opción" : "Crear código y texto de la opción"}
          </button>
        </div>
      ) : (
        <span className="xfh-det__sub">Se citan así en el texto de las preguntas de la repetición.</span>
      )}
    </div>
  );
}
