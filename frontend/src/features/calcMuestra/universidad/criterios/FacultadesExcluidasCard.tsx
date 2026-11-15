/**
 * Facultades que no participan del estudio, declaradas a mano.
 *
 * Antes esta exclusión no existía como criterio: posgrado y las escuelas de
 * estudios especiales quedaban fuera de rebote, porque sus aulas son pequeñas y
 * caían por el mínimo de elegibles. El filtro que decía excluirlas buscaba las
 * palabras «posgrado» o «maestría» dentro de la columna de nivel, que en las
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
 * 5.12: es un Panel de la fila de tres de la radiografía y las facultades van
 * en una tabla Facultad, Participa, con el switch en su celda. El nombre nunca
 * se recorta (C4): envuelve y la fila crece.
 */
import { Building2 } from "lucide-react";
import { useMemo } from "react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import type { CalcMuestraWorkspaceAulasConfig } from "../../../../api/calcMuestra";
import type { FacultadRef } from "./facultades";
import { fmtInt } from "../../sharedCore";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { Panel } from "../../../../components/Panel";
import "../marco/criteriosChFilaPaneles.css";

export type FacultadesExcluidasCardProps = {
  config: CalcMuestraWorkspaceAulasConfig;
  /** Facultades DEL MARCO (perfil del motor), no del catálogo de alumno. */
  facultades: FacultadRef[];
  onPatch: (patch: Partial<CalcMuestraWorkspaceAulasConfig>) => void;
};

/** Misma normalización que el motor: sin acentos, sin mayúsculas, sin espacios de más. */
export function claveFacultad(valor: string): string {
  return valor
    .toUpperCase()
    .replace(/[ÁÀÂÄ]/g, "A")
    .replace(/[ÉÈÊË]/g, "E")
    .replace(/[ÍÌÎÏ]/g, "I")
    .replace(/[ÓÒÔÖ]/g, "O")
    .replace(/[ÚÙÛÜ]/g, "U")
    .replace(/Ñ/g, "N")
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

type FilaFacultad = { key: string; label: string; excluida: boolean };

/**
 * La tabla no tiene scroll propio: el dueño del scroll es la pestaña (C4, No
 * Scroll Jail). Las 15 a 20 facultades de un marco real caben en este alto.
 */
const ALTO_SIN_SCROLL_PROPIO = 4000;

/** Anchos mínimos que caben en un tercio de fila a 1024; la tabla se estira al panel. */
function columnasFacultades(alternar: (label: string, excluir: boolean) => void): PulsoTableColumna<FilaFacultad>[] {
  return [
    {
      id: "facultad",
      encabezado: "Facultad",
      ancho: 170,
      celda: (f) => (
        <span className="cmv2-facexc-nombre" data-excluida={f.excluida || undefined}>{f.label}</span>
      ),
      valor: (f) => f.label,
    },
    {
      id: "participa",
      encabezado: "Participa",
      ancho: 76,
      celda: (f) => (
        <PulsoSwitch
          size="sm"
          ariaLabel={`${f.label} participa del estudio`}
          checked={!f.excluida}
          onCheckedChange={(participa) => alternar(f.label, !participa)}
        />
      ),
    },
  ];
}

export function estaExcluida(nombre: string, excluidas: string[]): boolean {
  const clave = claveFacultad(nombre);
  return excluidas.some((candidata) => claveFacultad(candidata) === clave);
}

export function FacultadesExcluidasCard({
  config,
  facultades,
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
      hint="Apaga una facultad para excluirla: sus cursos-horario salen del marco por decisión, no por quedarse cortos de alumnos."
      data-qa-geometry-member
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
          <div className="cmv2-facexc-tabla">
            <PulsoTable
              columnas={columnasFacultades(alternar)}
              filas={filas}
              idDeFila={(f) => f.key}
              ariaLabel="Facultades que participan del estudio"
              densidad="compacta"
              altoMaximo={ALTO_SIN_SCROLL_PROPIO}
            />
          </div>
        </>
      )}
    </Panel>
  );
}
