import {
  BufferGeometry,
  Color,
  DataTexture,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  FloatType,
  NearestFilter,
  RGBAFormat,
  Vector3
} from 'three'

// Original MIT assets. The same leaf mesh is instanced at all crown anchors;
// there is no random work, new network request or geometry allocation per frame.
export function summerLeafCluster(detail: 'near' | 'far') {
  const count = detail === 'near' ? 144 : 56
  const position: number[] = [], normal: number[] = [], color: number[] = []
  const indices: number[] = []
  const palette = ['#315b38', '#527d42', '#749b50', '#a7bd68'].map((c) => new Color(c))
  let seed = 53017
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < count; i++) {
    // Golden-angle distribution with interior leaves and a scalloped envelope.
    const y = 1 - 2 * (i + 0.5) / count
    const a = i * 2.399963229728653 + (random() - 0.5) * 0.35
    const r = Math.sqrt(1 - y * y)
    const direction = new Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
    const radius = (0.65 + random() * 0.30) *
      (1 + 0.11 * Math.sin(a * 3 + y * 5))
    const p = direction.clone().multiplyScalar(radius)
    // Varied leaf orientation; visible leaf edges rather than sealed spheres.
    const n = direction.clone().multiplyScalar(0.65)
      .add(new Vector3((random() - 0.5) * 0.9, 0.65, (random() - 0.5) * 0.9))
      .normalize()
    const axis = new Vector3(0, 1, 0).cross(n)
    if (axis.lengthSq() < 0.01) axis.set(1, 0, 0)
    axis.normalize().applyAxisAngle(n, random() * Math.PI * 2)
    const across = new Vector3().crossVectors(n, axis).normalize()
    const length = (detail === 'near' ? 0.29 : 0.43) * (0.75 + 0.7 * random())
    const width = length * (0.43 + random() * 0.22)
    const points = [
      p.clone().addScaledVector(axis, -length),
      p.clone().addScaledVector(across, -width).addScaledVector(axis, -length * 0.12),
      p.clone().addScaledVector(axis, length).addScaledVector(n, -0.035),
      p.clone().addScaledVector(across, width).addScaledVector(axis, -length * 0.12),
      p.clone().addScaledVector(n, width * 0.20)
    ]
    const illumination = Math.max(0, Math.min(3, Math.floor((y + 1) * 1.2 + random())))
    const c = palette[illumination]
    const base = position.length / 3
    for (let j = 0; j < points.length; j++) {
      position.push(...points[j].toArray())
      normal.push(...n.toArray())
      const shade = j === 0 ? 0.76 : j === 4 ? 1.04 : 0.94
      color.push(c.r * shade, c.g * shade, c.b * shade)
    }
    for (let j = 0; j < 4; j++) indices.push(base + j, base + (j + 1) % 4, base + 4)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  return geometry
}

// Original linear-radiance outdoor environment. No photographic HDRI, external
// dependency or direct sun lobe: the animated directional light supplies sun.
// Three's standard environment prefilter is computed once per texture/session.
export function summerOutdoorEnvironment() {
  const width = 128, height = 64
  const data = new Float32Array(width * height * 4)
  const zenith = new Color('#91c4df')
  const horizon = new Color('#e9eee1')
  const earth = new Color('#9b9b70')
  const c = new Color()
  for (let y = 0; y < height; y++) {
    const elevation = Math.sin(Math.PI * ((y + 0.5) / height - 0.5))
    for (let x = 0; x < width; x++) {
      const heading = ((x + 0.5) / width) * Math.PI * 2
      const sky = elevation >= 0
      c.copy(horizon).lerp(sky ? zenith : earth, Math.pow(Math.abs(elevation), 0.55))
      const energy = sky
        ? 1.25 + 0.25 * (1 - elevation) * (0.5 + 0.5 * Math.cos(heading))
        : 0.30 + 0.18 * (1 - Math.abs(elevation))
      const i = (y * width + x) * 4
      data[i] = c.r * energy
      data[i + 1] = c.g * energy
      data[i + 2] = c.b * energy
      data[i + 3] = 1
    }
  }
  const texture = new DataTexture(data, width, height, RGBAFormat, FloatType)
  texture.mapping = EquirectangularReflectionMapping
  texture.minFilter = texture.magFilter = NearestFilter
  texture.name = 'Summer Floripa / radiância exterior autoral'
  texture.needsUpdate = true
  return texture
}
