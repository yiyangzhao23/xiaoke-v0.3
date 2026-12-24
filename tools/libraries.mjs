// Fetches the two things for a Mac that are not built from this source, checks them,
// and puts them into bin/libraries, where the program looks for them:
//   the libraries that hear (sherpa-onnx), and the program that moves the mouse (Cua
//   Driver).
//
//   npm run libraries
//
// What is there already is left alone. Behind a proxy, set HTTPS_PROXY.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { readFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const github = "https://github.com";
const hears = `${github}/k2-fsa/sherpa-onnx/releases/download/v2.0.4/sherpa-onnx-v2.0.4`;
const moves = `${github}/trycua/cua/releases/download/cua-driver-rs-v0.82.1/cua-driver-rs-0.82.1`;
const dylibs = ["libonnxruntime.dylib", "libsherpa-onnx-c-api.dylib"];
// For each kind of Mac: where it is, its SHA-256, and what is taken out of it.
const wanted = {
  arm64: [
    {
      url: `${hears}-osx-arm64-shared-no-tts-lib.tar.bz2`,
      sha: "2862e2cbd00c5a94e1a939b48f56b9d15f3a7361535e63deb92937d1928539b5",
      take: dylibs.map((name) => join("lib", name)),
    },
    {
      url: `${moves}-darwin-arm64-cli.tar.gz`,
      sha: "63a4afb90101d079c71e90aa11a9eeedb7f85452e2d6b4f87e9c221575165beb",
      take: ["CuaDriver.app"],
    },
  ],
  x64: [
    {
      url: `${hears}-osx-x64-shared-no-tts-lib.tar.bz2`,
      sha: "103ce1db60b4e30a4b2c52a9c852f8fb3c3376ebe808eff69f6063cd2bc377a4",
      take: dylibs.map((name) => join("lib", name)),
    },
    {
      url: `${moves}-darwin-x86_64-cli.tar.gz`,
      sha: "9d87331f74b0a619d02cda730b626eb2c2b9f19a9f8cad8b2a60bcf508acdd62",
      take: ["CuaDriver.app"],
    },
  ],
};

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const target = join(root, "bin", "libraries");
const named = (path) => path.split("/").at(-1);

function bring({ url, sha, take }, folder) {
  const file = join(folder, named(url));
  console.log(`正在下载 ${named(url)}`);
  execFileSync("curl", ["-fL", "--retry", "3", "-#", "-o", file, url], {
    stdio: "inherit",
  });
  const got = createHash("sha256").update(readFileSync(file)).digest("hex");
  if (got !== sha) throw new Error(`${named(url)} 和预期的不一样，没有使用。`);
  const out = join(folder, "out");
  mkdirSync(out);
  execFileSync("tar", ["-xf", file, "-C", out]);
  const [inside] = readdirSync(out);
  for (const path of take)
    cpSync(join(out, inside, path), join(target, named(path)), {
      recursive: true,
      verbatimSymlinks: true,
    });
}

if (process.platform !== "darwin") {
  console.log("只为 Mac 准备了下载。别的系统见 README 的“别的系统”。");
  process.exit(0);
}
mkdirSync(target, { recursive: true });
for (const part of wanted[process.arch]) {
  if (part.take.every((path) => existsSync(join(target, named(path)))))
    continue;
  const folder = mkdtempSync(join(root, "bin", "fetching-"));
  try {
    bring(part, folder);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
console.log("听写和鼠标要用的东西都在 bin/libraries 里了。");
