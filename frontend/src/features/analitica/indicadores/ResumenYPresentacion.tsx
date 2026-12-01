// "Resumen del grupo" y "Presentación y lectura", la segunda y la tercera parte
// del constructor (prototipo, `partes(x).resumen` y `presentacion`). La
// cobertura mínima va a la vista con su regla, como la aplica el motor
// (decisión 13): "Tiene valor quien respondió al menos 2 de 3 preguntas".

import type { DimensionDeIndicadores, SentidoLectura } from "../../../api/indicadores";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import {
  RESUMENES_DEL_TIPO,
  coberturaDeMinimo,
  conCobertura,
  minimoDeCobertura,
  partesDeCobertura,
  type Borrador,
  type ModoDeCondiciones,
  type ReferenciaDelBorrador,
} from "./borrador";
import { esPorcentajeDirecto, nombreDeDimension } from "./borradorAlDocumento";
import { formatoNumero } from "./modeloDeIndicadores";
import { Campo, EditorDeCondiciones } from "./piezasDelConstructor";
import type { FuenteNumerica, PreguntaDeLaBase } from "./preguntasDeLaBase";
import { SegmentadoDeIndicadores } from "./SegmentadoDeIndicadores";

const ROTULO_DE_RESUMEN: Readonly<Record<string, string>> = {
  promedio: "Promedio",
  mediana: "Mediana",
  total: "Total",
};

const SIN_DIMENSION = "__sin_dimension__";

type Editar = (cambio: (b: Borrador) => Borrador) => void;

function nombreDePartes(b: Borrador, n: number): string {
  if (b.tipo === "compuesto") return n === 1 ? "componente" : "componentes";
  if (b.tipo === "suma" && b.sumaModo === "conteo") return n === 1 ? "condición" : "condiciones";
  return n === 1 ? "pregunta" : "preguntas";
}

/** La regla de cobertura mínima, con el número de partes elegible en línea. */
function CoberturaMinima({ borrador, editar }: { borrador: Borrador; editar: Editar }) {
  const total = partesDeCobertura(borrador);
  if (!total) {
    return <p className="ind-regla">Tiene valor quien respondió al menos la mitad de las {nombreDePartes(borrador, 2)}.</p>;
  }
  const minimo = minimoDeCobertura(borrador.cobertura, total);
  const indice = borrador.tipo === "compuesto";
  const porcentaje = Math.round((minimo / total) * 100);
  return (
    <div className="ind-frase ind-cobertura">
      <span>{indice ? "Tiene valor el caso con al menos" : "Tiene valor quien respondió al menos"}</span>
      <PulsoSelect
        size="sm"
        className="ind-cobertura-selector"
        ariaLabel="Cobertura mínima por caso"
        value={String(minimo)}
        onValueChange={(v) => editar((b) => ({ ...b, cobertura: coberturaDeMinimo(Number(v), partesDeCobertura(b)) }))}
        options={Array.from({ length: total }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))}
      />
      <span>
        de {formatoNumero(total, 0)} {nombreDePartes(borrador, total)}{indice ? " con valor" : ""} ({borrador.cobertura === 0.5 ? "la mitad" : `${formatoNumero(porcentaje, 0)} %`})
      </span>
    </div>
  );
}

const MODOS_DE_BASE: readonly { valor: ModoDeCondiciones; rotulo: string }[] = [
  { valor: "todas", rotulo: "todas" },
  { valor: "alguna", rotulo: "alguna" },
  { valor: "ninguna", rotulo: "ninguna" },
];

function NoSabe({ borrador, editar }: { borrador: Borrador; editar: Editar }) {
  return (
    <Campo rotulo={'"No sabe"'}>
      <SegmentadoDeIndicadores
        etiqueta='"No sabe" en la base'
        valor={borrador.especiales}
        opciones={[{ valor: "fuera", rotulo: "Fuera de la base" }, { valor: "en_base", rotulo: "Dentro de la base" }]}
        onCambio={(especiales) => editar((b) => ({ ...b, especiales }))}
      />
    </Campo>
  );
}

