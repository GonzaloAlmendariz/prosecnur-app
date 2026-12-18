import { beforeEach, describe, expect, test } from "vitest";
import {
  coerceListasOrdinales,
  coerceOrdenCategorias,
  coerceOrdenTablas,
  DEFAULT_CONFIG,
  normalizeAnaliticaConfig,
  useAnaliticaStore,
  type AnaliticaConfig,
} from "./store";

function resetStore() {
  useAnaliticaStore.setState({ config: DEFAULT_CONFIG, hydrated: false, dirty: false });
}

describe("orden_categorias — setters del store", () => {
  beforeEach(resetStore);

  test("setOrdenCategorias guarda la secuencia y marca dirty", () => {
    useAnaliticaStore.getState().setOrdenCategorias("satisfaccion", ["3", "2", "1"]);
    const s = useAnaliticaStore.getState();
    expect(s.dirty).toBe(true);
    expect(s.config.orden_categorias.satisfaccion).toEqual(["3", "2", "1"]);
  });

  test("setOrdenCategorias con array vacío borra la entrada (restaura instrumento)", () => {
    const st = useAnaliticaStore.getState();
    st.setOrdenCategorias("acuerdo", ["1", "2", "3"]);
    expect(useAnaliticaStore.getState().config.orden_categorias.acuerdo).toBeDefined();

    useAnaliticaStore.getState().setOrdenCategorias("acuerdo", []);
    expect("acuerdo" in useAnaliticaStore.getState().config.orden_categorias).toBe(false);
  });

  test("setOrdenCategorias ignora list_name vacío", () => {
    resetStore();
    useAnaliticaStore.getState().setOrdenCategorias("  ", ["1"]);
    expect(useAnaliticaStore.getState().config.orden_categorias).toEqual({});
    expect(useAnaliticaStore.getState().dirty).toBe(false);
  });

  test("clearOrdenCategorias borra la entrada y marca dirty", () => {
    const st = useAnaliticaStore.getState();
    st.setOrdenCategorias("canales", ["1", "2"]);
    useAnaliticaStore.setState({ dirty: false });

    useAnaliticaStore.getState().clearOrdenCategorias("canales");
    const s = useAnaliticaStore.getState();
    expect("canales" in s.config.orden_categorias).toBe(false);
    expect(s.dirty).toBe(true);
  });

  test("clearOrdenCategorias sobre entrada ausente es no-op (no marca dirty)", () => {
    resetStore();
    useAnaliticaStore.getState().clearOrdenCategorias("inexistente");
    expect(useAnaliticaStore.getState().dirty).toBe(false);
  });

  test("no muta el objeto orden_categorias previo (inmutabilidad)", () => {
    const st = useAnaliticaStore.getState();
    st.setOrdenCategorias("a", ["1"]);
    const primero = useAnaliticaStore.getState().config.orden_categorias;
    useAnaliticaStore.getState().setOrdenCategorias("b", ["2"]);
    const segundo = useAnaliticaStore.getState().config.orden_categorias;
    expect(primero).not.toBe(segundo);
    expect(primero).toEqual({ a: ["1"] });
  });
});

