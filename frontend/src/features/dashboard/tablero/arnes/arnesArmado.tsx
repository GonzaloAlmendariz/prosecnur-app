/**
 * Arnés de la vista de armado de un recorrido (solo desarrollo): monta el editor de Recorridos (`EditorRecorrido`)
 * con el tablero y el recorrido sintéticos del arnés, cifras sintéticas y sin backend, para revisar en pantalla el
 * guion, el escenario editable y el panel de la escena. Las ediciones pasan por el store del tablero como en la app
 * (con deshacer); el guardado no llega a ningún servidor (el Vite del arnés apunta su proxy a un puerto muerto).
 *
 * Se abre con `vite` en `/src/features/dashboard/tablero/arnes/armado.html`. Dirección: `?escena=<id>` (la escena
 * elegida), `?estilo=sala` (o `acento`), `?abrir=movimiento,nota` y `?cerrar=encuadre` (grupos del panel),
 * `?elegir=bloque:u~b_barras` o `?elegir=elemento:x_cifra` (lo elegido en el escenario) y `?quinto=b_mapa` (el
 * quinto bloque pedido). `window.__arnesArmado` expone `ir`, `elegir` y `abrir` para las capturas.
 */

import { StrictMode, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import "../../../../app/tokens.css";
import "../../../../app/tokens-datos.css";
import "../../../../app/movimiento.css";
import "../../../../app/tipografia.css";
import "../../../../app/theme.css";
import "../bloques/bloques.css";
import "../bloques/animacion/animacion.css";
import "../lector/publicado/tema.css";
import "../vista/laminas.css";
import "./arnes.css";
import "./arnesArmado.css";
import { GRUPOS_DEL_PANEL, laminaElegida, useRecorridosStore, type GrupoDelPanel } from "../estado/useRecorridosStore";
import { useTableroStore } from "../estado/useTableroStore";
import { ESTILOS_RECORRIDO, type EstiloRecorrido } from "../modelo/tipos";
import { copiarEscena, escenaNueva, moverEscenaA, quitarEscena } from "../recorridos/accionesDeEscenas";
import { ProveedorDeRecorridos } from "../recorridos/contextoDeRecorridos";
import { EditorRecorrido } from "../recorridos/EditorRecorrido";
import { contextoDelArmado, fuenteDelArmado, RECORRIDO_DEL_ARMADO, TABLERO_DEL_ARMADO, variablesDelArmado } from "./armadoDelArnes";

declare global {
  interface Window {
    __arnesArmado?: { listo: boolean; ir: (id: string) => void; elegir: (tipo: "bloque" | "elemento" | null, clave?: string) => void; abrir: (grupo: GrupoDelPanel, abierto: boolean) => void };
  }
}

const q = new URLSearchParams(window.location.search);
const estilo: EstiloRecorrido = (ESTILOS_RECORRIDO as readonly string[]).includes(q.get("estilo") ?? "") ? (q.get("estilo") as EstiloRecorrido) : "editorial";
const documento0 = { ...TABLERO_DEL_ARMADO, recorridos: [{ ...RECORRIDO_DEL_ARMADO, estilo }] };
useTableroStore.setState({ documento: documento0, guardado: documento0, carga: "listo", cargaDeFuente: "listo", estadoDeGuardado: "guardado" });
const VARIABLES = variablesDelArmado(documento0);
const lista = (k: string) => (q.get(k) ?? "").split(",").filter((g): g is GrupoDelPanel => (GRUPOS_DEL_PANEL as readonly string[]).includes(g));
for (const g of lista("abrir")) useRecorridosStore.getState().alternarGrupo(g, true);
for (const g of lista("cerrar")) useRecorridosStore.getState().alternarGrupo(g, false);
// Lo elegido y el quinto bloque pedidos en la dirección, sobre la escena con que se abre.
const pasoInicial = laminaElegida(documento0.recorridos[0], q.get("escena"), null);
const [tipoElegido, claveElegida] = (q.get("elegir") ?? "").split(":");
if (pasoInicial && (tipoElegido === "bloque" || tipoElegido === "elemento") && claveElegida) {
  useRecorridosStore.getState().elegirEnEscena({ paso: pasoInicial.id, tipo: tipoElegido, clave: claveElegida });
}
const quinto = q.get("quinto");
if (pasoInicial && quinto) useRecorridosStore.getState().pedirVistaGeneral({ paso: pasoInicial.id, bloque: quinto });

function ArmadoDelArnes() {
  const documento = useTableroStore((s) => s.documento) ?? documento0;
  const [foco, setFoco] = useState<string | null>(q.get("escena"));
  const recorrido = documento.recorridos[0];
  const paso = laminaElegida(recorrido, foco, null);
  const fuente = useMemo(() => fuenteDelArmado(documento, recorrido, recorrido.estilo), [documento, recorrido]);
  const contexto = useMemo(() => contextoDelArmado(documento, fuente, VARIABLES), [documento, fuente]);
  useEffect(() => {
    const t = window.setTimeout(() => {
      window.__arnesArmado = {
        listo: true,
        ir: (id) => setFoco(id),
        elegir: (tipo, clave) => {
          const actual = laminaElegida(useTableroStore.getState().documento?.recorridos[0] ?? null, foco, null);
          useRecorridosStore.getState().elegirEnEscena(tipo && clave && actual ? { paso: actual.id, tipo, clave } : null);
        },
        abrir: (grupo, abierto) => useRecorridosStore.getState().alternarGrupo(grupo, abierto),
      };
    }, 600);
    return () => window.clearTimeout(t);
  }, [foco]);
  if (!paso) return <p>El recorrido del arnés no tiene escenas.</p>;
  const indice = recorrido.pasos.indexOf(paso);
  return (
    <ProveedorDeRecorridos valor={contexto}>
      <EditorRecorrido
        recorrido={recorrido}
        paso={paso}
        fuente={fuente}
        conPestanas={false}
        alElegir={setFoco}
        alMover={(id, hacia) => moverEscenaA(recorrido.id, id, hacia)}
        alDuplicar={() => setFoco(copiarEscena(recorrido.id, paso.id) ?? paso.id)}
        alBorrar={() => setFoco(quitarEscena(recorrido.id, paso.id, indice + 1))}
        alNueva={() => setFoco(escenaNueva(recorrido.id, paso.id, () => "Titular de la escena") ?? paso.id)}
        alPresentar={() => undefined}
        alExplorar={() => undefined}
      />
    </ProveedorDeRecorridos>
  );
}

const raiz = document.getElementById("arnes");
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <MemoryRouter>
        <main className="arnes arnes-armado">
          <ArmadoDelArnes />
        </main>
      </MemoryRouter>
    </StrictMode>,
  );
}