/** "Entran al cálculo" de un porcentaje: todos los casos o solo quienes cumplen sus condiciones (captura 07). */
function EntranAlCalculo({ borrador, editar, preguntas, fuentes }: { borrador: Borrador; editar: Editar; preguntas: readonly PreguntaDeLaBase[]; fuentes: readonly FuenteNumerica[] }) {
  const bc = borrador.baseCondicion;
  return (
    <>
      <Campo rotulo="Entran al cálculo">
        <SegmentadoDeIndicadores
          etiqueta="Entran al cálculo"
          valor={bc.activa ? "condicion" : "todos"}
          opciones={[{ valor: "todos", rotulo: "Todos los casos" }, { valor: "condicion", rotulo: "Solo quienes cumplen una condición" }]}
          onCambio={(v) => editar((b) => ({
            ...b,
            baseCondicion: {
              ...b.baseCondicion,
              activa: v === "condicion",
              condiciones: v === "condicion" && !b.baseCondicion.condiciones.length
                ? [{ variable: "", codigos: [], min: "", max: "" }]
                : b.baseCondicion.condiciones,
            },
          }))}
        />
      </Campo>
      {bc.activa ? (
        <div className="ind-campo" role="group" aria-label="Condición de la base">
          <span className="ind-campo-rotulo" aria-hidden="true">Condición de la base</span>
          {bc.condiciones.length > 1 ? (
            <div className="ind-frase ind-frase--suave">
              <span>Entra quien cumple</span>
              <SegmentadoDeIndicadores
                etiqueta="Cuántas condiciones de la base deben cumplirse"
                valor={bc.modo}
                opciones={MODOS_DE_BASE}
                onCambio={(modo) => editar((b) => ({ ...b, baseCondicion: { ...b.baseCondicion, modo } }))}
              />
              <span>de estas condiciones</span>
            </div>
          ) : null}
          <EditorDeCondiciones
            condiciones={bc.condiciones}
            preguntas={preguntas}
            fuentes={fuentes}
            minimo={1}
            de=" de la base"
            alCambiar={(cambio) => editar((b) => ({ ...b, baseCondicion: { ...b.baseCondicion, condiciones: cambio(b.baseCondicion.condiciones) } }))}
          />
        </div>
      ) : null}
    </>
  );
}

export function ResumenDelGrupo({ borrador, editar, preguntas, fuentes }: {
  borrador: Borrador;
  editar: Editar;
  preguntas: readonly PreguntaDeLaBase[];
  fuentes: readonly FuenteNumerica[];
}) {
  const resumenes = RESUMENES_DEL_TIPO[borrador.tipo];
  return (
    <>
      {borrador.tipo === "porcentaje" ? (
        <>
          <p className="ind-fijo">Porcentaje de la base que cumple</p>
          {esPorcentajeDirecto(borrador, preguntas) ? (
            <NoSabe borrador={borrador} editar={editar} />
          ) : (
            <p className="ind-regla">Con varias condiciones, un caso con "No sabe" en la que decide queda sin dato.</p>
          )}
          {!borrador.fijo ? <EntranAlCalculo borrador={borrador} editar={editar} preguntas={preguntas} fuentes={fuentes} /> : null}
        </>
      ) : borrador.tipo === "neto" ? (
        <>
          <p className="ind-fijo">Porcentaje del grupo que suma menos porcentaje del grupo que resta, sobre los casos con respuesta.</p>
          {!borrador.fijo ? <NoSabe borrador={borrador} editar={editar} /> : null}
        </>
      ) : borrador.tipo === "clasificacion" ? (
        <p className="ind-fijo">Porcentaje de casos en cada nivel.</p>
      ) : borrador.tipo === "razon" ? (
        <Campo rotulo="Cifra">
          <SegmentadoDeIndicadores
            etiqueta="Cifra"
            valor={borrador.razon}
            opciones={[{ valor: "total", rotulo: "Total sobre total" }, { valor: "por_caso", rotulo: "Promedio de la razón por caso" }]}
            onCambio={(razon) => editar((b) => ({ ...b, razon }))}
          />
        </Campo>
      ) : (
        <Campo rotulo="Cifra">
          <SegmentadoDeIndicadores
            etiqueta="Cifra"
            valor={borrador.resumen}
            opciones={resumenes.map((r) => ({ valor: r, rotulo: ROTULO_DE_RESUMEN[r] ?? r }))}
            onCambio={(resumen) => editar((b) => ({ ...b, resumen }))}
          />
        </Campo>
      )}
      {conCobertura(borrador) && !borrador.fijo ? <CoberturaMinima borrador={borrador} editar={editar} /> : null}
    </>
  );
}

const SENTIDOS: readonly { value: SentidoLectura; label: string }[] = [
  { value: "mayor_mejor", label: "Más alto es mejor" },
  { value: "menor_mejor", label: "Más bajo es mejor" },
  { value: "neutro", label: "Sin sentido" },
];

type TipoDeReferencia = ReferenciaDelBorrador["tipo"];

function cambiarReferencia(r: ReferenciaDelBorrador, tipo: TipoDeReferencia): ReferenciaDelBorrador {
  if (tipo === r.tipo) return r;
  if (tipo === "semaforo") return { tipo: "semaforo", modo: "bandas", bajo: "", alto: "" };
  if (tipo === "meta") return { tipo: "meta", meta: "", lineaBase: "" };
  return { tipo: "ninguna" };
}

