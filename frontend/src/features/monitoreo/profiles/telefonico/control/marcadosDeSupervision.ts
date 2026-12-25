/**
 * Casos marcados para supervisar (decisión de Gonzalo, 2026-11-17): el
 * analista los va guardando desde la ficha de Respuestas o de Discrepancias
 * mientras no lanza la ronda, y la ronda siguiente los incluye. El estado vive
 * en el motor (`monitoreo_supervision_marcados`, viaja en el `.pulso`); este
 * store solo lo refleja para que Respuestas, Discrepancias y Supervisión digan
 * lo mismo.
 */
import { useEffect } from "react";
import { create } from "zustand";
import {
  apiSupervisionDesmarcar,
  apiSupervisionDesmarcarVarios,
  apiSupervisionMarcados,
  apiSupervisionMarcar,
  apiSupervisionMarcarVarios,
  type MarcadoDeSupervision,
  type SupervisadoEnRonda,
} from "../../../../../api/monitoreoTelefonico";
import { toast } from "../../../../../components/toasterStore";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { avisarConDeshacer } from "../../../../../components/avisoConDeshacer";
import { claveDeCodigo, mensajeDeError } from "./rondasModel";

export function marcadoDe(marcados: readonly MarcadoDeSupervision[], codigo: string) {
  const clave = claveDeCodigo(codigo);
  return clave ? marcados.find((marcado) => claveDeCodigo(marcado.codigo) === clave) ?? null : null;
}

/** La ronda en que ya salió el caso, o null. */
export function rondaDe(supervisados: readonly SupervisadoEnRonda[], codigo: string) {
  const clave = claveDeCodigo(codigo);
  return clave ? supervisados.find((item) => claveDeCodigo(item.codigo) === clave)?.ronda ?? null : null;
}

type EstadoDeMarcados = {
  marcados: MarcadoDeSupervision[];
  /** Casos que ya salieron en una ronda guardada, con su número. */
  supervisados: SupervisadoEnRonda[];
  cargado: boolean;
  /** Claves de los casos con una petición en curso. */
  enCurso: string[];
  error: { codigo: string; texto: string } | null;
  cargar: () => Promise<void>;
  /** Marca si no está marcado; si lo está, lo quita. */
  alternar: (codigo: string, nota?: string) => Promise<void>;
  quitar: (codigo: string) => Promise<void>;
  /** Los casos elegidos en una tabla, en un solo pedido y con un solo aviso. */
  marcarVarios: (codigos: readonly string[]) => Promise<void>;
  quitarVarios: (codigos: readonly string[]) => Promise<void>;
  /** Lo que devuelve el motor al guardar una ronda: los marcados que quedan y los ya supervisados. */
  reemplazar: (marcados: MarcadoDeSupervision[], supervisados?: SupervisadoEnRonda[]) => void;
};

const casosDe = (cantidad: number) => `${formatoConteo(cantidad)} ${cantidad === 1 ? "caso" : "casos"}`;

export const useMarcadosDeSupervisionStore = create<EstadoDeMarcados>()((set, get) => {
  const quitar = (codigo: string) => {
    const nota = marcadoDe(get().marcados, codigo)?.nota;
    return ejecutar(codigo, () => apiSupervisionDesmarcar(codigo),
      { hecho: `Caso ${codigo} fuera de la supervisión`, pedido: () => apiSupervisionMarcar({ codigo, ...(nota ? { nota } : {}) }) });
  };
  const ejecutar = async (
    codigo: string,
    pedido: () => Promise<MarcadoDeSupervision[]>,
    vuelta: { hecho: string; pedido: () => Promise<MarcadoDeSupervision[]> },
  ) => {
    const clave = claveDeCodigo(codigo);
    set((estado) => ({ enCurso: [...estado.enCurso, clave], error: null }));
    try {
      const marcados = await pedido();
      set({ marcados, cargado: true });
      avisarConDeshacer(vuelta.hecho, async () => set({ marcados: await vuelta.pedido() }));
    } catch (error) {
      set({ error: { codigo, texto: mensajeDeError(error) } });
    } finally {
      set((estado) => ({ enCurso: estado.enCurso.filter((item) => item !== clave) }));
    }
  };
  return {
    marcados: [],
    supervisados: [],
    cargado: false,
    enCurso: [],
    error: null,
    cargar: async () => {
      // Sin esto, mientras llega la respuesta se verían los marcados del proyecto anterior.
      set({ marcados: [], supervisados: [], cargado: false, error: null });
      try {
        const { marcados, supervisados } = await apiSupervisionMarcados();
        set({ marcados, supervisados, cargado: true });
      } catch (error) {
        set({ error: { codigo: "", texto: mensajeDeError(error) } });
      }
    },
    alternar: (codigo, nota) => (
      marcadoDe(get().marcados, codigo)
        ? quitar(codigo)
        : ejecutar(codigo, () => apiSupervisionMarcar({ codigo, ...(nota != null ? { nota } : {}) }),
          { hecho: `Caso ${codigo} marcado para supervisar`, pedido: () => apiSupervisionDesmarcar(codigo) })
    ),
    quitar,
    marcarVarios: async (codigos) => {
      const antes = new Set(get().marcados.map((marcado) => claveDeCodigo(marcado.codigo)));
      try {
        const { marcados, omitidos } = await apiSupervisionMarcarVarios([...codigos]);
        set({ marcados, cargado: true });
        const pedidos = new Set(codigos.map(claveDeCodigo));
        const nuevos = marcados.map((marcado) => marcado.codigo)
          .filter((codigo) => pedidos.has(claveDeCodigo(codigo)) && !antes.has(claveDeCodigo(codigo)));
        if (nuevos.length) {
          avisarConDeshacer(`${casosDe(nuevos.length)} en supervisión`, async () => set({ marcados: await apiSupervisionDesmarcarVarios(nuevos) }));
        }
        if (omitidos.length) {
          toast.error(`${casosDe(omitidos.length)} sin marcar`, { detalle: omitidos.slice(0, 3).map((item) => item.motivo).join(" ") });
        }
      } catch (error) {
        toast.error("No se marcaron los casos", { detalle: mensajeDeError(error) });
      }
    },
    quitarVarios: async (codigos) => {
      const pedidos = new Set(codigos.map(claveDeCodigo));
      const quitados = get().marcados.filter((marcado) => pedidos.has(claveDeCodigo(marcado.codigo)));
      if (!quitados.length) return;
      try {
        set({ marcados: await apiSupervisionDesmarcarVarios(quitados.map((marcado) => marcado.codigo)), cargado: true });
        avisarConDeshacer(`${casosDe(quitados.length)} fuera de la supervisión`, async () => {
          let { marcados } = await apiSupervisionMarcarVarios(quitados.map((marcado) => marcado.codigo));
          for (const { codigo, nota } of quitados) if (nota) marcados = await apiSupervisionMarcar({ codigo, nota });
          set({ marcados });
        });
      } catch (error) {
        toast.error("No se quitaron los casos", { detalle: mensajeDeError(error) });
      }
    },
    reemplazar: (marcados, supervisados) => set((estado) => ({ marcados, supervisados: supervisados ?? estado.supervisados, cargado: true })),
  };
});

/** Los marcados del proyecto abierto: se leen del motor cada vez que una vista los monta. */
export function useMarcadosDeSupervision() {
  const estado = useMarcadosDeSupervisionStore();
  const cargar = useMarcadosDeSupervisionStore((s) => s.cargar);
  useEffect(() => {
    void cargar();
  }, [cargar]);
  return estado;
}
