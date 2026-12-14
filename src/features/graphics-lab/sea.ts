import {
  Color,
  Group,
  Mesh,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { coastalShape, type CoastalDomain } from './coast'
import type { EnvironmentSnapshot } from './environment'
export function createSea(domain: CoastalDomain, originAltitude: number) {
  const root = new Group(),
    geometries = domain.water.map((poly, i) => {
      const g = coastalShape(poly)
      g.rotateX(-Math.PI / 2)
      g.translate(0, (domain.waterLevels?.[i] ?? 0) - originAltitude, 0)
      return g
    }),
    geometry = geometries.length ? mergeGeometries(geometries) : null
  geometries.forEach((g) => g.dispose())
  const uniforms = UniformsUtils.merge([
    UniformsLib.fog,
    {
      time: { value: 0 },
      day: { value: 1 },
      rain: { value: 0 },
      cloud: { value: 0 },
      amount: { value: 0.035 },
      sun: { value: new Vector3() },
      deep: { value: new Color('#164758') },
      sky: { value: new Color('#9eafbb') }
    }
  ])
  const material = new ShaderMaterial({
    fog: true,
    uniforms,
    vertexShader: `
      uniform float time,amount;
      varying vec3 worldPoint;
      #include <fog_pars_vertex>
      void main(){
        vec3 p=position;
        p.y+=amount*(sin(p.x*.32+time*.9)+sin(p.z*.23-time*.7));
        worldPoint=p;
        vec4 mvPosition=modelViewMatrix*vec4(p,1.0);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float time,day,rain,cloud,amount;
      uniform vec3 sun,deep,sky;
      varying vec3 worldPoint;
      #include <fog_pars_fragment>
      void main(){
        vec2 q=worldPoint.xz;
        float a=sin(q.x*.9+q.y*.47+time*1.3);
        float b=cos(q.y*.73-q.x*.38-time*.85);
        vec3 n=amount>0.0?normalize(vec3(a*amount*2.1,1.0,b*amount*2.1)):vec3(0.0,1.0,0.0);
        vec3 v=normalize(cameraPosition-worldPoint);
        float fresnel=pow(1.0-max(dot(v,n),0.0),3.0);
        float spec=pow(max(dot(reflect(-sun,n),v),0.0),90.0)*(1.0-cloud*.8)*day;
        vec3 color=mix(deep,sky*.65,fresnel*.65);
        color*=.93+.07*sin(q.x*.08+q.y*.11+time*.24);
        color+=vec3(1.0,.66,.31)*spec*.7;
        color=mix(color,color*.72+vec3(.018,.025,.03),rain*.45);
        gl_FragColor=vec4(color,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
  if (geometry) {
    const mesh = new Mesh(geometry, material)
    mesh.name = 'Mar · visual, sem suporte'
    mesh.frustumCulled = true
    root.add(mesh)
  }
  const dayColor = new Color('#164e5c'),
    nightColor = new Color('#061321'),
    dusk = new Color('#b57962')
  let dead = false,
    motion = true
  return {
    root,
    material,
    get motion() {
      return motion
    },
    setMotion(value: boolean) {
      motion = value
    },
    bytes: geometry
      ? Object.values(geometry.attributes).reduce(
          (n, a) => n + a.array.byteLength,
          0
        ) + (geometry.index?.array.byteLength ?? 0)
      : 0,
    update(
      e: EnvironmentSnapshot,
      dt: number,
      profile: 'low' | 'balanced' | 'high'
    ) {
      if (dead) return
      if (Number.isFinite(dt) && dt > 0 && dt <= 0.25)
        uniforms.time.value =
          (uniforms.time.value + (e.effects && motion ? dt : 0)) % 10000
      uniforms.day.value = e.daylight
      uniforms.cloud.value = e.cloud
      uniforms.rain.value = e.rain
      uniforms.amount.value =
        e.effects && motion ? (profile === 'low' ? 0.01 : 0.035) : 0
      const angle = ((e.hour - 6) / 12) * Math.PI,
        elevation = Math.sin(angle),
        twilight =
          (1 - Math.min(1, Math.abs(elevation) / 0.4)) *
          Math.min(1, e.daylight * 5)
      uniforms.sun.value
        .set(Math.cos(angle), elevation * 0.9, -elevation * 0.35)
        .normalize()
      uniforms.deep.value.copy(nightColor).lerp(dayColor, e.daylight)
      uniforms.sky.value
        .set('#829dae')
        .lerp(dusk, twilight * (1 - e.cloud))
        .multiplyScalar(0.12 + e.daylight * 0.88)
    },
    dispose() {
      if (dead) return
      dead = true
      root.clear()
      geometry?.dispose()
      material.dispose()
    }
  }
}
