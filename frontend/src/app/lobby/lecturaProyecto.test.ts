import { describe, expect, it } from "vitest";
import type { ProyectoAbierto } from "../../features/project/types";
import {
  lecturaDeProyecto,
  nombreDeArchivo,
  progresoDelJob,
  proyectoDesplegado,
  recienListos,
  textoEspera,
} from "./lecturaProyecto";

const T0 = 1_800_000_000_000;

function p(id: string, estado: ProyectoAbierto["estado"], extra: Partial<ProyectoAbierto> = {}): ProyectoAbierto {
  return {
    id,
    path: `/datos/${id}.pulso`,
    nombre: `Proyecto ${id}`,
    color: "marino",
    estado,
    port: estado === "abriendo" ? 0 : 8800,
    sid: estado === "abriendo" ? null : `sid-${id}`,
    alojaLobby: false,
    abiertoEn: T0,
    warmup: { jobId: null, inicioMs: null, progress: null, result: null, estimacion: null },
    error: null,
    autoEntrar: false,
    ...extra,
  };
}

describe("lectura de un proyecto abierto", () => {
  it("abriendo: sin porcentaje, reloj desde que se abrió y la fase de abrir en curso", () => {
    const l = lecturaDeProyecto(p("a", "abriendo"), T0 + 4_000);
    expect(l.porcentaje).toBe(0);
    expect(l.transcurridoMs).toBe(4_000);
    expect(l.titular).toBe("Abriendo el proyecto");
    expect(l.fases[0]).toMatchObject({ status: "running" });
  });

  it("preparando: lee el progreso crudo del job con las funciones de la pantalla de carga", () => {
    const proyecto = p("b", "preparando", {
      warmup: {
        estimacion: null,
        jobId: "j",
        inicioMs: T0 + 2_000,
        progress: { phase: "running", percent: 40, total: 10, message: "Preparando consultas de revision" },
        result: null,
      },
    });
    const l = lecturaDeProyecto(proyecto, T0 + 62_000);
    expect(l.titular).toBe("Preparando consultas de revisión");
    expect(l.porcentaje).toBe(40);
    expect(l.transcurridoMs).toBe(60_000);
    expect(l.fases.map((f) => f.label)).toEqual(["Proyecto abierto", "Datos del proyecto", "Listo para trabajar"]);
    expect(l.fases.find((f) => f.label === "Datos del proyecto")).toMatchObject({ status: "running", detail: "1:00" });
  });

  it("preparando sin progreso todavía: 1 % y el titular genérico, nunca 0 ni vacío", () => {
    const l = lecturaDeProyecto(p("c", "preparando", { warmup: { jobId: "j", inicioMs: T0, progress: null, result: null, estimacion: null } }), T0);
    expect(l.porcentaje).toBe(1);
    expect(l.titular).toBe("Preparando proyecto");
  });

  it("listo: 100 % y sus tareas del resultado", () => {
    const proyecto = p("d", "listo", {
      warmup: {
        estimacion: null,
        jobId: "j",
        inicioMs: T0,
        progress: { phase: "done", percent: 100 },
        result: { ok: true, kind: "project.warmup", mode: "full", budget_ms: 1, elapsed_ms: 1, complete: true, tasks: [{ id: "carga", module: "carga", status: "ready", elapsed_ms: 3_000, message: "Estado de carga disponible." }] },
      },
    });
    const l = lecturaDeProyecto(proyecto, T0 + 10_000);
    expect(l.porcentaje).toBe(100);
    expect(l.fases.every((f) => f.status !== "running" && f.status !== "pending")).toBe(true);
  });

  it("el progreso que no es progreso se descarta", () => {
    expect(progresoDelJob({})).toBeNull();
    expect(progresoDelJob([])).toBeNull();
    expect(progresoDelJob("x")).toBeNull();
    expect(progresoDelJob({ phase: "running" })).toEqual({ phase: "running" });
  });
});

describe("cola de abiertos", () => {
  it("se despliega el que se prepara; si ninguno, el primero que se abre", () => {
    expect(proyectoDesplegado([p("a", "listo"), p("b", "preparando"), p("c", "abriendo")])?.id).toBe("b");
    expect(proyectoDesplegado([p("a", "listo"), p("c", "abriendo")])?.id).toBe("c");
    expect(proyectoDesplegado([p("a", "listo")])).toBeNull();
  });

  it("la espera nombra al que va antes", () => {
    expect(textoEspera([p("a", "preparando"), p("b", "espera")])).toBe("En espera: empieza cuando termine Proyecto a");
    expect(textoEspera([p("b", "espera")])).toBe("En espera: empieza cuando termine el anterior");
  });

  it("el aviso sale al pasar a listo, no por estar listo, y nunca por el proyecto de esta ventana", () => {
    const antes = [p("a", "listo"), p("b", "preparando"), p("c", "preparando")];
    const ahora = [p("a", "listo"), p("b", "listo"), p("c", "listo")];
    expect(recienListos(antes, ahora, "c").map((x) => x.id)).toEqual(["b"]);
    expect(recienListos(ahora, ahora, null)).toEqual([]);
    // Uno que aparece ya listo (lista nueva) no se anuncia.
    expect(recienListos([], [p("z", "listo")], null)).toEqual([]);
  });

  it("el archivo se lee sin carpeta, también con barras de Windows", () => {
    expect(nombreDeArchivo("C:\\Pulso\\Estudio\\base.pulso")).toBe("base.pulso");
    expect(nombreDeArchivo("/a/b/c.pulso")).toBe("c.pulso");
  });
});
