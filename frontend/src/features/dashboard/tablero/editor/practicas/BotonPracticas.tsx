/**
 * "N sugerencias" en la barra del lienzo, junto a "N sin terminar": las sugerencias de buenas prácticas del tablero
 * (`modelo/buenasPracticasTablero.ts`), las mismas que Publicación lista. La ayuda dice la siguiente entera; cada clic abre su
 * página, elige el bloque, lo centra y late una vez. Las del tablero entero (ficha técnica, filtros) y las de una
 * página sin bloque señalado no tienen bloque al que llevar: se cuentan, y si no queda ninguna con bloque el clic abre
 * Publicación, Paquete, donde se leen todas. Sin sugerencias no se dibuja. La de un hueco abre además el inspector en
 * Formato, donde está el botón que alarga el bloque.
 */

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { conNivel } from "../../../../../lib/navegacion/direccion";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { Lightbulb } from "../../../../../vendor/lucide-react";
import { revisarBuenasPracticas, textoDeSugerencias } from "../../modelo/buenasPracticasTablero";
import type { Bloque, Pagina, Tablero } from "../../modelo/tipos";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { pedirLlegada } from "../guion/llegadaAlBloque";
import { abrirPestanaDelInspector } from "../inspector/usePestanaDelInspector";
import { siguientePractica } from "./siguientePractica";
import "./practicas.css";

export function BotonPracticas({ tablero, pagina, titulo, onPagina }: { tablero: Tablero; pagina: Pagina; titulo: (b: Bloque) => string; onPagina?: (id: string) => void }) {
  const practicas = useMemo(() => revisarBuenasPracticas(tablero, { titulo }), [tablero, titulo]);
  const navigate = useNavigate();
  const elegidos = useSeleccionStore((s) => s.ids);
  if (!practicas.length) return null;
  const elegido = elegidos.length === 1 ? elegidos[0] : null;
  const siguiente = siguientePractica(tablero, practicas, { paginaId: pagina.id, bloqueId: elegido });
  const sinLugar = practicas.length - practicas.filter((p) => p.bloqueId !== null).length;
  const ayuda = siguiente
    ? `${siguiente.texto}${sinLugar ? ` (${textoDeSugerencias(sinLugar)} del tablero o de una página: en Publicación, Paquete.)` : ""}`
    : `${practicas.map((p) => p.texto).join(" ")} Lleva a Publicación, Paquete.`;
  const ir = () => {
    if (!siguiente) {
      navigate(`/tablero${conNivel(conNivel("", "seccion", "publicacion"), "pestana", "paquete")}`);
      return;
    }
    // Como "N sin terminar": la selección y la llegada (centrar y latir) se piden antes de abrir la página.
    if (siguiente.paginaId !== pagina.id) useSeleccionStore.getState().recordarPagina(siguiente.paginaId);
    useSeleccionStore.getState().seleccionar(siguiente.bloqueId);
    pedirLlegada(siguiente.bloqueId);
    // El hueco se arregla en Formato, Posición y tamaño: el inspector se abre ahí.
    if (siguiente.regla === "hueco") abrirPestanaDelInspector("formato");
    if (siguiente.paginaId !== pagina.id) onPagina?.(siguiente.paginaId);
  };
  return (
    <PulsoButton
      variant="secondary"
      size="sm"
      className="tablero-practicas"
      aria-label={`${textoDeSugerencias(practicas.length)} de buenas prácticas: ${siguiente ? "ir a la siguiente" : "verlas en Publicación"}`}
      ayuda={ayuda}
      disabled={!!siguiente && !onPagina && siguiente.paginaId !== pagina.id}
      onClick={ir}
    >
      <Lightbulb size={14} aria-hidden="true" />
      <span className="tablero-practicas-texto">{textoDeSugerencias(practicas.length)}</span>
      <span className="tablero-practicas-cifra" aria-hidden="true">{practicas.length}</span>
    </PulsoButton>
  );
}
