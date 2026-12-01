// El valor por caso de un puntaje de escala (prototipo, caso "puntaje"): la
// escala que filtra las preguntas, el rango, el valor que toma cada opción
// (la regla del motor, `valoresDeOpciones`) y las preguntas con su inversión.
// Cada pregunta puede traer su propia escala: así un puntaje mezcla preguntas
// de sí o no, de tres y de cinco opciones (ADR 0153 §2).

import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { escalaEfectiva } from "./borrador";
import { formatoNumero } from "./modeloDeIndicadores";
import { Campo, type PropsDeParte } from "./piezasDelConstructor";
import {
  escalasDeLaBase,
  firmaDeEscala,
  preguntasDeEscala,
  rangoDeCodigos,
  valoresDeOpciones,
  type OpcionDePregunta,
} from "./preguntasDeLaBase";
import { SegmentadoDeIndicadores } from "./SegmentadoDeIndicadores";

const CADA_PREGUNTA = "__cada_pregunta__";

type ClaveDeRango = "cien" | "diez" | "codigos";

function valorConDecimal(v: number): string {
  return formatoNumero(v, Number.isInteger(v) ? 0 : 1);
}

function ValoresDeLaEscala({ opciones, rango }: { opciones: readonly OpcionDePregunta[]; rango: readonly [number, number] }) {
  return (
    <div className="ind-valores-escala" role="list" data-qa-geometry-group="analitica/indicadores-valores-escala" data-qa-geometry-contract="intrinsic">
      {valoresDeOpciones(opciones, rango, false).map(({ opcion, valor }) => (
        <div key={opcion.codigo} className="ind-valor-opcion" role="listitem">
          <span>{opcion.etiqueta}</span>
          <b className={valor === null ? "ind-tenue-en-linea" : undefined}>{valor === null ? "Sin valor" : valorConDecimal(valor)}</b>
        </div>
      ))}
    </div>
  );
}

export function ValorPorCasoPuntaje({ borrador, editar, preguntas }: PropsDeParte) {
  const escalas = escalasDeLaBase(preguntas);
  const firma = escalaEfectiva(borrador, preguntas);
  const escala = escalas.find((e) => e.firma === firma) ?? null;
  const todas = preguntasDeEscala(preguntas);
  const ofrecidas = escala ? todas.filter((p) => firmaDeEscala(p) === escala.firma) : todas;
  // Las elegidas que la escala ya no ofrece siguen a la vista para poder quitarlas.
  const elegidasFuera = borrador.preguntas.filter((p) => !ofrecidas.some((o) => o.variable === p.variable));
  const deCodigos = escala ? rangoDeCodigos(escala.opciones) : null;
  const [lo, hi] = borrador.rango;
  const claveDeRango: ClaveDeRango = lo === 0 && hi === 10 ? "diez" : deCodigos && lo === deCodigos[0] && hi === deCodigos[1] ? "codigos" : "cien";
  const rangos: { valor: ClaveDeRango; rotulo: string }[] = [
    { valor: "cien", rotulo: "0 a 100" },
    { valor: "diez", rotulo: "0 a 10" },
    ...(deCodigos ? [{ valor: "codigos" as const, rotulo: "Los códigos de la escala" }] : []),
  ];
  const usadas = escala
    ? [escala]
    : escalas.filter((e) => borrador.preguntas.some((p) => {
        const q = preguntas.find((x) => x.variable === p.variable);
        return q && firmaDeEscala(q) === e.firma;
      }));

  const alternar = (variable: string, si: boolean) => editar((b) => ({
    ...b,
    preguntas: si
      ? [...b.preguntas, { variable, invertir: false, crudo: null }]
      : b.preguntas.filter((p) => p.variable !== variable),
  }));
  const invertir = (variable: string, si: boolean) => editar((b) => ({
    ...b,
    preguntas: b.preguntas.map((p) => (p.variable === variable ? { ...p, invertir: si } : p)),
  }));

  const fila = (variable: string, etiqueta: string, detalle: string | null) => {
    const elegida = borrador.preguntas.find((p) => p.variable === variable);
    return (
      <div key={variable} className="ind-elegible" data-qa-geometry-member data-qa-geometry-group={`analitica/indicadores-pregunta-${variable}`} data-qa-geometry-contract="intrinsic">
        <PulsoSwitch
          size="sm"
          checked={Boolean(elegida)}
          ariaLabel={etiqueta}
          label={<>{etiqueta}{detalle ? <small className="ind-tenue-en-linea"> {detalle}</small> : null}</>}
          onCheckedChange={(si) => alternar(variable, si)}
        />
        {elegida ? (
          <PulsoSwitch size="sm" checked={elegida.invertir} label="Invertir" ariaLabel={`Invertir ${etiqueta}`} onCheckedChange={(si) => invertir(variable, si)} />
        ) : null}
      </div>
    );
  };

  return (
    <div className="ind-dos" data-qa-geometry-group="analitica/indicadores-puntaje" data-qa-geometry-contract="intrinsic">
      <div className="ind-columna" data-qa-geometry-group="analitica/indicadores-escala" data-qa-geometry-contract="intrinsic">
        <Campo rotulo="Escala">
          <PulsoSelect
            size="sm"
            ariaLabel="Escala"
            value={firma || CADA_PREGUNTA}
            onValueChange={(v) => editar((b) => ({ ...b, escala: v === CADA_PREGUNTA ? "" : v }))}
            options={[
              { value: CADA_PREGUNTA, label: "Cada pregunta con su escala" },
              ...escalas.map((e) => ({ value: e.firma, label: e.rotulo, textValue: e.rotulo })),
            ]}
          />
        </Campo>
        <Campo rotulo="Rango del puntaje">
          <SegmentadoDeIndicadores
            etiqueta="Rango del puntaje"
            valor={claveDeRango}
            opciones={rangos}
            onCambio={(clave) => editar((b) => ({
              ...b,
              rango: clave === "diez" ? [0, 10] : clave === "codigos" && deCodigos ? deCodigos : [0, 100],
            }))}
          />
        </Campo>
        <Campo rotulo="Valor de cada opción">
          {usadas.length ? (
            usadas.map((e) => (
              <div key={e.firma} className="ind-escala-usada">
                {escala ? null : <span className="ind-escala-nombre">{e.rotulo}</span>}
                <ValoresDeLaEscala opciones={e.opciones} rango={borrador.rango} />
              </div>
            ))
          ) : (
            <p className="ind-tenue">Sin preguntas elegidas.</p>
          )}
          {!escala && usadas.length ? <p className="ind-regla">Cada pregunta se lleva al rango según el orden de sus opciones; invertida, de la última a la primera.</p> : null}
        </Campo>
      </div>
      <div className="ind-campo" role="group" aria-label="Preguntas">
        <span className="ind-campo-rotulo" aria-hidden="true">Preguntas</span>
        {ofrecidas.length || elegidasFuera.length ? (
          <div className="ind-lista-elegible" data-qa-geometry-group="analitica/indicadores-preguntas" data-qa-geometry-contract="intrinsic">
            {elegidasFuera.map((p) => fila(p.variable, preguntas.find((x) => x.variable === p.variable)?.etiqueta ?? p.variable, "otra escala"))}
            {ofrecidas.map((p) => fila(p.variable, p.etiqueta, null))}
          </div>
        ) : (
          <p className="ind-tenue">La base no tiene preguntas con escala.</p>
        )}
      </div>
    </div>
  );
}
