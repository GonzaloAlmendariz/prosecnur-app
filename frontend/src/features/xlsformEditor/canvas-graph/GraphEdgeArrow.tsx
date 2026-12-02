// =============================================================================
// canvas-graph/GraphEdgeArrow.tsx — flecha pre-laid-out, color por condición
// =============================================================================
// Cambios respecto al diseño anterior:
//
//   * Líneas SÓLIDAS — eliminamos los dasharray. Resultaban visualmente
//     ruidosas y no aportaban al sistema de colores.
//
//   * Color por hash de la expresión `relevant`. Dos flechas que vienen
//     de la misma condición exacta (ej. dos preguntas con `relevant =
//     ${apoderado} = '2'`) reciben el MISMO color. Distintas condiciones
//     reciben colores distintos. Replica el comportamiento de
//     `GraficarSecciones` con su paleta Tableau 10.
//
//   * Si la expresión es la default genérica `${X} != ''` (la que el
//     canvas escribe al hacer drag-arrow sin picker), usamos el azul
//     primary neutro — no contamina la paleta categórica.
// =============================================================================

import type { LaidOutEdge } from "./autoLayout";

export type GraphEdgeArrowProps = {
  edge: LaidOutEdge;
  /** Expresión `relevant` del target — para detectar si es la
   *  expresión genérica (`${X} != ''`, color neutro) y para fallback
   *  por hash si no se proveyó `colorIndex`. */
  relevantExpression: string | null;
  /** Índice estable de Tableau-10 según orden de aparición (provisto
   *  por el layout). Si está, se usa directamente: dos expresiones
   *  distintas reciben colores distintos garantizadamente. Si es
   *  null, se usa el color neutro. Si es `undefined`, fallback al
   *  hash legacy (compatibilidad). */
  colorIndex?: number | null | undefined;
  highlighted: boolean;
  dimmed: boolean;
  /** Si true, este edge acaba de aparecer (drag-arrow finalizado) y se
   *  reproduce una animación corta de "pulse" para feedback. */
  justAppeared?: boolean;
  /** Index dentro del layout — usado para stagger de aparición
   *  inicial. Edges con index alto entran un poco después. */
  appearanceIndex?: number;
  /** Si true, este edge fue clicado y está aislado — render extra
   *  con halo glow y stroke ligeramente más ancho para destacarlo
   *  contra los edges atenuados. */
  isSelected?: boolean;
  /** Si true, el edge se está borrando: se desvanece antes de removerse. */
  leaving?: boolean;
  onHover?: (hovering: boolean) => void;
  /** Click en la rama → aísla esa relación (otras se atenúan). */
  onClick?: () => void;
};

/**
 * Paleta categórica Tableau-10 — la misma que usa `GraficarSecciones`
 * en R/ggplot. Ofrece contraste razonable sobre fondo blanco.
 */
const TABLEAU_10 = [
  "#4E79A7",
  "#F28E2B",
  "#E15759",
  "#76B7B2",
  "#59A14F",
  "#EDC948",
  "#B07AA1",
  "#FF9DA7",
  "#9C755F",
  "#BAB0AC",
];

/** Color neutro para flechas con expresión genérica `${X} != ''`. */
const NEUTRAL_COLOR = "#2457d6";

/**
 * Hash determinístico string → índice. Misma fórmula que el resto del
 * editor para colorear secciones por nombre.
 */
function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/** Detecta si una expresión es la "genérica por defecto" del drag-arrow.
 *  Esas no aportan información categórica — color neutro. */
function isGenericExpression(expr: string): boolean {
  // Forma `${name} != ''` posiblemente con espacios.
  return /^\s*\$\{[^}]+\}\s*!=\s*''\s*$/.test(expr);
}

export function colorForExpression(expr: string | null): string {
  if (!expr || isGenericExpression(expr)) return NEUTRAL_COLOR;
  const h = hashString(expr.trim());
  return TABLEAU_10[h % TABLEAU_10.length]!;
}

const STROKE_WIDTH = 1.9;

