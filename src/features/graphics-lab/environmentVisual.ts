import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type DirectionalLight,
  type FogExp2,
  type HemisphereLight,
  type Scene,
  type WebGLRenderer
} from 'three'
import type { EnvironmentSnapshot } from './environment'
import type { LabWorld } from './world'
import { summerOutdoorEnvironment } from './summerNature'

// Original procedural atmosphere, MIT. One sky draw, one bounded rain draw,
// at most two local lights; no per-lamp shadow maps or postprocessing.
export function createEnvironmentVisual(
  scene: Scene,
  renderer: WebGLRenderer,
  sun: DirectionalLight,
  hemi: HemisphereLight,
  world: Pick<LabWorld, 'lamps' | 'materials'>,
  summer = false
) {
  const uniforms = {
    zenith: { value: new Color() },
    horizon: { value: new Color() },
    sunDirection: { value: new Vector3() },
    daylight: { value: 1 },
    cloud: { value: 0 },
    phase: { value: 0 }
  }
  const skyMaterial = new ShaderMaterial({
    uniforms,
    side: BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 direction;
      void main(){ direction=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec3 direction;
      uniform vec3 zenith,horizon,sunDirection;
      uniform float daylight,cloud,phase;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 d=normalize(direction); float height=max(0.0,d.y);
        vec3 col=mix(horizon,zenith,pow(height,0.55));
        vec2 uv=d.xz/(height+0.18);
        float clouds=noise(uv*1.4+vec2(phase*0.003,0.0))*0.65+noise(uv*3.3)*0.35;
        float cover=smoothstep(0.70-cloud*0.55,0.90-cloud*0.45,clouds)*smoothstep(0.0,0.18,height);
        col=mix(col,mix(vec3(0.018,0.026,0.04),vec3(0.37,0.41,0.45),daylight),cover*cloud);
        float disc=pow(max(0.0,dot(d,normalize(sunDirection))),1600.0);
        float glow=pow(max(0.0,dot(d,normalize(sunDirection))),45.0);
        col+=vec3(1.0,0.55,0.19)*(disc*3.0+glow*0.12)*daylight*(1.0-cloud*0.95);
        float stars=step(0.9985,hash(floor(uv*180.0)))*smoothstep(0.06,0.3,height);
        col+=vec3(stars*(1.0-daylight)*(1.0-cloud)*0.65);
        gl_FragColor=vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const sky = new Mesh(new SphereGeometry(500, 24, 12), skyMaterial)
  sky.name = 'Living City / céu original simulado'
  sky.frustumCulled = false
  const positions = new Float32Array(512 * 6),
    seeds = new Float32Array(512 * 3)
  let seed = 39
  for (let i = 0; i < seeds.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    seeds[i] = seed / 4294967296
  }
  const geometry = new BufferGeometry(),
    attribute = new BufferAttribute(positions, 3)
  attribute.setUsage(DynamicDrawUsage)
  geometry.setAttribute('position', attribute)
  const rainMaterial = new LineBasicMaterial({
    color: '#b8cbd7',
    transparent: true,
    opacity: 0,
    depthWrite: false
  })
  const rain = new LineSegments(geometry, rainMaterial)
  rain.name = 'Living City / chuva local limitada'
  rain.frustumCulled = false
  const lights = [
    new PointLight('#ffd49a', 0, 20, 2),
    new PointLight('#ffd49a', 0, 20, 2)
  ]
  lights.forEach((light) => {
    light.castShadow = false
    light.name = 'Living City / poste sem sombra'
  })
  scene.add(sky, rain, ...lights)
  const outdoor = summer ? summerOutdoorEnvironment() : null
  if (outdoor) scene.environment = outdoor
  sun.shadow.autoUpdate = false
  const dayZenith = new Color(summer ? '#589bc8' : '#4d8fb8'),
    nightZenith = new Color('#070e22'),
    dayHorizon = new Color(summer ? '#d9e7e5' : '#c7d8dc'),
    nightHorizon = new Color('#17243a'),
    dusk = new Color('#e09264'),
    cloudColor = new Color('#77838e'),
    hemiDay = new Color('#d6eaf6'),
    groundDay = new Color('#9e916f'),
    summerSky = new Color('#d7ebe5'),
    summerGround = new Color('#d5bc91')
  let phase = 0,
    materialTimer = 1,
    selectionTimer = 1,
    disposed = false
  const chosen: { x: number; y: number; z: number }[] = []
  let drops = 0,
    localLights = 0
  return {
    snapshot: () => ({
      drops,
      localLights,
      particleBytes: positions.byteLength + seeds.byteLength
    }),
    update(
      e: EnvironmentSnapshot,
      player: { x: number; y: number; z: number },
      profile: 'low' | 'balanced' | 'high',
      delta: number
    ) {
      if (disposed) return
      const dt =
        Number.isFinite(delta) && delta > 0 && delta <= 0.25 ? delta : 0
      phase = (phase + dt) % 10000
      const angle = ((e.hour - 6) / 12) * Math.PI,
        elevation = Math.sin(angle),
        night = 1 - e.daylight,
        twilight =
          (1 - Math.min(1, Math.abs(elevation) / 0.4)) *
          Math.min(1, e.daylight * 5)
      uniforms.sunDirection.value
        .set(Math.cos(angle), elevation * 0.9, -elevation * 0.35)
        .normalize()
      uniforms.zenith.value
        .copy(nightZenith)
        .lerp(dayZenith, e.daylight)
        .lerp(cloudColor, e.cloud * 0.55 * e.daylight)
      uniforms.horizon.value
        .copy(nightHorizon)
        .lerp(dayHorizon, e.daylight)
        .lerp(dusk, twilight * (1 - e.cloud))
        .lerp(cloudColor, e.cloud * 0.5 * e.daylight)
      uniforms.daylight.value = e.daylight
      uniforms.cloud.value = e.cloud
      uniforms.phase.value = phase
      sky.position.set(player.x, player.y, player.z)
      const fog = scene.fog as FogExp2
      fog.color.copy(uniforms.horizon.value)
      fog.density =
        0.0017 + e.cloud * 0.0015 + e.rain * 0.005 + night * 0.001
      scene.background = fog.color
      sun.color.set('#fff3dc').lerp(dusk, twilight * 0.75)
      sun.intensity =
        3.4 *
        e.daylight *
        (1 - e.cloud * 0.65) *
        Math.min(1, Math.max(0, elevation) * 10)
      sun.position
        .set(player.x, player.y, player.z)
        .addScaledVector(uniforms.sunDirection.value, 140)
      sun.target.position.set(player.x, player.y, player.z)
      sun.shadow.needsUpdate = elevation > 0.03
      hemi.color.set('#8faacb').lerp(hemiDay, e.daylight)
      hemi.groundColor.set('#34425a').lerp(groundDay, e.daylight)
      hemi.intensity = 0.95 + e.daylight * 1.25 * (1 - e.cloud * 0.25)
      renderer.toneMappingExposure = 1.02 + night * 0.15
      if (summer) {
        sun.color.set('#ffe4b7').lerp(dusk, twilight * 0.75)
        sun.intensity *= 0.88
        hemi.color.lerp(summerSky, e.daylight * 0.5)
        hemi.groundColor.lerp(summerGround, e.daylight * 0.65)
        hemi.intensity *= 0.90
        scene.environmentIntensity = 0.06 + e.daylight * (0.48 - e.cloud * 0.18)
        renderer.toneMappingExposure *= 1 + e.daylight * 0.02
        fog.density *= 2.2
      }
      localLights = profile === 'low' ? 0 : profile === 'high' ? 2 : 1
      selectionTimer += dt
      if (selectionTimer >= 0.5) {
        selectionTimer = 0
        chosen.length = 0
        chosen.push(
          ...world.lamps
            .filter((p) => Math.hypot(p.x - player.x, p.z - player.z) < 32)
            .sort(
              (a, b) =>
                Math.hypot(a.x - player.x, a.z - player.z) -
                Math.hypot(b.x - player.x, b.z - player.z)
            )
            .slice(0, 2)
        )
      }
      lights.forEach((light, i) => {
        light.visible = i < localLights
        const p = chosen[i]
        const relocate =
          p &&
          Math.hypot(light.position.x - p.x, light.position.z - p.z) > 0.1
        const target = p && !relocate && i < localLights ? night * 160 : 0
        light.intensity +=
          (target - light.intensity) * -Math.expm1(-dt / 0.4)
        if (p && relocate && light.intensity < 0.5)
          light.position.set(p.x, p.y - 0.25, p.z)
      })
      materialTimer += dt
      if (materialTimer >= 0.1) {
        materialTimer = 0
        const wet = e.effects ? e.wetness : 0
        for (const m of [
          world.materials.asphalt,
          world.materials.paving,
          world.materials.curb,
          world.materials.glass,
          world.materials.lamp,
          ...world.materials.lodMaterials
        ]) {
          if (!(m instanceof MeshStandardMaterial)) continue
          if (m.name === 'lab/lamp') m.emissiveIntensity = night * 2.5
          else if (m.name === 'lab/glass') {
            m.emissive.set('#ffd7a1')
            m.emissiveIntensity = night * 0.12
          } else if (
            m.name === 'lab/asphalt' ||
            m.name === 'lab/paving' ||
            m.name === 'lab/curb'
          ) {
            const asphalt = m.name === 'lab/asphalt',
              curb = m.name === 'lab/curb'
            m.roughness = (asphalt ? 0.88 : curb ? 0.9 : 0.95) - wet * 0.43
            m.color
              .set(asphalt ? '#53585b' : curb ? '#c8c8bd' : '#e8e3d3')
              .multiplyScalar(1 - wet * 0.23)
          }
        }
      }
      drops =
        e.effects && e.rain > 0.002
          ? Math.round(
              (profile === 'low' ? 64 : profile === 'high' ? 512 : 256) *
                e.rain
            )
          : 0
      rain.visible = drops > 0
      rainMaterial.opacity = e.rain * 0.48
      geometry.setDrawRange(0, drops * 2)
      for (let i = 0; i < drops; i++) {
        const x = player.x + seeds[i * 3] * 30 - 15,
          z = player.z + seeds[i * 3 + 1] * 30 - 15,
          y =
            player.y +
            ((((seeds[i * 3 + 2] * 15 - phase * 18) % 15) + 15) % 15)
        const offset = i * 6
        positions[offset] = x
        positions[offset + 1] = y
        positions[offset + 2] = z
        positions[offset + 3] = x - 0.07
        positions[offset + 4] = y + 0.65
        positions[offset + 5] = z + 0.03
      }
      if (drops) attribute.needsUpdate = true
    },
    dispose() {
      if (disposed) return
      disposed = true
      sky.removeFromParent()
      rain.removeFromParent()
      lights.forEach((light) => {
        light.removeFromParent()
        light.dispose()
      })
      sky.geometry.dispose()
      skyMaterial.dispose()
      geometry.dispose()
      rainMaterial.dispose()
      if (outdoor) {
        if (scene.environment === outdoor) scene.environment = null
        outdoor.dispose()
      }
    }
  }
}