describe("orden_categorias — coerción y migración v3→v4", () => {
  test("coerceOrdenCategorias descarta valores no-array y stringifica códigos", () => {
    const raw = {
      buena: [1, "2", 3],
      mala: "no soy array",
      vacia: [],
      nula: null,
    } as unknown;
    expect(coerceOrdenCategorias(raw)).toEqual({ buena: ["1", "2", "3"], vacia: [] });
  });

  test("coerceOrdenCategorias tolera entradas no-objeto", () => {
    expect(coerceOrdenCategorias(undefined)).toEqual({});
    expect(coerceOrdenCategorias(null)).toEqual({});
    expect(coerceOrdenCategorias(["a", "b"])).toEqual({});
    expect(coerceOrdenCategorias("texto")).toEqual({});
  });

  test("normalizeAnaliticaConfig rellena orden_categorias/listas_ordinales {} en config vieja y bumpea a la versión actual", () => {
    const legacy = {
      ...DEFAULT_CONFIG,
      version: 3,
    } as unknown as AnaliticaConfig;
    // Simula un proyecto previo sin las claves nuevas.
    delete (legacy as Partial<AnaliticaConfig>).orden_categorias;
    delete (legacy as Partial<AnaliticaConfig>).listas_ordinales;

    const migrado = normalizeAnaliticaConfig(legacy);
    expect(migrado.version).toBe(6);
    expect(migrado.orden_categorias).toEqual({});
    expect(migrado.listas_ordinales).toEqual({});
  });

  test("normalizeAnaliticaConfig preserva y sanea orden_categorias existente", () => {
    const config = {
      ...DEFAULT_CONFIG,
      version: 4,
      orden_categorias: { satisfaccion: ["4", "3", "2", "1"], sucia: "x" },
    } as unknown as AnaliticaConfig;

    const out = normalizeAnaliticaConfig(config);
    expect(out.orden_categorias).toEqual({ satisfaccion: ["4", "3", "2", "1"] });
  });

  test("hydrate corre normalize y deja el override disponible sin dirty", () => {
    resetStore();
    const config = {
      ...DEFAULT_CONFIG,
      version: 3,
      orden_categorias: { acuerdo: ["3", "2", "1"] },
    } as unknown as AnaliticaConfig;

    useAnaliticaStore.getState().hydrate(config);
    const s = useAnaliticaStore.getState();
    expect(s.dirty).toBe(false);
    expect(s.hydrated).toBe(true);
    expect(s.config.version).toBe(6);
    expect(s.config.orden_categorias.acuerdo).toEqual(["3", "2", "1"]);
  });
});

describe("listas_ordinales — setters del store", () => {
  beforeEach(resetStore);

  test("setListaOrdinal fija el override explícito y marca dirty", () => {
    useAnaliticaStore.getState().setListaOrdinal("satisfaccion", true);
    const s = useAnaliticaStore.getState();
    expect(s.dirty).toBe(true);
    expect(s.config.listas_ordinales.satisfaccion).toBe(true);
  });

  test("setListaOrdinal admite false explícito (distinto de ausente)", () => {
    useAnaliticaStore.getState().setListaOrdinal("distrito", false);
    const ls = useAnaliticaStore.getState().config.listas_ordinales;
    expect("distrito" in ls).toBe(true);
    expect(ls.distrito).toBe(false);
  });

  test("setListaOrdinal ignora list_name vacío", () => {
    resetStore();
    useAnaliticaStore.getState().setListaOrdinal("  ", true);
    expect(useAnaliticaStore.getState().config.listas_ordinales).toEqual({});
    expect(useAnaliticaStore.getState().dirty).toBe(false);
  });

  test("clearListaOrdinal borra la clave (vuelve a auto) y marca dirty", () => {
    const st = useAnaliticaStore.getState();
    st.setListaOrdinal("canales", false);
    useAnaliticaStore.setState({ dirty: false });

    useAnaliticaStore.getState().clearListaOrdinal("canales");
    const s = useAnaliticaStore.getState();
    expect("canales" in s.config.listas_ordinales).toBe(false);
    expect(s.dirty).toBe(true);
  });

  test("clearListaOrdinal sobre clave ausente es no-op (no marca dirty)", () => {
    resetStore();
    useAnaliticaStore.getState().clearListaOrdinal("inexistente");
    expect(useAnaliticaStore.getState().dirty).toBe(false);
  });
});