export function PresentacionYLectura({ borrador, editar, dims }: {
  borrador: Borrador;
  editar: Editar;
  dims: readonly DimensionDeIndicadores[];
}) {
  const r = borrador.referencia;
  const conReferencia = borrador.tipo !== "clasificacion";
  return (
    <>
      <PulsoFieldRow className="ind-campos" geometryGroup="analitica/indicadores-presentacion">
        <PulsoField label="Nombre corto para gráficos">
          <PulsoInput size="sm" value={borrador.nombreCorto} placeholder="Sin nombre corto" onChange={(e) => {
            const nombreCorto = e.target.value;
            editar((b) => ({ ...b, nombreCorto }));
          }} />
        </PulsoField>
        <PulsoField label="Unidad">
          <PulsoInput size="sm" value={borrador.unidad} maxLength={20} placeholder="Sin unidad" onChange={(e) => {
            const unidad = e.target.value;
            editar((b) => ({ ...b, unidad }));
          }} />
        </PulsoField>
        <PulsoField label="Decimales">
          <PulsoSelect
            size="sm"
            value={String(borrador.decimales ?? 1)}
            onValueChange={(v) => editar((b) => ({ ...b, decimales: Number(v) }))}
            options={["0", "1", "2", "3"].map((d) => ({ value: d, label: d }))}
          />
        </PulsoField>
        <PulsoField label="Dimensión">
          <PulsoSelect
            size="sm"
            value={borrador.dimension ?? SIN_DIMENSION}
            onValueChange={(v) => editar((b) => ({ ...b, dimension: v === SIN_DIMENSION ? null : v }))}
            options={[
              ...dims.map((d) => ({ value: d.id, label: nombreDeDimension(d) })),
              { value: SIN_DIMENSION, label: "Sin dimensión" },
            ]}
          />
        </PulsoField>
        {conReferencia ? (
          <Campo rotulo="Referencia">
            <SegmentadoDeIndicadores
              etiqueta="Referencia"
              valor={r.tipo}
              opciones={[{ valor: "ninguna", rotulo: "Ninguna" }, { valor: "semaforo", rotulo: "Semáforo" }, { valor: "meta", rotulo: "Meta" }]}
              onCambio={(tipo) => editar((b) => ({ ...b, referencia: cambiarReferencia(b.referencia, tipo) }))}
            />
          </Campo>
        ) : null}
        {conReferencia && r.tipo !== "ninguna" ? (
          <PulsoField label="Sentido">
            <PulsoSelect
              size="sm"
              value={borrador.sentido}
              onValueChange={(v) => {
                const sentido = SENTIDOS.find((s) => s.value === v)?.value ?? "mayor_mejor";
                editar((b) => ({ ...b, sentido }));
              }}
              options={SENTIDOS.map((s) => ({ ...s }))}
            />
          </PulsoField>
        ) : null}
      </PulsoFieldRow>
      {conReferencia && r.tipo === "semaforo" ? (
        <PulsoFieldRow className="ind-campos" geometryGroup="analitica/indicadores-semaforo">
          <Campo rotulo="Color">
            <SegmentadoDeIndicadores
              etiqueta="Color del semáforo"
              valor={r.modo}
              opciones={[{ valor: "bandas", rotulo: "Tres bandas" }, { valor: "degradado", rotulo: "Degradado" }]}
              onCambio={(modo) => editar((b) => (b.referencia.tipo === "semaforo" ? { ...b, referencia: { ...b.referencia, modo } } : b))}
            />
          </Campo>
          <PulsoField label={r.modo === "bandas" ? "Bajo hasta antes de" : "Desde"}>
            <PulsoInput size="sm" inputMode="decimal" value={r.bajo} onChange={(e) => {
              const bajo = e.target.value;
              editar((b) => (b.referencia.tipo === "semaforo" ? { ...b, referencia: { ...b.referencia, bajo } } : b));
            }} />
          </PulsoField>
          <PulsoField label={r.modo === "bandas" ? "Alto desde" : "Hasta"}>
            <PulsoInput size="sm" inputMode="decimal" value={r.alto} onChange={(e) => {
              const alto = e.target.value;
              editar((b) => (b.referencia.tipo === "semaforo" ? { ...b, referencia: { ...b.referencia, alto } } : b));
            }} />
          </PulsoField>
        </PulsoFieldRow>
      ) : null}
      {conReferencia && r.tipo === "meta" ? (
        <PulsoFieldRow className="ind-campos" geometryGroup="analitica/indicadores-meta">
          <PulsoField label="Meta">
            <PulsoInput size="sm" inputMode="decimal" value={r.meta} onChange={(e) => {
              const meta = e.target.value;
              editar((b) => (b.referencia.tipo === "meta" ? { ...b, referencia: { ...b.referencia, meta } } : b));
            }} />
          </PulsoField>
          <PulsoField label="Línea de base">
            <PulsoInput size="sm" inputMode="decimal" value={r.lineaBase} onChange={(e) => {
              const lineaBase = e.target.value;
              editar((b) => (b.referencia.tipo === "meta" ? { ...b, referencia: { ...b.referencia, lineaBase } } : b));
            }} />
          </PulsoField>
        </PulsoFieldRow>
      ) : null}
    </>
  );
}
