import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "professors-lab",
    entrypoint: "./worker.mjs",
    compatibilityDate: "2026-12-04",
    workersDev: true,
    previewUrls: false,
    observability: { enabled: false },
    env: {
      DB: bindings.d1({ id: "d799413c-9755-4df6-987b-7fac029672dc", name: "type-effectively-feedback" }),
      LAB_PASSWORD: bindings.secret(),
    },
  },
});
