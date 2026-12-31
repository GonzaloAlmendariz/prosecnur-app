/**
 * Panel de la escena, a la derecha del escenario (una de las dos vistas de `InspectorDelArmado`) (prototipo aprobado, `armar.js`, `pintarPanel`): la cabecera con
 * el número y el tipo de escena, los avisos (lo que el motor rechazaría de la escena tal como llegó y los de la
 * revisión contra la base), lo que la revisión del guion sugiere (`SugerenciasDelGuion`) y los grupos en este orden: Encuadre, Composición, Texto, Elementos, Estado, Movimiento
 * y Nota del expositor. Desplaza por dentro cuando no cabe.
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { ChevronsDownUp, ChevronsUpDown, TriangleAlert } from "../../../../vendor/lucide-react";
import { GRUPOS_DEL_PANEL, useRecorridosStore } from "../estado/useRecorridosStore";
import { rotulosDelBloque } from "../modelo/bases";
import { avisosDelPaso, textoDelAviso } from "../modelo/revisionDeRecorridos";
import { useArmado } from "./armado";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { GrupoComposicion } from "./GrupoComposicion";
import { GrupoElementos } from "./GrupoElementos";
import { GrupoEncuadre } from "./GrupoEncuadre";
import { GrupoEstado } from "./GrupoEstado";
import { GrupoMovimiento, GrupoNota } from "./GrupoMovimiento";
import { GrupoTexto } from "./GrupoTexto";
import { useRevisionDelGuion } from "./revisionDelGuion";
import { loQueMuestra } from "./resumenDelRecorrido";
import { SugerenciasDelGuion } from "./SugerenciasDelGuion";
import { tituloCortoDelBloque } from "./laminasDePartida";

export function PanelDeEscena() {
  const a = useArmado();
  const c = useContextoDeRecorridos();
  const { tablero: t, recorrido: r } = a;
  const guion = useRevisionDelGuion();
  const titular = a.escena.titular.trim();
  const avisos = [...(a.error ? [a.error.mensaje] : []), ...avisosDelPaso(c.revision, r.id, a.paso.id).map((x) => textoDelAviso(x, c.rotulo))];
  const nombreDe = (id: string): string => {
    const g = r.graficos.find((x) => x.id === id);
    if (g) return typeof g.aspecto.titulo === "string" && g.aspecto.titulo.trim() ? g.aspecto.titulo.trim() : "Gráfico propio";
    for (const pagina of t.paginas) {
      const bloque = pagina.bloques.find((b) => b.id === id);
      if (bloque) return tituloCortoDelBloque({ pagina, bloque }, rotulosDelBloque(t, pagina, bloque)) || "Bloque";
    }
    return "Bloque que ya no está";
  };
  // Con algún grupo abierto, el botón de la cabecera los pliega todos (quedan sus resúmenes); con todos plegados, los abre.
  const algunoAbierto = useRecorridosStore((s) => GRUPOS_DEL_PANEL.some((g) => s.gruposAbiertos[g]));
  const plegar = () => {
    const { alternarGrupo } = useRecorridosStore.getState();
    for (const g of GRUPOS_DEL_PANEL) alternarGrupo(g, !algunoAbierto);
  };
  const Plegar = algunoAbierto ? ChevronsDownUp : ChevronsUpDown;
  return (
    <div className="tablero-arm-panel-vista" id="tablero-arm-escena" role="region" aria-label={`Escena ${a.indice + 1}`}>
      <header className="tablero-arm-panel-cab">
        <span className="tablero-arm-panel-nombre">
          {/* El número ya va en la pestaña del panel: aquí, el titular de la escena y lo que muestra. */}
          <strong title={titular || undefined}>{titular || loQueMuestra(a.escena)}</strong>
          {titular ? <small>{loQueMuestra(a.escena)}</small> : null}
        </span>
        <PulsoButton variant="icon" size="sm" aria-label={algunoAbierto ? "Plegar los grupos" : "Desplegar los grupos"} ayuda={algunoAbierto ? "Plegar los grupos" : "Desplegar los grupos"} onClick={plegar}>
          <Plegar size={15} aria-hidden="true" />
        </PulsoButton>
      </header>
      <div className="tablero-arm-panel-cuerpo" data-qa-geometry-group="tablero/armado-panel" data-qa-geometry-contract="intrinsic">
        {avisos.length ? (
          <ul className="tablero-rec-avisos tablero-arm-avisos" role="status">
            {avisos.map((texto, i) => (
              <li key={`${i}-${texto}`}>
                <TriangleAlert size={14} aria-hidden="true" />
                <span>{texto}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <SugerenciasDelGuion avisos={guion} escena={a.paso.id} />
        <GrupoEncuadre nombreDe={nombreDe} />
        <GrupoComposicion nombreDe={nombreDe} />
        <GrupoTexto />
        <GrupoElementos nombreDe={nombreDe} />
        <GrupoEstado />
        <GrupoMovimiento />
        <GrupoNota />
      </div>
    </div>
  );
}
