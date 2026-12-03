// Frase del armador para un dato de una repetición (2026-12-03): se elige qué se lee (suma, promedio, máximo, mínimo,
// cuántas vueltas, el valor de una vuelta o el número de la vuelta en curso) y de qué pregunta. Escribe sum, max, min,
// count, indexed-repeat y position(..) sin teclearlos.

import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { SelectorPregunta, type OpcionPregunta } from "../../kit/SelectorPregunta";
import type { LogicScope } from "../../logic/builderTypes";
import { MEDIDAS, medidaNumerica, type Intencion, type Medida } from "./modeloCalculo";

type IntencionRepeticion = Extract<Intencion, { tipo: "repeticion" }>;

const NUMERICOS = new Set(["integer", "decimal", "calculate"]);

export function FraseRepeticion({ i, preguntas, scope, vueltaPropia, onCambio }: {
  i: IntencionRepeticion;
  preguntas: OpcionPregunta[];
  scope: LogicScope;
  /** Repetición en la que vive el cálculo, si está directamente en ella: habilita "Número de vuelta". */
  vueltaPropia: string | null;
  onCambio: (i: Intencion) => void;
}) {
  const repeticionDe = (n: string) => scope.variables.find((v) => v.name === n)?.repeticion ?? "";
  const repeticiones = (scope.grupos ?? []).filter((g) => g.kind === "repeat");
  const etiquetaDe = (rep: string) => repeticiones.find((g) => g.name === rep)?.label ?? rep;
  const medidas = MEDIDAS.filter((m) => m.value !== "posicion" || vueltaPropia);
  // Suma, promedio, máximo y mínimo: preguntas numéricas de otra repetición (dentro de la propia leerían solo la
  // vuelta en curso). El valor de una vuelta: cualquier pregunta de una repetición.
  const deRepeticion = preguntas.filter((p) => repeticionDe(p.valor));
  const candidatasDe = (medida: Medida) =>
    medidaNumerica(medida) ? deRepeticion.filter((p) => NUMERICOS.has(p.baseType ?? "") && repeticionDe(p.valor) !== vueltaPropia) : deRepeticion;
  const candidatas = candidatasDe(i.medida);

  const elegirMedida = (medida: Medida) => {
    // La pregunta elegida se conserva al cambiar de medida (aunque "Cuántas vueltas" no la use) mientras siga sirviendo.
    const sirve = !medidaNumerica(medida) || candidatasDe(medida).some((p) => p.valor === i.pregunta);
    const pregunta = sirve ? i.pregunta : "";
    const repeticion = medida === "vueltas" ? i.repeticion || repeticiones[0]?.name || "" : pregunta ? repeticionDe(pregunta) : "";
    onCambio({ ...i, medida, pregunta, repeticion });
  };
  const elegirPregunta = (pregunta: string) => onCambio({ ...i, pregunta, repeticion: repeticionDe(pregunta) });
  const nombreMedida = MEDIDAS.find((m) => m.value === i.medida)?.label ?? "";

  return (
    <>
      <div className="xfa-cuantas__modos" role="radiogroup" aria-label="Dato de la repetición">
        {medidas.map((m) => (
          <button key={m.value} type="button" role="radio" aria-checked={i.medida === m.value} className={`xfa-cuantas__modo${i.medida === m.value ? " is-on" : ""}`} onClick={() => elegirMedida(m.value)}>
            {m.label}
          </button>
        ))}
      </div>

      {medidaNumerica(i.medida) || i.medida === "vuelta" ? (
        candidatas.length ? (
          <div className="xfc-linea">
            <span>{i.medida === "vuelta" ? "Respuesta a" : `${nombreMedida} de`}</span>
            <SelectorPregunta
              opciones={candidatas}
              valor={i.pregunta}
              onCambio={elegirPregunta}
              placeholder={medidaNumerica(i.medida) ? "Elige una pregunta numérica" : "Elige una pregunta"}
              etiqueta="Pregunta de la repetición"
            />
            {i.medida === "vuelta" ? (
              <>
                <span>en la vuelta</span>
                <PulsoInput size="sm" numeric className="xfa-cuantas__numero" aria-label="Número de vuelta" value={i.vuelta} onChange={(e) => onCambio({ ...i, vuelta: e.target.value })} />
              </>
            ) : null}
          </div>
        ) : (
          <p className="xfa-bloque__sub">
            {medidaNumerica(i.medida)
              ? "El formulario no tiene preguntas numéricas dentro de otra repetición."
              : "El formulario no tiene preguntas dentro de una repetición."}
          </p>
        )
      ) : null}
      {medidaNumerica(i.medida) && i.repeticion ? <p className="xfa-bloque__sub">{`En todas las vueltas de "${etiquetaDe(i.repeticion)}".`}</p> : null}

      {i.medida === "vueltas" ? (
        repeticiones.length ? (
          <div className="xfc-linea">
            <span>Vueltas de</span>
            <PulsoSelect
              size="sm"
              ariaLabel="Repetición"
              value={i.repeticion || undefined}
              onValueChange={(v) => onCambio({ ...i, repeticion: v })}
              placeholder="Elige una repetición"
              options={repeticiones.map((g) => ({ value: g.name, label: g.label, textValue: g.label }))}
            />
          </div>
        ) : (
          <p className="xfa-bloque__sub">El formulario no tiene repeticiones.</p>
        )
      ) : null}
    </>
  );
}
