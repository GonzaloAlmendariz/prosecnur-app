import { createContext, useContext, useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { GlidingRadioGroup } from "../../../../../components/GlidingRadioGroup";
import { antetituloSinEco } from "./modeloDelRail";

/**
 * El rótulo de la pestaña dentro de la propia pestaña (estándar §2a-bis,
 * Gonzalo 2026-10-24): «SECCIÓN · GRUPO / Pestaña» no ocupa una fila suelta;
 * comparte fila con la barra de herramientas de la pestaña o encabeza su
 * primera tarjeta. El rail ya marca la pestaña activa: no lleva ícono.
 *
 * La página lo provee; cada pestaña propia decide dónde va con
 * `<RotuloDePestana />`. Sin proveedor (tests, vistas sueltas) no pinta nada.
 *
 * M3 (16 nov 2026): el conmutador de subvistas es un `GlidingRadioGroup` (la
 * opción elegida se desliza, flechas y Home/End lo recorren) y, al cambiar de
 * subvista, el cuerpo de la pestaña entra con un fundido corto. Las subvistas
 * que pinta la página (`CabeceraTerritorial`) usan el mismo `RotuloEnLinea`:
 * sin ícono y con el conmutador junto al título, para que la cabecera no cambie
 * de forma al pasar de una subvista a otra.
 */
export type RotuloDePestanaValor = {
  antetitulo: string;
  titulo: string;
  subvistas: Array<{ panel: string | null; etiqueta: string }>;
  panel: string | null;
  onSubvista: (panel: string | null) => void;
};

const Contexto = createContext<RotuloDePestanaValor | null>(null);

export function RotuloDePestanaProvider({ valor, children }: { valor: RotuloDePestanaValor; children: ReactNode }) {
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/** `titulo` reemplaza al de la pestaña cuando la vista dice otra cosa (Faltante con envío por cuotas). */
export function RotuloDePestana({ titulo }: { titulo?: string } = {}) {
  const valor = useContext(Contexto);
  if (!valor) return null;
  return <RotuloEnLinea {...valor} titulo={titulo ?? valor.titulo} />;
}

const PRINCIPAL = "principal";
const claveDeSubvista = (panel: string | null) => panel ?? PRINCIPAL;

/**
 * La firma de la pestaña (sus subvistas) y la subvista activa. Dos firmas
 * iguales con distinto panel son un cambio de subvista; una firma distinta es
 * otra pestaña, y esa entrada ya la hace `useCambioDeVista`.
 */
export function marcaDeSubvista(subvistas: readonly { panel: string | null }[], panel: string | null): { firma: string; clave: string } {
  return { firma: subvistas.map((item) => claveDeSubvista(item.panel)).join("|"), clave: claveDeSubvista(panel) };
}

/** Decide si el paso de `antes` a `ahora` es un cambio de subvista dentro de la misma pestaña. */
export function esCambioDeSubvista(antes: string | null, ahora: { firma: string; clave: string }): boolean {
  if (!antes || !ahora.firma.includes("|")) return false;
  const [firmaAntes, claveAntes] = antes.split("#");
  return firmaAntes === ahora.firma && claveAntes !== ahora.clave;
}

const useEfectoDeNodo = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Marca el cuerpo de la mesa (`.mon-workbench-content`) para que entre con un
 * fundido cuando cambia la subvista. El cuerpo no se re-monta (perdería scroll
 * y estado), así que alterna `data-cambio-subvista="a"|"b"`: dos keyframes
 * iguales con distinto nombre reinician la entrada, como `useCambioDeVista`. La
 * última subvista vista se guarda en el `main` de la mesa porque el rótulo se
 * re-monta con cada subvista y su estado no sobrevive.
 */
function useFundidoDeSubvista(ancla: RefObject<HTMLElement | null>, subvistas: readonly { panel: string | null }[], panel: string | null) {
  const { firma, clave } = marcaDeSubvista(subvistas, panel);
  useEfectoDeNodo(() => {
    const nodo = ancla.current;
    const mesa = nodo?.closest<HTMLElement>(".mon-workbench-main");
    const cuerpo = mesa?.querySelector<HTMLElement>(":scope > .mon-workbench-content");
    if (!mesa || !cuerpo) return;
    const antes = mesa.getAttribute("data-subvista-vista");
    mesa.setAttribute("data-subvista-vista", `${firma}#${clave}`);
    if (!esCambioDeSubvista(antes, { firma, clave })) return;
    cuerpo.setAttribute("data-cambio-subvista", cuerpo.getAttribute("data-cambio-subvista") === "a" ? "b" : "a");
  }, [firma, clave]);
}

/** El rótulo pintado con valores explícitos: lo usan `RotuloDePestana` y la cabecera de la página. */
export function RotuloEnLinea({ antetitulo, titulo, subvistas, panel, onSubvista }: RotuloDePestanaValor) {
  const ancla = useRef<HTMLSpanElement | null>(null);
  useFundidoDeSubvista(ancla, subvistas, panel);
  return (
    <span className="mon-ter-rotulo" ref={ancla}>
      <span className="mon-ter-rotulo-copia">
        <small>{antetituloSinEco(antetitulo, titulo)}</small>
        <h2>{titulo}</h2>
      </span>
      {subvistas.length > 1 ? (
        <GlidingRadioGroup
          className="mon-ter-rotulo-subvistas"
          aria-label="Vista de la pestaña"
          value={claveDeSubvista(panel)}
          options={subvistas}
          getOptionValue={(item) => claveDeSubvista(item.panel)}
          onValueChange={(clave) => {
            const elegida = subvistas.find((item) => claveDeSubvista(item.panel) === clave);
            if (elegida) onSubvista(elegida.panel);
          }}
          getOptionProps={(item) => ({
            "data-subvista": claveDeSubvista(item.panel),
            // Fuera del botón genérico de `.mon-page .pulso-panel button` (monitoreo.css): si no, le pinta borde y
            // fondo blanco a cada opción y la elegida no se distingue.
            "data-estilo-propio": "",
          } as Record<string, string>)}
        >
          {(item) => item.etiqueta}
        </GlidingRadioGroup>
      ) : null}
    </span>
  );
}
