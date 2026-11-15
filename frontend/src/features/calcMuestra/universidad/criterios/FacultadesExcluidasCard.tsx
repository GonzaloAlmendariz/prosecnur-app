/**
 * Facultades que no participan del estudio, declaradas a mano.
 *
 * Antes esta exclusión no existía como criterio: posgrado y las escuelas de
 * estudios especiales quedaban fuera de rebote, porque sus aulas son pequeñas y
 * caían por el mínimo de elegibles. El filtro que decía excluirlas buscaba las
 * palabras "posgrado" o "maestría" dentro de la columna de nivel, que en las
 * bases reales es un número de ciclo: no coincidía nunca. Bastaba bajar el
 * mínimo para que volvieran a entrar y pudieran salir sorteadas.
 *
 * La lista es explícita porque una decisión de diseño tiene que verse y poder
 * corregirse. Deducirla vuelve a depender de que los datos vengan bien, que es
 * exactamente como se rompió.
 *
 * Desde L27 cada facultad es un switch chico (K1: todo booleano es un switch)
 * y el switch dice si la facultad ENTRA al marco: encendido = participa,
 * apagado = excluida. El dato guardado sigue siendo la lista de excluidas.
 * Por eso el título visible habla de las que PARTICIPAN (lo que dice el
 * switch encendido) y el pie ofrece "Ninguna" y "Todas" como acciones de texto
 * fuera de la prosa, con su altura de control (≥24 px).
 *
 * 5.12 la puso en un tercio de fila, como tabla Facultad, Participa. Desde
 * 2026-11-15 vive a todo el ancho del Punto de partida y las facultades van
 * en una rejilla de filas nombre y switch que reparte las columnas según el
 * ancho: una tabla de una columna dejaba media pantalla en blanco al lado de
 * 17 filas. El nombre nunca se recorta (C4): envuelve y la fila crece. Los
 * cambios quedan en borrador hasta confirmar (decisión de Gonzalo).
 */
import { Building2 } from "lucide-react";
import { useMemo } from "react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import type { CalcMuestraWorkspaceAulasConfig } from "../../../../api/calcMuestra";
import type { FacultadRef } from "./facultades";
import { claveFacultad } from "./claveFacultad";
import { notasDeFacultades, type CoberturaFacultad } from "./facultadesParticipantesModel";
import { enumerar } from "../../../../lib/enumerar";
import { fmtInt } from "../../sharedCore";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { Panel } from "../../../../components/Panel";
import "../marco/criteriosChFilaPaneles.css";

export type FacultadesExcluidasCardProps = {
  config: CalcMuestraWorkspaceAulasConfig;
  /** Facultades DEL MARCO (perfil del motor), no del catálogo de alumno. */
  facultades: FacultadRef[];
  /**
   * Universo y elegibles por facultad del último marco construido
   * (`perfil.cobertura_facultades`). Sin ella la tarjeta no anota nada.
   */
  cobertura?: ReadonlyArray<CoberturaFacultad>;
  onPatch: (patch: Partial<CalcMuestraWorkspaceAulasConfig>) => void;
};

export { claveFacultad } from "./claveFacultad";

type FilaFacultad = { key: string; label: string; excluida: boolean };

export function estaExcluida(nombre: string, excluidas: string[]): boolean {
  const clave = claveFacultad(nombre);
  return excluidas.some((candidata) => claveFacultad(candidata) === clave);
}

export function FacultadesExcluidasCard({
  config,
  facultades,
  cobertura = [],
  onPatch,
}: FacultadesExcluidasCardProps) {
  const excluidas = useMemo(() => config.excluded_faculties ?? [], [config.excluded_faculties]);

  const filas = useMemo<FilaFacultad[]>(
    () =>
      facultades.map((f) => ({
        key: f.key,
        label: f.label,
        excluida: estaExcluida(f.label, excluidas),
      })),
    [facultades, excluidas],
  );

  const notas = useMemo(() => notasDeFacultades({ lista: facultades, cobertura }), [facultades, cobertura]);
  const fuera = notas.fueraDelCriterio;

  const ningunaParticipa = filas.length > 0 && filas.every((f) => f.excluida);

  function alternar(label: string, excluir: boolean) {
    const resto = excluidas.filter((nombre: string) => claveFacultad(nombre) !== claveFacultad(label));
    onPatch({ excluded_faculties: excluir ? [...resto, label] : resto });
  }

  return (
    <Panel
      className="cmv2-facexc"
      data-criterio="facultades-excluidas"
      aria-labelledby="cmv2-facexc-titulo"
      title={<span id="cmv2-facexc-titulo">Facultades que participan</span>}
      hint="Apagar una facultad saca a sus estudiantes de la población. Sus cursos-horario salen solo si se quedan sin alumnos elegibles."
    >
      {filas.length === 0 ? (
        <EstadoVacio
          icono={<Building2 size={16} aria-hidden="true" />}
          titulo="El marco todavía no declara facultades"
          descripcion="Construye la base para elegir cuáles quedan fuera."
        />
      ) : (
        <>
          <div className="cmv2-facultades-excluidas-pie">
            <span>
              {excluidas.length === 0
                ? "Ninguna facultad excluida: el marco las considera todas."
                : `${fmtInt(excluidas.length)} ${
                    excluidas.length === 1
                      ? "facultad excluida del marco"
                      : "facultades excluidas del marco"
                  }.`}
            </span>
            <span
              className="cmv2-facultades-excluidas-acciones pulso-enlaces"
              role="group"
              aria-label="Participación de todas las facultades"
            >
              <PulsoButton
                variant="link"
                size="sm"
                disabled={ningunaParticipa}
                title="Excluir todas las facultades del marco"
                onClick={() => onPatch({ excluded_faculties: filas.map((f) => f.label) })}
              >
                Ninguna
              </PulsoButton>
              <PulsoButton
                variant="link"
                size="sm"
                disabled={excluidas.length === 0}
                title="Incluir todas las facultades en el marco"
                onClick={() => onPatch({ excluded_faculties: [] })}
              >
                Todas
              </PulsoButton>
            </span>
          </div>
          <ul
            className="cmv2-facexc-lista"
            aria-label="Facultades que participan del estudio"
            data-qa-geometry-group="calc-muestra/facultades-participan"
            data-qa-geometry-contract="equal"
          >
            {filas.map((f) => (
              <li key={f.key} className="cmv2-facexc-fila" data-qa-geometry-member>
                <span className="cmv2-facexc-nombre" data-excluida={f.excluida || undefined}>
                  {f.label}
                  {!f.excluida && notas.sinElegibles.has(claveFacultad(f.label)) ? (
                    <small className="cmv2-facexc-nota" title="Los criterios del estudiante no dejan elegibles en esta facultad">
                      0 elegibles
                    </small>
                  ) : null}
                </span>
                <PulsoSwitch
                  size="sm"
                  ariaLabel={`${f.label} participa del estudio`}
                  checked={!f.excluida}
                  onCheckedChange={(participa) => alternar(f.label, !participa)}
                />
              </li>
            ))}
          </ul>
          {fuera.length ? (
            <p className="cmv2-facexc-fuera">
              {fuera.length === 1
                ? `No figura ${fuera[0]}: el criterio Facultad del estudiante no la declara.`
                : `No figuran ${enumerar(fuera)}: el criterio Facultad del estudiante no las declara.`}
            </p>
          ) : null}
        </>
      )}
    </Panel>
  );
}
