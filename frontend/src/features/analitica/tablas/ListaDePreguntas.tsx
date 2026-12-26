// Columna izquierda de Frecuencias y Cruces: las preguntas del archivo por
// sección, con un buscador. Elegir una escribe `foco` en la dirección y la
// tabla del centro pasa a ser la suya. Es navegación (cada fila lleva a una
// dirección), no pestañas: la elegida se marca con `aria-current` y las
// flechas recorren la lista.
//
// Al pie, lo que decide qué preguntas entran al archivo y se cambia en otro
// lugar: las secciones visibles (en Datos) y las variables excluidas (su panel).
//
// La elegida queda a la vista: al abrir en la primera pregunta sustantiva su
// fila puede estar fuera de lo que la lista muestra (H6 de la oleada 5).

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { ListTree, Search } from "../../../vendor/lucide-react";
import { PanelDeZona } from "./PanelDeZona";
import { etiquetaSinRecodificada } from "./vistaPreviaModelo";
import { llevarLaElegidaALaVista } from "./llevarALaVista";
import {
  anchoDeCodigos, conteoDeLaLista, contarPreguntas, esLaElegida, filtrarPreguntas, hayCodigosLargos, nombreDeSeccion, type GrupoDePreguntas,
} from "./preguntasModelo";

/** Pedir más preguntas al servicio cuando la lista viene cortada. */
export type MasPreguntas = { rotulo: string; cargando: boolean; onMostrar: () => void };