export function GraphEdgeArrow({
  edge,
  relevantExpression,
  colorIndex,
  highlighted,
  dimmed,
  justAppeared,
  appearanceIndex = 0,
  isSelected,
  leaving,
  onHover,
  onClick,
}: GraphEdgeArrowProps) {
  // Color = CONDICIÓN (expresión `relevant`). El Mapa de lógica grafica
  // solo saltos lógicos, así que el canal cromático distingue CADA
  // condición: dos flechas que comparten el mismo `relevant` reciben el
  // mismo color (y carril); condiciones distintas reciben colores
  // distintos de la paleta Tableau-10. `colorIndex` viene pre-asignado
  // por el layout (estable por expresión): null = expresión genérica
  // → neutro; undefined = fallback al hash de la expresión.
  const color =
    colorIndex === null
      ? NEUTRAL_COLOR
      : colorIndex === undefined
        ? colorForExpression(relevantExpression)
        : TABLEAU_10[colorIndex % TABLEAU_10.length]!;
  // Visibilidad base alta — antes 0.78 lucía "fantasma" sobre fondo
  // claro, en especial las dashed var↔var. Subimos a 0.95 para que
  // el trazo se lea como "primera capa" del lienzo. El dim sigue
  // siendo agresivo (0.16) para que el contraste de selección se
  // mantenga.
  const opacity = dimmed ? 0.16 : highlighted ? 1 : 0.95;
  const strokeWidth = isSelected
    ? STROKE_WIDTH + 1.2
    : highlighted
      ? STROKE_WIDTH + 0.8
      : STROKE_WIDTH;
  // Todas las flechas del mapa son saltos lógicos (visibilidad), así que
  // van SÓLIDAS: no hay tipos que diferenciar con dasharray. La identidad
  // la da el color por condición.

  return (
    <g
      className={`pulso-graph-edge ${justAppeared ? "is-fresh" : ""} ${
        onClick ? "is-clickable" : ""
      } ${isSelected ? "is-selected" : ""} ${leaving ? "is-leaving" : ""}`}
      opacity={opacity}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-pressed={onClick ? Boolean(isSelected) : undefined}
      aria-label={onClick ? `Condición: ${edge.edge.expression || "sin expresión"}` : undefined}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              event.stopPropagation();
              onClick();
            }
          : undefined
      }
      onMouseEnter={onHover ? () => onHover(true) : undefined}
      onMouseLeave={onHover ? () => onHover(false) : undefined}
      onClick={
        onClick
          ? (event) => {
              event.stopPropagation();
              onClick();
            }
          : undefined
      }
      style={{
        ...(onClick ? { cursor: "pointer" } : {}),
        // Stagger de aparición inicial — cada edge entra ~25ms después
        // del anterior. Cap a 1.2s para que formularios grandes no
        // tarden eternamente en mostrar todo.
        animationDelay: `${Math.min(appearanceIndex * 25, 1200)}ms`,
      }}
    >
      {/* Track invisible más ancho para hover generoso. */}
      <path d={edge.path} fill="none" stroke="transparent" strokeWidth={14} />
      {/* Halo glow detrás del trazo cuando el edge está seleccionado.
          Se renderiza ANTES del trazo principal para quedar debajo.
          Usa el mismo color con alpha bajo y stroke ancho. */}
      {isSelected && (
        <path
          d={edge.path}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth + 8}
          strokeOpacity={0.22}
          strokeLinecap="round"
          strokeLinejoin="round"
          // Sin `filter: drop-shadow`: en Chromium pintaba un recuadro con el borde de la región del filtro al
          // seleccionar la rama ("recuadro de resalte buggeado", Gonzalo, 2026-12-02). El trazo ancho basta.
        />
      )}
      <path
        d={edge.path}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        markerEnd={`url(#pulso-graph-arrow-${markerIdFor(color)})`}
      />
      {/* Overlay "flow" del edge seleccionado: dash blanco fino que
          fluye en la dirección de la dependencia (anima solo
          stroke-dashoffset, via .pulso-graph-edge-flowline en
          xf-graph.css). Puramente presentacional. */}
      {isSelected && (
        <path
          className="pulso-graph-edge-flowline"
          d={edge.path}
          fill="none"
          stroke="white"
          strokeWidth={Math.max(1.2, strokeWidth - 1.6)}
          strokeDasharray="5 9"
          strokeLinecap="round"
          strokeOpacity={0.75}
          pointerEvents="none"
        />
      )}
    </g>
  );
}

/**
 * Markers SVG dinámicos: uno por color que aparece en el grafo. El id
 * del marker es derivado del color (sin '#') para que SVG los pueda
 * referenciar via `url(#...)`. Generamos los markers para toda la
 * paleta Tableau-10 + el neutral, así no hace falta indexar en runtime.
 */
function markerIdFor(color: string): string {
  return `c-${color.replace("#", "").toLowerCase()}`;
}

export function GraphEdgeMarkers() {
  // Un marker por cada color que un edge puede tomar: el neutro (expresión
  // genérica) + toda la paleta Tableau-10 (color por condición).
  const palette = [NEUTRAL_COLOR, ...TABLEAU_10];
  return (
    <defs>
      {palette.map((color) => (
        <marker
          key={color}
          id={`pulso-graph-arrow-${markerIdFor(color)}`}
          viewBox="0 0 12 12"
          refX={11}
          refY={6}
          markerUnits="strokeWidth"
          markerWidth={8}
          markerHeight={8}
          orient="auto"
        >
          {/* Triángulo más afilado y prominente: viewBox 12×12 vs
              10×10 anterior, markerWidth 8 vs 6. Refleja "punta de
              flecha clara" reportado como difícil de distinguir. */}
          <path
            d="M 0 1 L 12 6 L 0 11 L 2 6 z"
            fill={color}
            stroke={color}
            strokeWidth={0.5}
            strokeLinejoin="round"
          />
        </marker>
      ))}
    </defs>
  );
}
