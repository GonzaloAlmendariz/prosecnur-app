// Cuántas veces se repite una repetición, desde su ficha: lo decide el encuestador, un número fijo o lo que responde
// una pregunta anterior. Escribe `repeat_count`; antes solo se podía teclear en el Editor XLSForm (2026-12-03).

import { PulsoField } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { Segmented, type SegmentedOption } from "../../kit";
import { SelectorPregunta, type OpcionPregunta } from "../../kit/SelectorPregunta";
import { stripMarkdown } from "../../helpers/markdown";
import type { BuilderStructure } from "../../types";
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

type Modo = "encuestador" | "fijo" | "pregunta";
const MODOS: readonly SegmentedOption<Modo>[] = [
  { value: "encuestador", label: "Lo decide el encuestador" },
  { value: "fijo", label: "Número fijo" },
  { value: "pregunta", label: "Según una respuesta" },
];

export function CuentaRepeticion({ raw, structure, filaRepeticion, onCambio, onCalculosDeVuelta }: {
  raw: string;
  structure: BuilderStructure | null;
  filaRepeticion: number;
  onCambio: (repeatCount: string) => void;
  /** Crea o pone al día el código y el texto de la opción de cada vuelta, para la pregunta dada. */
  onCalculosDeVuelta?: (pregunta: string) => void;
}) {
  const cuenta = leerCuenta(raw);
  const candidatas = preguntasParaCuenta(structure, filaRepeticion);
  const opciones: OpcionPregunta[] = candidatas.map((n) => ({
    valor: n.name,
    numero: String(numeroDePregunta(structure, n.rowIndex) ?? ""),
    texto: stripMarkdown(n.label || n.name),
    baseType: n.typeInfo.base,
  }));
  const escribir = (c: Cuenta) => onCambio(escribirCuenta(c));
  const cambiarModo = (m: Modo) => {
    if (m === "encuestador") escribir({ modo: "encuestador" });
    else if (m === "fijo") escribir({ modo: "fijo", n: cuenta.modo === "fijo" ? cuenta.n : 3 });
    else {
      const primera = candidatas[candidatas.length - 1];
      escribir({ modo: "pregunta", pregunta: primera?.name ?? "", conteo: cuentaPorConteo(primera) });
    }
  };

  return (
    <div className="xfh-cuenta">
      {cuenta.modo === "mano" ? (
        <>
          <span className="xfh-det__sub">Cuántas veces sale de una expresión escrita a mano; se cambia en el Editor XLSForm.</span>
          <CodigoXlsform lineas={[{ columna: "repeat_count", raw: cuenta.raw }]} />
        </>
      ) : (
        <>
          <Segmented<Modo> value={cuenta.modo} options={MODOS} onChange={cambiarModo} size="sm" aria-label="Cuántas veces se repite" />
          {cuenta.modo === "encuestador" && <span className="xfh-det__sub">El encuestador agrega una vuelta por cada caso al llenar.</span>}
          {cuenta.modo === "fijo" && (
            <PulsoField label="Vueltas">
              <PulsoInput numeric type="number" min={1} max={200} value={cuenta.n} onChange={(e) => escribir({ modo: "fijo", n: Number(e.target.value) || 1 })} />
            </PulsoField>
          )}
          {cuenta.modo === "pregunta" && (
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
          {cuenta.modo === "pregunta" && cuenta.conteo && <span className="xfh-det__sub">Una vuelta por cada opción marcada.</span>}
          {cuenta.modo === "pregunta" && cuenta.conteo && cuenta.pregunta && onCalculosDeVuelta ? (
            <OpcionDeCadaVuelta structure={structure} filaRepeticion={filaRepeticion} pregunta={cuenta.pregunta} onCrear={onCalculosDeVuelta} />
          ) : null}
          {cuenta.modo !== "encuestador" && raw.trim() && <CodigoXlsform lineas={[{ columna: "repeat_count", raw: raw.trim() }]} />}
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