export function ListaDePreguntas({ pestana, grupos, elegida, leyendo, sinLeer = false, vacio = null, total, mas, marcadas, onElegir, pie }: {
  pestana: "frecuencias" | "cruces";
  grupos: readonly GrupoDePreguntas[];
  /** La pregunta cuya tabla se ve. */
  elegida: string | null;
  /** La hoja todavía no llegó: la lista no se puede armar. */
  leyendo: boolean;
  /** La hoja no se pudo leer: no hay lista, y no es que el archivo no tenga preguntas. */
  sinLeer?: boolean;
  /** El vacío propio cuando el archivo no trae preguntas (Cruces sin variables de cruce); sin él, "Sin preguntas en el archivo". */
  vacio?: { titulo: string; descripcion: string; forma?: "nota" } | null;
  /** Cuántas preguntas tiene el archivo; con la lista cortada o filtrada, la píldora dice "50 de 171". */
  total?: number;
  /** La lista viene cortada: el botón que pide las siguientes, al final de la lista. */
  mas?: MasPreguntas;
  /** En Cruces, las preguntas con alguna diferencia entre grupos. */
  marcadas?: ReadonlySet<string>;
  onElegir: (variable: string) => void;
  /** Los enlaces a donde se decide qué entra al archivo. */
  pie?: ReactNode;
}) {
  const [consulta, setConsulta] = useState("");
  const lista = useRef<HTMLDivElement>(null);
  const idBuscador = useId();
  const visibles = useMemo(() => filtrarPreguntas(grupos, consulta), [grupos, consulta]);
  const enLista = contarPreguntas(grupos);
  const delArchivo = Math.max(total ?? enLista, enLista);
  // La columna del código mide lo que el código más largo, con un tope: los códigos quedan alineados.
  const estilo = { "--tablas-codigo-ancho": anchoDeCodigos(grupos) } as CSSProperties;

  // La elegida a la vista cuando cambia o cuando la lista llega; la primera vez, sin animar.
  const yaLlevada = useRef(false);
  const hayLista = !leyendo && !sinLeer && visibles.length > 0;
  useEffect(() => {
    if (!hayLista || !elegida) return;
    if (llevarLaElegidaALaVista(lista.current, !yaLlevada.current)) yaLlevada.current = true;
    // Solo la elegida y la llegada de la lista: filtrar con el buscador no mueve la lista.
  }, [elegida, hayLista]);

  // Arriba y abajo recorren las preguntas; Inicio y Fin van a los extremos.
  const recorrer = (e: KeyboardEvent<HTMLDivElement>) => {
    const teclas = ["ArrowDown", "ArrowUp", "Home", "End"];
    if (!teclas.includes(e.key)) return;
    const botones = Array.from(lista.current?.querySelectorAll<HTMLButtonElement>(".tablas-pregunta") ?? []);
    if (botones.length === 0) return;
    e.preventDefault();
    const actual = botones.indexOf(document.activeElement as HTMLButtonElement);
    const siguiente = e.key === "Home" ? 0
      : e.key === "End" ? botones.length - 1
        : e.key === "ArrowDown" ? Math.min(botones.length - 1, actual + 1)
          : Math.max(0, actual - 1);
    botones[siguiente]?.focus();
  };

  return (
    <PanelDeZona
      zona="preguntas"
      titulo="Preguntas"
      conteo={leyendo ? undefined : conteoDeLaLista(contarPreguntas(visibles), delArchivo)}
      icono={<ListTree size={16} aria-hidden="true" />}
      pie={pie}
    >
      <div className="tablas-buscador">
        <Search size={14} aria-hidden="true" />
        <PulsoInput
          id={idBuscador}
          size="sm"
          type="search"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          placeholder="Buscar pregunta o código"
          aria-label="Buscar pregunta o código"
          disabled={leyendo || sinLeer}
        />
      </div>
      {leyendo ? <CargaDeBloque label="Leyendo las preguntas del archivo" /> : null}
      {sinLeer ? <EstadoVacio icono={<Search size={16} />} titulo="Sin lista de preguntas" descripcion="No se pudo leer la vista previa." /> : null}
      {!leyendo && !sinLeer && visibles.length === 0 && enLista === 0 && vacio?.forma === "nota" ? (
        <p className="tablas-nota tablas-preguntas-nota">{vacio.descripcion}</p>
      ) : !leyendo && !sinLeer && visibles.length === 0 ? (
        <EstadoVacio
          icono={<Search size={16} />}
          titulo={enLista === 0 ? (vacio?.titulo ?? "Sin preguntas en el archivo") : "Ninguna pregunta coincide"}
          descripcion={enLista === 0 ? vacio?.descripcion : `Nada con "${consulta.trim()}" en la pregunta ni en el código.`}
        />
      ) : null}
      {!leyendo && visibles.length > 0 ? (
        <nav aria-label={`Preguntas de ${pestana === "frecuencias" ? "frecuencias" : "cruces"}`}>
          {/* C1: las secciones son bloques independientes, cada uno con el alto de sus preguntas. */}
          <div
            ref={lista}
            className="tablas-preguntas"
            style={estilo}
            data-codigos-largos={hayCodigosLargos(grupos) ? "" : undefined}
            onKeyDown={recorrer}
            data-qa-geometry-group={`analitica/${pestana}-preguntas`}
            data-qa-geometry-contract="intrinsic"
          >
            {visibles.map((g) => (
              <section key={g.clave} className="tablas-preguntas-grupo" aria-label={nombreDeSeccion(g.nombre) || "Sin sección"}>
                {g.nombre ? (
                  <h4 className="tablas-preguntas-seccion">
                    {nombreDeSeccion(g.nombre)}
                    {g.nota ? <span className="tablas-recodificada">{g.nota}</span> : null}
                  </h4>
                ) : null}
                <ul className="tablas-preguntas-lista">
                  {g.preguntas.map((p) => {
                    const actual = esLaElegida(p, elegida, grupos);
                    return (
                      <li key={p.variable}>
                        <button
                          type="button"
                          className="tablas-pregunta"
                          aria-current={actual ? "true" : undefined}
                          title={p.codigo === p.etiqueta ? p.etiqueta : `${p.codigo}${p.recodificada ? ` recodificada: ${etiquetaSinRecodificada(p.etiqueta)}` : `: ${p.etiqueta}`}`}
                          onClick={() => onElegir(p.variable)}
                        >
                          {p.codigo !== p.etiqueta ? (
                            <code className="tablas-pregunta-codigo">
                              {p.codigo}
                              {p.recodificada ? <span className="tablas-recodificada">recodificada</span> : null}
                            </code>
                          ) : null}
                          <span className="tablas-pregunta-etiqueta">{p.recodificada ? etiquetaSinRecodificada(p.etiqueta) : p.etiqueta}</span>
                          {marcadas?.has(p.variable) ? (
                            <span className="tablas-pregunta-marca" title="Con diferencias entre grupos"><span className="pulso-sr-only">, con diferencias entre grupos</span></span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          {/* Solo si la lista está cortada: completada con el formulario, ya tiene todas. */}
          {mas && enLista < delArchivo && !consulta.trim() ? (
            <div className="tablas-preguntas-mas">
              <PulsoButton variant="secondary" size="sm" onClick={mas.onMostrar} disabled={mas.cargando} aria-busy={mas.cargando || undefined}>
                {mas.rotulo}
              </PulsoButton>
            </div>
          ) : null}
        </nav>
      ) : null}
    </PanelDeZona>
  );
}
