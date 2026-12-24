// The file she comes in, looked at before anything is made of it: one binary VRM
// with everything inside. A file that names further addresses is not loaded.
type Container = {
  extensions?: Record<string, unknown>;
  images?: { uri?: unknown }[];
  buffers?: { uri?: unknown }[];
};

const most = 120 * 1024 * 1024; // bytes
const glTF = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const head = 20; // bytes before the JSON begins

/** Throws, in words for the player, if this is no VRM file of one piece. */
export function checkContainer(data: ArrayBuffer): void {
  if (data.byteLength < 28 || data.byteLength > most)
    throw new Error("请选择小于 120 MB 的 VRM 文件");
  const view = new DataView(data);
  const length = view.getUint32(12, true);
  if (
    view.getUint32(0, true) !== glTF ||
    view.getUint32(4, true) !== 2 ||
    view.getUint32(8, true) !== data.byteLength ||
    view.getUint32(16, true) !== JSON_CHUNK ||
    length > data.byteLength - head
  )
    throw new Error("文件不是有效的二进制 VRM");
  const gltf: Container = JSON.parse(
    new TextDecoder().decode(new Uint8Array(data, head, length)),
  );
  if (!(gltf.extensions?.VRM || gltf.extensions?.VRMC_vrm))
    throw new Error("文件没有 VRM 模型数据");
  for (const { uri } of [...(gltf.images ?? []), ...(gltf.buffers ?? [])])
    if (typeof uri === "string" && !uri.startsWith("data:"))
      throw new Error("请导出包含所有纹理和网格的单文件 VRM");
}
