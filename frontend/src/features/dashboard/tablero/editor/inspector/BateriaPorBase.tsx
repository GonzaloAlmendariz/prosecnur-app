/**
 * Datos de un Panorama de varios públicos: la batería de cada base (`comparar_bases[].variables`), de 2 a 12
 * preguntas de la misma escala. La primera es la del bloque y no se quita; cada base se lee en su propia fuente.
 */

import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { ListChecks } from "../../../../../vendor/lucide-react";
import { useBasesDelEstudio, useFuenteDeBase } from "../../estado/useBases";
import { capasDe } from "../../modelo/bases";
import type { BaseComparada, Bloque, Tablero } from "../../modelo/tipos";
import { rotuloEnBiblioteca } from "../biblioteca/modeloBiblioteca";
import { parcharBloque } from "./accionesInspector";
import { bateriaDeLaBase, candidatasDeLaBateria, consultaConBateriaDeBase, conPreguntaDeLaBateria, topesDeLaBateria } from "./modeloDelResumen";
import { SeccionDelInspector } from "./SeccionDelInspector";

function BateriaDeUnaBase({ bloque, tablero, parte }: { bloque: Bloque; tablero: Tablero; parte: BaseComparada }) {
  const bases = useBasesDelEstudio();
  const fuente = useFuenteDeBase(parte.base_datos);
  const c = bloque.consulta;
  if (!c) return null;
  const capas = capasDe(tablero, parte.base_datos);
  const variables = fuente?.variables ?? [];
  const bateria = bateriaDeLaBase(parte);
  const candidatas = candidatasDeLaBateria(variables.find((v) => v.variable === parte.variable), variables, capas.excluidas);
  const { maximo } = topesDeLaBateria();
  const lleno = bateria.length >= maximo;
  const rotuloBase = bases.rotulo(parte.base_datos);
  return (
    <SeccionDelInspector icono={ListChecks} titulo={rotuloBase} resumen={`${bateria.length} preguntas`}>
      {candidatas.length ? (
        <ul className="tablero-insp-items" aria-label={`Preguntas de ${rotuloBase}`} data-qa-geometry-group={`tablero/inspector/bateria/${parte.base_datos}`} data-qa-geometry-contract="intrinsic">
          {candidatas.map((v) => {
            const on = bateria.includes(v.variable);
            const primera = v.variable === parte.variable;
            return (
              <li key={v.variable} data-qa-geometry-member>
                <PulsoSwitch
                  size="sm"
                  label={rotuloEnBiblioteca(v, capas.rotulos)}
                  checked={on}
                  disabled={primera || (!on && lleno)}
                  onCheckedChange={(si) => parcharBloque(bloque.id, { consulta: consultaConBateriaDeBase(c, parte.base_datos, conPreguntaDeLaBateria(bateria, v.variable, si)) })}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="tablero-insp-nota">{fuente ? "La base no tiene otras preguntas de esta escala." : "Cargando las preguntas de la base."}</p>
      )}
    </SeccionDelInspector>
  );
}

/** Una sección por base del panorama, con su batería. */
export function BateriaPorBase({ bloque, tablero }: { bloque: Bloque; tablero: Tablero }) {
  const partes = bloque.consulta?.comparar_bases ?? [];
  if (!bloque.consulta?.panorama || !partes.length) return null;
  return (
    <>
      {partes.map((p) => (
        <BateriaDeUnaBase key={p.base_datos} bloque={bloque} tablero={tablero} parte={p} />
      ))}
    </>
  );
}