describe("coerción de listas_ordinales y orden de tablas", () => {
  test("coerceListasOrdinales conserva solo booleans estrictos", () => {
    const raw = { a: true, b: false, c: "true", d: 1, e: null } as unknown;
    expect(coerceListasOrdinales(raw)).toEqual({ a: true, b: false });
  });

  test("coerceListasOrdinales tolera entradas no-objeto", () => {
    expect(coerceListasOrdinales(undefined)).toEqual({});
    expect(coerceListasOrdinales(null)).toEqual({});
    expect(coerceListasOrdinales(["x"])).toEqual({});
  });

  test("coerceOrdenTablas acepta desc/asc/original y cae a desc", () => {
    expect(coerceOrdenTablas("desc", 6)).toBe("desc");
    expect(coerceOrdenTablas("asc", 6)).toBe("asc");
    expect(coerceOrdenTablas("original", 6)).toBe("original");
    expect(coerceOrdenTablas("basura", 6)).toBe("desc");
    expect(coerceOrdenTablas(undefined, 6)).toBe("desc");
  });

  test("coerceOrdenTablas lee el \"original\" de una config anterior a la v6 como desc", () => {
    // Hasta la v5 "original" era el default de fábrica guardado con el proyecto, no una elección.
    expect(coerceOrdenTablas("original", 5)).toBe("desc");
    expect(coerceOrdenTablas("original", undefined)).toBe("desc");
    expect(coerceOrdenTablas("asc", 5)).toBe("asc");
  });

  test("normalizeAnaliticaConfig migra el orden de tablas de una config v5 y respeta el de una v6", () => {
    const v5 = {
      ...DEFAULT_CONFIG,
      version: 5,
      frecuencias: { ...DEFAULT_CONFIG.frecuencias, orden: "original" },
      cruces: { ...DEFAULT_CONFIG.cruces, orden: "original" },
    } as unknown as AnaliticaConfig;
    const migrado = normalizeAnaliticaConfig(v5);
    expect(migrado.frecuencias.orden).toBe("desc");
    expect(migrado.cruces.orden).toBe("desc");

    const v6 = { ...v5, version: 6 } as unknown as AnaliticaConfig;
    const elegido = normalizeAnaliticaConfig(v6);
    expect(elegido.frecuencias.orden).toBe("original");
    expect(elegido.cruces.orden).toBe("original");
  });

  test("el default de fábrica ordena las tablas de mayor a menor", () => {
    expect(DEFAULT_CONFIG.frecuencias.orden).toBe("desc");
    expect(DEFAULT_CONFIG.cruces.orden).toBe("desc");
  });

  test("normalizeAnaliticaConfig rellena cruces.orden default y sanea listas_ordinales", () => {
    const config = {
      ...DEFAULT_CONFIG,
      version: 4,
      listas_ordinales: { satisfaccion: true, sucia: "x" },
      cruces: { ...DEFAULT_CONFIG.cruces, orden: "zzz" },
    } as unknown as AnaliticaConfig;

    const out = normalizeAnaliticaConfig(config);
    expect(out.listas_ordinales).toEqual({ satisfaccion: true });
    expect(out.cruces.orden).toBe("desc");
  });
});

describe("señal de error de guardado", () => {
  beforeEach(() => useAnaliticaStore.setState({ errorGuardado: null, reintentosGuardado: 0 }));

  test("se deja con su causa y reintentar la limpia y cuenta el pedido", () => {
    useAnaliticaStore.getState().setErrorGuardado("Sin conexión con el backend.");
    expect(useAnaliticaStore.getState().errorGuardado).toBe("Sin conexión con el backend.");
    useAnaliticaStore.getState().reintentarGuardado();
    expect(useAnaliticaStore.getState().errorGuardado).toBeNull();
    expect(useAnaliticaStore.getState().reintentosGuardado).toBe(1);
  });

  test("rehidratar limpia el error: al cambiar de base no queda nada por guardar", () => {
    useAnaliticaStore.getState().setErrorGuardado("Sin conexión con el backend.");
    useAnaliticaStore.getState().hydrate(useAnaliticaStore.getState().config);
    expect(useAnaliticaStore.getState().errorGuardado).toBeNull();
    expect(useAnaliticaStore.getState().dirty).toBe(false);
  });
});
