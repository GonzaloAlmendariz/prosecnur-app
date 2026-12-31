import { useMemo, useState } from "react";
import { Check, GraduationCap, Wand2 } from "../../../../vendor/lucide-react";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { contar } from "../../fuentes/vocabulario";
import {
  codigosOrdenados, codigosSinMapear, esMismoNombre, etiquetasGuardables, propuestaPorNombre,
  veredictoDelCruce, type MapaFacultades,
} from "./facultadDeclarada";
import "./aulasFacultadDeclarada.css";

/**
 * Declarar QUÉ pregunta dice la facultad del alumno, y qué es cada código.
 *
 * Es el gemelo de la variable de sexo, y existe por lo mismo: la plataforma
 * manda «7», no «Ciencias y Artes de la Comunicación». Sin las dos cosas
 * declaradas no hay cruce entre la facultad de su curso-horario y la que el
 * alumno dice, y sin ese cruce no se puede saber si la cuota de una facultad
 * la está llenando gente de otra — que es de lo que avisa la hoja «Control de
 * facultad».
 *
 * **Propone, no supone.** Cuando el código es el propio nombre de la facultad,
 * el par se ofrece con un botón y dice "mismo nombre"; lo demás queda sin
 * declarar para que la persona elija. Al guardar, el motor devuelve cuánto
 * coincide: con el catálogo bien, 95 %; corrido una sola posición, 1 %.
 */

export type AulasFacultadDeclaradaProps = {
  /** Variables de la base, para elegir cuál es. */
  variables: ReadonlyArray<{ name: string; values?: ReadonlyArray<string> }>;
  /** Lo declarado hoy. */
  facultadVar?: string;
  etiquetas?: MapaFacultades;
  /** Las facultades que el plan conoce: son las que el desplegable ofrece. */
  facultadesDelPlan: ReadonlyArray<string>;
  /** El resumen del cruce que devuelve el motor, para decir si el mapeo sirve. */
  control?: { ok?: boolean; motivo?: string; comparables?: number; coinciden?: number } | null;
  onDeclarar: (variable: string, etiquetas: MapaFacultades) => void | Promise<void>;
  ocupado?: boolean;
};

export default function AulasFacultadDeclarada({
  variables, facultadVar = "", etiquetas = {}, facultadesDelPlan,
  control = null, onDeclarar, ocupado = false,
}: AulasFacultadDeclaradaProps) {
  // Mientras nadie toca nada, la pantalla ES lo declarado: sin estado que
  // sincronizar no pueden separarse, y se pinta sin ejecutar un efecto.
  const [editado, setEditado] = useState<{ variable: string; mapa: MapaFacultades } | null>(null);
  const variable = editado?.variable ?? facultadVar;
  const mapa = editado?.mapa ?? etiquetas;

  const valores = useMemo(
    () => variables.find((v) => v.name === variable)?.values ?? [],
    [variables, variable],
  );
  const codigos = useMemo(() => codigosOrdenados(valores.map(String)), [valores]);
  const faltan = useMemo(() => codigosSinMapear(codigos, mapa), [codigos, mapa]);
  const guardables = useMemo(() => etiquetasGuardables(mapa), [mapa]);
  const veredicto = useMemo(() => veredictoDelCruce(control), [control]);

  const propuesta = useMemo(
    () => propuestaPorNombre(codigos, facultadesDelPlan),
    [codigos, facultadesDelPlan],
  );
  const iguales = Object.keys(propuesta).length;
  // Lo que la persona ya eligió se respeta: solo se ofrece si queda algo por emparejar.
  const puedeProponer = Object.keys(propuesta).some((codigo) => !(codigo in guardables));

  const editar = (siguiente: Partial<{ variable: string; mapa: MapaFacultades }>) => {
    setEditado({ variable, mapa, ...siguiente });
  };

  return (
    <div className="aulas-facultad-declarada">
      <label className="aulas-facultad-selector">
        <span>Variable que dice la facultad del alumno</span>
        <select
          value={variable}
          onChange={(e) => editar({ variable: e.target.value, mapa: {} })}
        >
          <option value="">sin declarar</option>
          {variables.map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
        </select>
      </label>
      <em>
        {variable
          ? 'Con ella, el libro trae la hoja "Control de facultad": qué cuota está llenando gente de otra facultad.'
          : "Sin ella no hay cruce entre la facultad de su curso-horario y la que el alumno declara: no se adivina qué columna es."}
      </em>

      {variable && codigos.length ? (
        <>
          <div className="aulas-facultad-mandos">
            <button
              type="button"
              disabled={!puedeProponer}
              title={puedeProponer
                ? `${contar(iguales, "código se llama", "códigos se llaman")} igual que una facultad del plan. Los demás quedan sin declarar.`
                : iguales
                  ? "Los códigos que se llaman igual que una facultad ya están emparejados."
                  : "Ningún código se llama igual que una facultad del plan. Cada uno se elige en su lista."}
              onClick={() => editar({ mapa: { ...propuesta, ...guardables } })}
            >
              <Wand2 size={14} aria-hidden="true" /> Emparejar los nombres iguales
            </button>
            {faltan.length ? (
              <span className="aulas-facultad-faltan">
                {contar(faltan.length, "código sin facultad", "códigos sin facultad")}: {faltan.join(", ")}
              </span>
            ) : null}
          </div>

          <ul className="aulas-facultad-mapa">
            {codigos.map((codigo) => (
              <li key={codigo}>
                <span className="aulas-facultad-codigo">{codigo}</span>
                <select
                  aria-label={`Facultad del código ${codigo}`}
                  value={mapa[codigo] ?? ""}
                  onChange={(e) => editar({ mapa: { ...mapa, [codigo]: e.target.value } })}
                >
                  <option value="">sin declarar</option>
                  {facultadesDelPlan.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
                {esMismoNombre(codigo, mapa[codigo] ?? "") ? <small className="aulas-facultad-igual">mismo nombre</small> : null}
              </li>
            ))}
          </ul>

          <div className="aulas-facultad-acciones">
            <button
              type="button"
              className="aulas-facultad-guardar"
              disabled={ocupado || Object.keys(guardables).length === 0}
              onClick={() => {
                void Promise.resolve(onDeclarar(variable, guardables))
                  .then(() => setEditado(null));
              }}
            >
              {ocupado ? "Guardando…" : "Guardar la facultad declarada"}
            </button>
            {veredicto.texto ? (
              <span className={`aulas-facultad-veredicto es-${veredicto.tono}`}>
                {veredicto.tono === "ok" ? <Check size={13} aria-hidden="true" /> : null}
                {veredicto.texto}
              </span>
            ) : null}
          </div>
        </>
      ) : null}
      {variable && !codigos.length ? (
        <EstadoVacio
          icono={<GraduationCap size={15} />}
          titulo="Esa variable no trae valores en la base sincronizada, así que no hay códigos que emparejar."
        />
      ) : null}
    </div>
  );
}
