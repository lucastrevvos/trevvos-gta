import {
  Box3,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  RGBADepthPacking,
  Vector3,
  type WebGLProgramParametersWithUniforms
} from 'three'

// Stable world-space stipple, complementary high/low masks. No temporal noise.
function fadeShader(
  material: Material,
  uniform: { value: number },
  low: boolean
) {
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.worldLod = uniform
    shader.vertexShader = 'varying vec3 vWorldLod;\n' + shader.vertexShader
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      #include <project_vertex>
      vec4 lodPoint = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        lodPoint = instanceMatrix * lodPoint;
      #endif
      vWorldLod = (modelMatrix * lodPoint).xyz;
    `
    )
    shader.fragmentShader =
      'uniform float worldLod;\nvarying vec3 vWorldLod;\n' +
      shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <alphatest_fragment>',
      `
      #include <alphatest_fragment>
      if (worldLod < 0.99999) {
        float lodNoise = fract(sin(dot(floor(vWorldLod * 100.0), vec3(12.9898,78.233,37.719))) * 43758.5453);
        if (${low ? 'lodNoise < 1.0-worldLod' : 'lodNoise >= worldLod'}) discard;
      }
    `
    )
  }
  material.customProgramCacheKey = () => `trevvos-lod-1-${material.type}-${low}`
}

export class WorldLod {
  readonly materials = new Set<Material>()
  private readonly lastPosition = new Vector3(Infinity, Infinity, Infinity)
  private lastView = ''
  private stable = false
  private readonly nodes: {
    high: Object3D
    low: Object3D | null
    box: Box3
    radius: number
    pixels: number
    minimum: number
    blend: number
    far: boolean
    uniforms: [{ value: number }, { value: number }]
    bindings: {
      mesh: Mesh
      source: MeshStandardMaterial
      fade: MeshStandardMaterial
      depth: MeshDepthMaterial
      originalDepth: Material | undefined
    }[]
    transitioning: boolean
  }[] = []
  add(
    high: Object3D,
    low: Object3D | null,
    radius: number,
    pixels: number,
    minimum: number,
    protectedNear = false
  ) {
    if (protectedNear) {
      if (low) low.visible = false
      return
    }
    high.updateWorldMatrix(true, true)
    const uniforms: [{ value: number }, { value: number }] = [
      { value: 1 },
      { value: 0 }
    ]
    const bindings: (typeof this.nodes)[number]['bindings'] = []
    for (const [index, root] of [high, low].entries())
      root?.traverse((object) => {
        if (!(object instanceof Mesh)) return
        const original = object.material
        if (!(original instanceof MeshStandardMaterial)) return
        const material = original.clone()
        fadeShader(material, uniforms[index], index === 1)
        this.materials.add(material)
        const depth = new MeshDepthMaterial({
          depthPacking: RGBADepthPacking,
          map: original.map,
          alphaMap: original.alphaMap,
          alphaTest: original.alphaTest,
          side: original.side
        })
        fadeShader(depth, uniforms[index], index === 1)
        this.materials.add(depth)
        bindings.push({
          mesh: object,
          source: original,
          fade: material,
          depth,
          originalDepth: object.customDepthMaterial
        })
      })
    if (low) low.visible = false
    this.stable = false
    this.nodes.push({
      high,
      low,
      box: new Box3().setFromObject(high),
      radius,
      pixels,
      minimum,
      blend: 0,
      far: false,
      uniforms,
      bindings,
      transitioning: false
    })
  }
  update(
    camera: PerspectiveCamera,
    height: number,
    profile: 'balanced' | 'low' | 'high',
    delta: number
  ) {
    const view = `${profile}/${height}/${camera.zoom}/${camera.fov}`
    if (
      this.stable &&
      this.lastView === view &&
      camera.position.distanceToSquared(this.lastPosition) < 1e-10
    )
      return
    this.lastView = view
    this.lastPosition.copy(camera.position)
    this.stable = true
    const quality = profile === 'low' ? 1.25 : profile === 'high' ? 0.75 : 1
    const projection =
      (height * camera.zoom) / Math.tan((camera.fov * Math.PI) / 360)
    const alpha = -Math.expm1(-Math.max(0, Math.min(0.25, delta)) / 0.12)
    for (const node of this.nodes) {
      const distance = Math.max(0.01, node.box.distanceToPoint(camera.position))
      const pixels = (node.radius * projection) / distance
      if (
        distance < node.minimum * 0.9 ||
        pixels > node.pixels * quality * 1.15
      )
        node.far = false
      else if (distance > node.minimum && pixels < node.pixels * quality * 0.85)
        node.far = true
      const target = node.far ? 1 : 0
      node.blend += (target - node.blend) * alpha
      if (Math.abs(node.blend - target) < 0.001) node.blend = target
      if (node.blend !== target) this.stable = false
      node.uniforms[0].value = 1 - node.blend
      node.uniforms[1].value = node.blend
      const transitioning = node.blend > 0 && node.blend < 1
      if (transitioning !== node.transitioning) {
        for (const binding of node.bindings) {
          binding.mesh.material = transitioning ? binding.fade : binding.source
          binding.mesh.customDepthMaterial = transitioning
            ? binding.depth
            : binding.originalDepth
        }
        node.transitioning = transitioning
      }
      node.high.visible = node.blend < 1
      if (node.low) node.low.visible = node.blend > 0
    }
  }
  release(root: Object3D) {
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      let object: Object3D | null = this.nodes[i].high
      while (object && object !== root) object = object.parent
      if (!object) continue
      for (const binding of this.nodes[i].bindings) {
        binding.mesh.material = binding.source
        binding.mesh.customDepthMaterial = binding.originalDepth
        for (const material of [binding.fade, binding.depth])
          if (this.materials.delete(material)) material.dispose()
      }
      this.nodes.splice(i, 1)
    }
  }
  stats() {
    return {
      lodNodes: this.nodes.length,
      far: this.nodes.filter((n) => n.blend === 1).length,
      transitions: this.nodes.filter((n) => n.blend > 0 && n.blend < 1).length
    }
  }
}

// Copy existing triangles by cell; preserve normals/UVs, including triangles
// straddling cell edges. Mesh bounds enclose real vertices, never just the cell.
export function partitionPavement(
  parts: BufferGeometry[],
  material: MeshStandardMaterial,
  root: Group,
  size = 64
) {
  const cells = new Map<string, Map<string, number[]>>()
  for (const source of parts) {
    const flat = source.index ? source.toNonIndexed() : source
    const position = flat.getAttribute('position')
    for (let i = 0; i < position.count; i += 3) {
      const x =
        (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3
      const z =
        (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3
      const key = `${Math.floor(x / size)},${Math.floor(z / size)}`
      let cell = cells.get(key)
      if (!cell) {
        cell = new Map()
        cells.set(key, cell)
      }
      for (const [name, attribute] of Object.entries(flat.attributes)) {
        const values = cell.get(name) ?? []
        for (let vertex = i; vertex < i + 3; vertex++)
          for (let component = 0; component < attribute.itemSize; component++)
            values.push(attribute.getComponent(vertex, component))
        cell.set(name, values)
      }
    }
    if (flat !== source) flat.dispose()
  }
  const attributes = parts[0]?.attributes
  for (const [key, cell] of cells) {
    const geometry = new BufferGeometry()
    for (const [name, values] of cell)
      geometry.setAttribute(
        name,
        new Float32BufferAttribute(values, attributes[name].itemSize)
      )
    geometry.computeBoundingSphere()
    const mesh = new Mesh(geometry, material)
    mesh.name = `Pavimento / célula ${key}`
    mesh.receiveShadow = true
    root.add(mesh)
  }
  for (const part of parts) part.dispose()
}

export function partitionInstances(
  objects: Object3D[],
  base: BufferGeometry,
  low: BufferGeometry | null,
  material: MeshStandardMaterial,
  root: Group,
  lod: WorldLod,
  shadow: boolean,
  color: (mesh: InstancedMesh, index: number, original: number) => void
) {
  const cells = new Map<string, { object: Object3D; index: number }[]>()
  const locations: {
    mesh: InstancedMesh
    low: InstancedMesh | null
    index: number
  }[] = []
  const meshes: InstancedMesh[] = []
  objects.forEach((object, index) => {
    const key = `${Math.floor(object.position.x / 64)},${Math.floor(object.position.z / 64)},${Boolean(object.userData.landmark)}`
    const cell = cells.get(key) ?? []
    cell.push({ object, index })
    cells.set(key, cell)
  })
  if (!objects.length) {
    base.dispose()
    low?.dispose()
  }
  for (const [key, cell] of cells) {
    const high = new InstancedMesh(base, material, cell.length)
    const far = low ? new InstancedMesh(low, material, cell.length) : null
    for (const mesh of [high, far])
      if (mesh) {
        mesh.name = `Instâncias / célula ${key}`
        mesh.castShadow = shadow
        mesh.receiveShadow = true
        cell.forEach(({ object, index }, local) => {
          object.updateMatrix()
          mesh.setMatrixAt(local, object.matrix)
          color(mesh, local, index)
        })
        mesh.computeBoundingSphere()
        root.add(mesh)
        meshes.push(mesh)
      }
    cell.forEach(({ index }, local) => {
      locations[index] = { mesh: high, low: far, index: local }
    })
    lod.add(
      high,
      far,
      shadow ? 2.5 : 1,
      shadow ? 28 : 12,
      shadow ? 90 : 70,
      Boolean(cell[0].object.userData.landmark) || !low
    )
  }
  return {
    setMatrixAt(index: number, matrix: Matrix4) {
      const location = locations[index]
      location.mesh.setMatrixAt(location.index, matrix)
      location.low?.setMatrixAt(location.index, matrix)
    },
    markUpdated() {
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true
    }
  }
}
