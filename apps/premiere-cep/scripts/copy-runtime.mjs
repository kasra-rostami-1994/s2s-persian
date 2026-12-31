import { cp, mkdir, rm } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const dist = new URL("../dist/", import.meta.url);

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

for (const entry of ["index.html", "CSXS", "jsx"]) {
  await cp(new URL(entry, root), new URL(entry, dist), { recursive: true });
}

console.log("Premiere CEP extension assembled in apps/premiere-cep/dist/");
