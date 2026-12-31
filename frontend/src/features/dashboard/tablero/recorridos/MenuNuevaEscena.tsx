/**
 * "Agregar escena", al pie del guion (decisión I5 del 19-12): un menú corto en vez de crear al instante. Nada se crea
 * con un contenido que el analista no eligió.
 *
 * - Con gráficos del tablero: la página y, en su plano (el mismo del grupo Encuadre), los bloques que la escena
 *   muestra. El botón dice cuántos lleva; sin ninguno marcado queda apagado y dice qué falta.
 * - Sin gráfico: portada, separador, texto, imagen, ficha técnica o cierre, cada una con su miniatura.
 * - Duplicar la escena elegida.
 *
 * Usa el popover del kit con las filas del menú del tablero; se abre hacia arriba porque el botón está al pie.
 */

import { useMemo, useState } from "react";

import { Popover } from "../../../../components/Popover";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { Copy, Plus } from "../../../../vendor/lucide-react";
import { CLASES_ESCENA, type ClaseDeEscena } from "../modelo/composiciones";
import { NOMBRES_DE_CLASE, type EleccionDeEscena } from "../modelo/operacionesDeEscenas";
import type { Tablero } from "../modelo/tipos";
import { EsquemaDeClase } from "./EsquemaDeClase";
import { PlanoDePagina } from "./PlanoDePagina";

export type MenuNuevaEscenaProps = {
  tablero: Tablero;
  /** Página de la escena elegida: el menú parte en ella. */
  paginaDePartida: string | null;
  /** Número de la escena elegida, para el rótulo de "Duplicar". */
  numeroElegida: number;
  alAgregar: (eleccion: EleccionDeEscena) => void;
  alDuplicar: () => void;
};

const cuantosGraficos = (n: number) => (n === 1 ? "1 gráfico" : `${n} gráficos`);

export function MenuNuevaEscena({ tablero, paginaDePartida, numeroElegida, alAgregar, alDuplicar }: MenuNuevaEscenaProps) {
  const [abierto, setAbierto] = useState(false);
  const paginas = useMemo(() => tablero.paginas.filter((p) => p.bloques.some((b) => b.consulta !== null)), [tablero.paginas]);
  const partida = paginas.find((p) => p.id === paginaDePartida)?.id ?? paginas[0]?.id ?? null;
  const [pagina, setPagina] = useState<string | null>(partida);
  const [marcados, setMarcados] = useState<string[]>([]);
  const elegida = paginas.find((p) => p.id === pagina) ?? null;

  const abrir = (x: boolean) => {
    if (x) {
      // Cada vez que se abre parte de la página de la escena elegida y sin bloques marcados.
      setPagina(partida);
      setMarcados([]);
    }
    setAbierto(x);
  };
  const cerrarCon = (accion: () => void) => {
    setAbierto(false);
    accion();
  };
  const alternar = (id: string) => setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  const agregarGraficos = () => {
    if (!elegida || !marcados.length) return;
    // En el orden de la página, no en el del clic.
    const orden = elegida.bloques.map((b) => b.id).filter((id) => marcados.includes(id));
    cerrarCon(() => alAgregar({ tipo: "graficos", pagina: elegida.id, bloques: orden }));
  };
  const agregarClase = (clase: ClaseDeEscena) => cerrarCon(() => alAgregar({ tipo: "clase", clase }));

  return (
    <Popover
      open={abierto}
      onOpenChange={abrir}
      side="top"
      align="start"
      maxWidth={360}
      enfocarPanel
      className="tablero-menu tablero-arm-nueva-menu"
      ariaLabel="Agregar escena"
      trigger={
        <PulsoButton variant="secondary" className="tablero-arm-guion-agregar" aria-expanded={abierto} aria-haspopup="dialog">
          <Plus size={15} aria-hidden="true" />
          Agregar escena
        </PulsoButton>
      }
    >
      {elegida ? (
        <div className="tablero-menu-grupo tablero-arm-nueva-grupo" role="group" aria-label="Con gráficos del tablero">
          <span className="tablero-menu-rotulo" aria-hidden="true">
            Con gráficos del tablero
          </span>
          <div className="tablero-arm-nueva-cuerpo">
            {paginas.length > 1 ? (
              <PulsoField label="Página">
                <PulsoSelect
                  size="sm"
                  value={elegida.id}
                  options={paginas.map((p) => ({ value: p.id, label: p.nombre.trim() || "Página sin nombre" }))}
                  onValueChange={(v) => {
                    setPagina(v);
                    setMarcados([]);
                  }}
                />
              </PulsoField>
            ) : null}
            <PlanoDePagina tablero={tablero} pagina={elegida} encendidos={new Set(marcados)} principal={null} alElegir={alternar} />
            <div className="tablero-arm-nueva-accion">
              <span className="tablero-arm-nueva-causa" aria-live="polite">
                {marcados.length ? cuantosGraficos(marcados.length) : "Elige los bloques de la escena"}
              </span>
              <PulsoButton variant="primary" size="sm" disabled={!marcados.length} onClick={agregarGraficos}>
                <Plus size={14} aria-hidden="true" />
                Agregar
              </PulsoButton>
            </div>
          </div>
        </div>
      ) : null}
      <div className="tablero-menu-grupo tablero-arm-nueva-grupo" role="group" aria-label="Sin gráfico">
        <span className="tablero-menu-rotulo" aria-hidden="true">
          Sin gráfico
        </span>
        <div className="tablero-arm-clases tablero-arm-nueva-clases" data-qa-geometry-group="tablero/armado-nueva-clases" data-qa-geometry-contract="equal">
          {CLASES_ESCENA.map((k) => (
            <button key={k} type="button" className="tablero-arm-opcion is-esquema" onClick={() => agregarClase(k)} data-qa-geometry-member>
              <EsquemaDeClase clase={k} />
              <span>{NOMBRES_DE_CLASE[k]}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="tablero-menu-grupo" role="group" aria-label="Otra">
        <button type="button" className="tablero-menu-opcion" onClick={() => cerrarCon(alDuplicar)}>
          <Copy size={15} aria-hidden="true" />
          <span className="tablero-menu-texto">{`Duplicar la escena ${numeroElegida}`}</span>
        </button>
      </div>
    </Popover>
  );
}
