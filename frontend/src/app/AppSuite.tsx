import "./theme.css";
import "./tipografia.css";
import "./tokens-controles.css";
/* Tailwind 4 sin preflight y en capa: convive con el CSS propio sin cambiarlo (ver tailwind.css). */
import "./tailwind.css";
/* El vocabulario común de movimiento (5 nov 2026): las hojas de features/ nombran sus gestos. */
import "./movimiento.css";
/* Continuidad al abrir un módulo y al cambiar de módulo (View Transitions API). */
import "./transiciones-de-vista.css";
/* Después de theme.css porque consume sus tokens. El orden entre estos dos es
 * lo único garantizado: el CSS de cada feature se importa lazy desde su
 * page-file, así que su posición en el bundle depende de qué ruta cargó
 * primero. Por eso nav-states.css no depende del orden para funcionar. */
import "./nav-states.css";

export { default } from "./App";
