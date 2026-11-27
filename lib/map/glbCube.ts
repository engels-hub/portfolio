import { restFaces } from './cube';

export interface FaceTexture {
  image: CanvasImageSource;
  m: [number, number, number, number, number, number];
}

const TEXTURE_SIZE = 192;

interface Gltf {
  nodes?: { mesh?: number; matrix?: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; material?: number }[] }[];
  materials?: { pbrMetallicRoughness?: { baseColorTexture?: { index: number } } }[];
  textures?: { source: number }[];
  images?: { mimeType?: string; bufferView: number }[];
  accessors: { bufferView: number; byteOffset?: number; count: number; componentType: number }[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
}

const FLOAT = 5126;

export async function loadCubeFaces(url: string): Promise<(FaceTexture | null)[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url}: ${res.status}`);
  const buf = await res.arrayBuffer();
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error(`${url} is not a .glb file`);

  let gltf: Gltf | undefined;
  let binStart = -1;
  for (let o = 12; o + 8 <= buf.byteLength; ) {
    const len = dv.getUint32(o, true);
    const type = dv.getUint32(o + 4, true);
    if (type === 0x4e4f534a) gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o + 8, len)));
    else if (type === 0x004e4942) binStart = o + 8;
    o += 8 + len;
  }
  if (!gltf || binStart < 0) throw new Error(`${url} has no embedded buffer`);
  const g = gltf;

  function readFloats(accessorIdx: number, width: number): number[][] {
    const acc = g.accessors[accessorIdx];
    if (acc.componentType !== FLOAT) throw new Error('Only float accessors are supported');
    const view = g.bufferViews[acc.bufferView];
    const base = binStart + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
    const stride = view.byteStride ?? width * 4;
    const out: number[][] = [];
    for (let k = 0; k < acc.count; k++) {
      const row: number[] = [];
      for (let c = 0; c < width; c++) row.push(dv.getFloat32(base + k * stride + c * 4, true));
      out.push(row);
    }
    return out;
  }

  const node = g.nodes?.find((n) => n.mesh !== undefined);
  const mesh = g.meshes[node?.mesh ?? 0];
  const mat = node?.matrix;

  const quads = mesh.primitives.map((prim) => {
    const pos = readFloats(prim.attributes.POSITION, 3).map(([x, y, z]) =>
      mat
        ? [
            mat[0] * x + mat[4] * y + mat[8] * z + mat[12],
            mat[1] * x + mat[5] * y + mat[9] * z + mat[13],
            mat[2] * x + mat[6] * y + mat[10] * z + mat[14],
          ]
        : [x, y, z],
    );
    return { prim, pos, uv: readFloats(prim.attributes.TEXCOORD_0, 2) };
  });

  const all = quads.flatMap((q) => q.pos);
  const min = [0, 1, 2].map((a) => Math.min(...all.map((p) => p[a])));
  const max = [0, 1, 2].map((a) => Math.max(...all.map((p) => p[a])));
  const unit = (p: number[]) => {
    const n = [0, 1, 2].map((a) => (p[a] - (min[a] + max[a]) / 2) / (max[a] - min[a] || 1));
    return [-n[0], n[2], n[1]];
  };

  const rest = restFaces();
  const out: (FaceTexture | null)[] = rest.map(() => null);

  await Promise.all(
    quads.map(async ({ prim, pos, uv }) => {
      const corners = pos.map(unit);
      const uvAt = (corner: number[]) => {
        let best = 0;
        let bestD = Infinity;
        corners.forEach((c, i) => {
          const d = (c[0] - corner[0]) ** 2 + (c[1] - corner[1]) ** 2 + (c[2] - corner[2]) ** 2;
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        });
        return bestD < 0.01 ? uv[best] : null;
      };
      const face = rest.findIndex((f) => f.every((corner) => uvAt(corner)));
      if (face < 0) return;

      const textureIdx = g.materials?.[prim.material ?? -1]?.pbrMetallicRoughness?.baseColorTexture?.index;
      const img = g.images?.[g.textures?.[textureIdx ?? -1]?.source ?? -1];
      if (!img) return;
      const view = g.bufferViews[img.bufferView];
      const blob = new Blob([new Uint8Array(buf, binStart + (view.byteOffset ?? 0), view.byteLength)], {
        type: img.mimeType ?? 'image/jpeg',
      });
      const image = await createImageBitmap(blob, {
        resizeWidth: TEXTURE_SIZE,
        resizeHeight: TEXTURE_SIZE,
        resizeQuality: 'high',
      });

      const [u0, u1, u3] = [uvAt(rest[face][0])!, uvAt(rest[face][1])!, uvAt(rest[face][3])!];
      const rx = u1[0] - u0[0];
      const ry = u1[1] - u0[1];
      const dx = u3[0] - u0[0];
      const dy = u3[1] - u0[1];
      const det = rx * dy - dx * ry;
      if (Math.abs(det) < 1e-9) return;
      const a = dy / det;
      const b = -ry / det;
      const c = -dx / det;
      const d = rx / det;
      out[face] = { image, m: [a, b, c, d, -(a * u0[0] + c * u0[1]), -(b * u0[0] + d * u0[1])] };
    }),
  );

  return out;
}
