import { useEffect, useRef, useState } from 'react'
import {
  mountGraphicsLab,
  type GraphicsProfile,
  type LabController,
  type LabSnapshot
} from './session'
import type { LabData } from './geography'
import { LabHud } from './LabHud'
import './graphicsLab.css'
import { REFERENCE_VIEWS } from './referenceViews'
import { EnvironmentPanel } from './EnvironmentPanel'
import { AudioPanel } from './AudioPanel'
import { PedestrianPanel } from './PedestrianPanel'

export function GraphicsLab({city=false}:{city?:boolean}={}) {
  const container = useRef<HTMLDivElement>(null),
    controller = useRef<LabController | null>(null)
  const [attempt, setAttempt] = useState(0),
    [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [data, setData] = useState<LabData | null>(null),
    [snapshot, setSnapshot] = useState<LabSnapshot | null>(null)
  const [profile, setProfile] = useState<GraphicsProfile>('balanced')
  const [sunlight, setSunlight] = useState(true)
  useEffect(() => {
    if (!container.current) return
    return mountGraphicsLab(container.current, {
      status: setStatus,
      data: setData,
      snapshot: setSnapshot,
      controller: (value) => {
        controller.current = value
      }
    },undefined,city)
  }, [attempt,city])
  function retry() {
    setStatus('loading')
    setSnapshot(null)
    setData(null)
    setProfile('balanced')
    setSunlight(true)
    setAttempt((previous) => previous + 1)
  }
  const metrics = snapshot?.metrics
  return (
    <section
      className="graphics-lab"
      aria-label="Graphics Lab em Florianópolis"
    >
      <div className="lab-canvas" ref={container} />
      <header className="lab-header">
        <p className="lab-eyebrow">{city?'Trevvos / V2.24.7':'Trevvos / Living City Lab'}</p>
        <h1>{city?'Summer Floripa · Cidade':'Centro Histórico'}</h1>
        <p>{city?'Centro Histórico e corredor Beira-Mar Norte · expansão experimental':'Florianópolis · Graphics Lab experimental'}</p>
      </header>
      <nav className="lab-navigation" aria-label="Comparar experiências">
        <a href="/">Comparar com MapLibre</a>
        {city?<a href="/praca-xv-v2/explore">Praça XV detalhada (V2)</a>:<a href="/summer-floripa">Summer Floripa · Cidade</a>}
        {city&&<><a href="/summer-floripa?district=west&amp;start=car">Oeste · iniciar no carro (catálogo preparado)</a> · <a href="/summer-floripa?district=mainland&amp;start=car">Continente · travessia integrada experimental</a> · <a href="/summer-floripa/bridge">Travessia experimental da ponte</a> · <a href="/summer-floripa?start=car">Iniciar no carro (reinicia)</a> · <a href="/summer-floripa?core=off">Comparar núcleo anterior</a></>}
        {city&&snapshot?.transport?.car&&<button type="button" disabled={status!=='ready'||snapshot.transport.mode==='bicycle'||(!snapshot.transport.car.resident)||(snapshot.transport.mode==='foot'&&snapshot.transport.car.distance>3.1)} onClick={()=>controller.current?.interactTransport?.('car')}>{snapshot.transport.mode==='car'?'Sair do carro':'Entrar no carro'}</button>}
        <button
          type="button"
          onClick={() => controller.current?.focus()}
          disabled={status !== 'ready'}
        >
          Explorar cenário
        </button>
      </nav>
      <p
        className="lab-status"
        role="status"
        aria-label="Estado do Graphics Lab"
      >
        {status === 'loading'
          ? 'Preparando geografia e materiais…'
          : status === 'ready'
            ? 'Cenário pronto · geografia real, detalhes procedurais'
            : 'Graphics Lab indisponível'}
      </p>
      {status === 'error' ? (
        <div className="lab-error" role="alert">
          <p>
            Não foi possível preparar o cenário. Verifique suporte a WebGL e
            os arquivos locais.
          </p>
          {city&&<p>Para o oeste, execute npm run city:prepare. Para o Continente, importe o ZIP auditado #129 com scripts/geography/import_mainland_artifact.py. <a href="/summer-floripa">Voltar ao catálogo anterior</a>.</p>}
          <button type="button" onClick={retry}>
            Recarregar Graphics Lab
          </button>
          <a href="/">Abrir prova de conceito</a>
        </div>
      ) : null}
      <details className="lab-settings">
        <summary>Laboratório e fontes</summary>
        {snapshot?.sea ? (
          <fieldset>
            <legend>Mar e orla</legend>
            <label>
              <input
                type="checkbox"
                checked={snapshot.sea.motion}
                onChange={(e) =>
                  controller.current?.seaMotion?.(e.target.checked)
                }
              />{' '}
              Ondulações do mar
            </label>
            <p>Sem natação. Respeite o passeio e os limites temporários.</p>
            <a href="/data/graphics-lab/coastal/LICENSE.txt">
              Fontes costeiras e licenças
            </a>
            <output aria-label="Recursos do mar">
              {snapshot.sea.bytes} bytes de geometria compartilhada
            </output>
          </fieldset>
        ) : null}
        <AudioPanel
          audio={snapshot?.audio}
          disabled={status !== 'ready'}
          onCommand={(command) => controller.current?.audio?.(command)}
        />
        <PedestrianPanel
          population={snapshot?.pedestrians}
          unavailable={snapshot?.pedestriansUnavailable ?? false}
          disabled={status !== 'ready'}
          onCommand={(command) =>
            controller.current?.pedestrians?.(command)
          }
          onRetry={() => controller.current?.retryPedestrians?.()}
        />
        <EnvironmentPanel
          environment={snapshot?.environment}
          disabled={status !== 'ready' || !snapshot?.environment}
          onCommand={(command) =>
            controller.current?.environment?.(command)
          }
        />
        <output aria-label="Velocidade em km/h">
          {((snapshot?.player.speed ?? 0) * 3.6).toFixed(1)}
        </output>
        <button
          type="button"
          disabled={status !== 'ready'||snapshot?.transport?.mode==='car'}
          onClick={() => controller.current?.interactTransport?.(city?'bicycle':undefined)}
        >
          {snapshot?.transport?.mode === 'bicycle'
            ? 'Desmontar bicicleta'
            : 'Montar bicicleta'}
        </button>
        <output aria-label="Posição da bicicleta">
          {snapshot?.transport
            ? `${snapshot.transport.parked.x.toFixed(2)} / ${snapshot.transport.parked.z.toFixed(2)}`
            : '…'}
        </output>
        <output aria-label="Fase da pedalada">
          {snapshot?.transport?.phase.toFixed(4) ?? '0'}
        </output>
        <output aria-label="Ângulo do guidão">
          {snapshot?.transport?.steering.toFixed(4) ?? '0'}
        </output>
        <p>{city?'Praça XV, Largo da Alfândega, Mercado Público e corredor até a Beira-Mar Norte. Catálogo costeiro de 22 células (30 no oeste, 38 no continente experimental), de 256 m, até seis residentes. Edificações e Figueira V2 incorporadas quando os registros OSM coincidem; pavimento regional.':'Praça XV → Largo da Alfândega → Mercado Público. Regiões locais de 256 m; entorno experimental limitado.'}</p>
        {city&&<p>Carro de 80 km/h em via, guias e terrenos abertos; água e regiões indisponíveis permanecem bloqueadas. {snapshot?.transport?.car?'Carro a '+Math.round(snapshot.transport.car.distance)+' m.':'Sem vaga experimental disponível no recorte inicial.'}</p>}
        {snapshot?.streaming ? (
          <div role="status" aria-label="Streaming geográfico">
            <p>
              <output aria-label="Regiões residentes">
                {snapshot.streaming.resident}
              </output>{' '}
              / {snapshot.streaming.maxResident} regiões residentes ·{' '}
              <output aria-label="Regiões pendentes">
                {snapshot.streaming.pending}
              </output>{' '}
              pendentes ·{' '}
              <output aria-label="Regiões descarregadas">
                {snapshot.streaming.unloaded}
              </output>{' '}
              descarregadas
            </p>
            <p>
              Recursos estimados:{' '}
              {(snapshot.streaming.bytes / 1048576).toFixed(1)} MiB (buffers
              + dados; não é VRAM). Pico: {snapshot.streaming.peak} regiões.
            </p>
            <p>
              {snapshot.streaming.states
                .map((s) => `${s.id} ${s.state} ${s.ms.toFixed(0)}ms`)
                .join(' · ')}
            </p>
            {snapshot.streaming.failed ? (
              <>
                <p>
                  Uma região falhou; sua fronteira permanece bloqueada com
                  segurança.
                </p>
                <button
                  type="button"
                  onClick={() => controller.current?.retryRegions?.()}
                >
                  Tentar regiões novamente
                </button>
              </>
            ) : null}
          </div>
        ) : (
          <p>Referência estática da Praça XV, sem streaming.</p>
        )}
        <label>
          Modo de comparação gráfica
          <select
            aria-label="Modo de comparação gráfica"
            defaultValue={
              new URLSearchParams(window.location.search).get(
                'optimization'
              ) === 'off'
                ? 'off'
                : 'on'
            }
            onChange={(event) => {
              const url = new URL(window.location.href)
              url.searchParams.set('optimization', event.target.value)
              window.location.assign(url.pathname + url.search)
            }}
          >
            <option value="on">Otimizado · LOD e consultas locais</option>
            <option value="off">
              Referência · detalhes completos e consulta exaustiva
            </option>
          </select>
        </label>
        <p>Trocar a referência reinicia a exploração no ponto escolhido.</p>
        <label>
          Personagem de comparação
          <select
            aria-label="Personagem de comparação"
            defaultValue={
              new URLSearchParams(window.location.search).get('avatar') ===
              'original'
                ? 'original'
                : 'human'
            }
            onChange={(event) => {
              const url = new URL(window.location.href)
              url.searchParams.set('avatar', event.target.value)
              window.location.assign(url.pathname + url.search)
            }}
          >
            <option value="human">Humano articulado · padrão</option>
            <option value="original">Original · referência/fallback</option>
          </select>
        </label>
        <p role="status" aria-label="Visual do personagem">
          {!snapshot
            ? 'Carregando personagem…'
            : snapshot.avatar.kind === 'human'
              ? 'Humano articulado · tevy CC0'
              : snapshot.avatar.fallback
                ? 'Modelo humano indisponível · original como fallback'
                : 'Personagem original · MIT'}
        </p>
        {snapshot?.avatar.fallback ? (
          <button type="button" onClick={retry}>
            Tentar modelo humano novamente
          </button>
        ) : null}
        <p>
          <a href="/models/human/LICENSE.txt">
            Personagem, texturas e animações · autoria e licenças
          </a>
        </p>
        <label>
          Ponto de observação
          <select
            aria-label="Ponto de observação"
            defaultValue={
              new URLSearchParams(window.location.search).get('view') ??
              'plaza'
            }
            onChange={(event) => {
              const url = new URL(window.location.href)
              url.searchParams.set('view', event.target.value)
              window.location.assign(url.pathname + url.search)
            }}
          >
            {Object.entries(REFERENCE_VIEWS).map(([id, view]) => (
              <option value={id} key={id}>
                {view.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Qualidade gráfica
          <select
            aria-label="Qualidade gráfica"
            value={profile}
            onChange={(event) => {
              const value = event.target.value as GraphicsProfile
              setProfile(value)
              controller.current?.profile(value)
            }}
          >
            <option value="low">Leve · sem sombras</option>
            <option value="balanced">Equilibrado · sombras 1024</option>
            <option value="high">Alto · sombras 2048</option>
          </select>
        </label>
        <label className="lab-light-toggle">
          <input
            type="checkbox"
            checked={sunlight}
            onChange={(event) => {
              setSunlight(event.target.checked)
              controller.current?.lighting(event.target.checked)
            }}
          />{' '}
          Luz solar de estudo
        </label>
        <p>
          <strong>Real:</strong> traçados, footprints, árvores e pontos
          presentes no extrato OSM. Coordenadas locais em metros, norte =
          −Z.
        </p>
        <p>
          <strong>Estimado:</strong> alturas ausentes, larguras sem medição,
          dimensões de árvores/monumentos e calçadas.
        </p>
        <p>
          <strong>Marcos refinados:</strong> Catedral, Palácio Cruz e Sousa
          e Velha Figueira têm modelos originais orientados por referências
          reais. Torres (~27 m), ornamentos, galhos, apoios e cercamento são
          aproximações visuais. Footprints e âncoras OSM permanecem
          preservados.
        </p>
        <p>
          <strong>Artístico:</strong> fachadas, janelas, telhados, texturas
          e mobiliário sem cadastro, mosaico de pavimento e iluminação solar
          fixa. Não é reconstrução arquitetônica fiel nem clima real.
        </p>
        <p>
          DEM público aproximado, sem precisão cadastral. Recorte
          temporário; sem cidade inteira, missões, veículos ou multiplayer.
        </p>
        <p>
          {data?.geography.features.length ?? 0} feições geográficas ·
          snapshot {data?.geography.capturedAt.slice(0, 10) ?? '…'}
        </p>
        <a href="/data/graphics-lab/LICENSE.txt">
          Fontes, atribuição e licenças dos dados
        </a>
        <details>
          <summary>Desempenho e diagnóstico</summary>
          <dl className="lab-diagnostics">
            <dt>Blending idle / walk / run</dt>
            <dd>
              <output aria-label="Pesos de animação">
                {snapshot
                  ? `${snapshot.avatar.weights.idle.toFixed(3)} / ${snapshot.avatar.weights.walk.toFixed(3)} / ${snapshot.avatar.weights.run.toFixed(3)}`
                  : '…'}
              </output>
            </dd>
            <dt>Fase / velocidade de reprodução / direção visual</dt>
            <dd>
              <output aria-label="Fase de animação">
                {snapshot?.avatar.phase.toFixed(3) ?? '…'}
              </output>{' '}
              /{' '}
              <output aria-label="Reprodução de animação">
                {snapshot?.avatar.playbackRate.toFixed(3) ?? '…'}
              </output>
              × /{' '}
              <output aria-label="Direção visual do personagem">
                {snapshot?.avatar.heading.toFixed(3) ?? '…'}
              </output>{' '}
              rad
            </dd>
            <dt>FPS / frame médio / p95</dt>
            <dd>
              <output aria-label="FPS do Lab">
                {metrics?.fps.toFixed(1) ?? '…'}
              </output>{' '}
              /{' '}
              <output aria-label="Frame time do Lab">
                {metrics?.frameMs.toFixed(2) ?? '…'}
              </output>{' '}
              /{' '}
              <output aria-label="P95 do Lab">
                {metrics?.p95Ms.toFixed(2) ?? '…'}
              </output>{' '}
              ms
            </dd>
            <dt>Draw calls / triângulos (inclui sombras)</dt>
            <dd>
              <output aria-label="Draw calls do Lab">
                {metrics?.calls ?? 0}
              </output>{' '}
              /{' '}
              <output aria-label="Triângulos do Lab">
                {metrics?.triangles ?? 0}
              </output>
            </dd>
            <dt>Simulação física CPU média / p95 / subpassos</dt>
            <dd>
              <output aria-label="CPU física média">
                {metrics?.physicsMs.toFixed(3) ?? '…'}
              </output>{' '}
              /{' '}
              <output aria-label="CPU física p95">
                {metrics?.physicsP95Ms.toFixed(3) ?? '…'}
              </output>{' '}
              ms /{' '}
              <output aria-label="Subpassos físicos">
                {metrics?.physicsSteps ?? 0}
              </output>
            </dd>
            <dt>Candidatos de colisão / superfície por frame físico</dt>
            <dd>
              <output aria-label="Colisores consultados">
                {metrics?.collisionCandidates ?? 0}
              </output>{' '}
              /{' '}
              <output aria-label="Superfícies consultadas">
                {metrics?.surfaceCandidates ?? 0}
              </output>
            </dd>
            <dt>LOD distante / transição / grupos</dt>
            <dd>
              <output aria-label="Estado da otimização">
                {snapshot?.optimization.enabled
                  ? 'Otimizado'
                  : 'Referência'}
              </output>{' '}
              /{' '}
              <output aria-label="Grupos em LOD distante">
                {snapshot?.optimization.far ?? 0}
              </output>{' '}
              /{' '}
              <output aria-label="Transições LOD">
                {snapshot?.optimization.transitions ?? 0}
              </output>{' '}
              /{' '}
              <output aria-label="Grupos LOD">
                {snapshot?.optimization.lodNodes ?? 0}
              </output>
            </dd>
            <dt>Contato / inclinação DEM / velocidade vertical</dt>
            <dd>
              <output aria-label="Contato com o solo">
                {snapshot
                  ? snapshot.player.grounded
                    ? 'Apoiado'
                    : 'No ar'
                  : '…'}
              </output>{' '}
              /{' '}
              <output aria-label="Inclinação do solo">
                {snapshot?.player.slopeDegrees.toFixed(2) ?? '…'}
              </output>
              ° /{' '}
              <output aria-label="Velocidade vertical">
                {snapshot?.player.velocityY.toFixed(3) ?? '…'}
              </output>{' '}
              m/s
            </dd>
            <dt>Distância percorrida / velocidade efetiva</dt>
            <dd>
              <output aria-label="Distância percorrida no Lab">
                {snapshot?.player.distance.toFixed(4) ?? '…'}
              </output>{' '}
              m /{' '}
              <output aria-label="Velocidade efetiva no Lab">
                {snapshot?.player.speed.toFixed(3) ?? '…'}
              </output>{' '}
              m/s
            </dd>
            <dt>Geometrias / texturas</dt>
            <dd>
              {metrics?.geometries ?? 0} / {metrics?.textures ?? 0}
            </dd>
            <dt>CPU em render() / carga inicial</dt>
            <dd>
              {metrics?.cpuRenderMs.toFixed(2) ?? '…'} ms /{' '}
              <output aria-label="Carga inicial do Lab">
                {metrics?.loadMs.toFixed(0) ?? '…'}
              </output>{' '}
              ms
            </dd>
            <dt>Heap JS aproximado</dt>
            <dd>
              <output aria-label="Heap do Lab">
                {metrics?.heapBytes ?? 'não disponível'}
              </output>{' '}
              bytes
            </dd>
            <dt>Resolução física / GPU reportada</dt>
            <dd>
              {metrics?.width ?? 0} × {metrics?.height ?? 0}
              <br />
              <output aria-label="GPU do Lab">{metrics?.gpu ?? '…'}</output>
            </dd>
            <dt>Posição local X / Y / Z (m)</dt>
            <dd>
              <output aria-label="Posição local do jogador">
                {snapshot
                  ? `${snapshot.player.x.toFixed(2)} / ${snapshot.player.y.toFixed(2)} / ${snapshot.player.z.toFixed(2)}`
                  : '0 / 0 / 0'}
              </output>
            </dd>
            <dt>Latitude / longitude / altitude DEM</dt>
            <dd>
              <output aria-label="Posição geográfica do jogador">
                {snapshot
                  ? `${snapshot.geo.latitude.toFixed(7)} / ${snapshot.geo.longitude.toFixed(7)} / ${snapshot.geo.altitude.toFixed(2)}`
                  : '…'}
              </output>
            </dd>
          </dl>
          <p>
            Meta inicial: 60 FPS no desktop, sem garantia. FPS é intervalo
            entre frames; CPU render não mede tempo de GPU. Heap depende do
            navegador.
          </p>
        </details>
      </details>
      <LabHud data={data} snapshot={snapshot} />
      <footer className="lab-attribution">
        <a href="https://www.openstreetmap.org/copyright">
          © OpenStreetMap contributors · ODbL
        </a>
        <span> · </span>
        <a href="/data/graphics-lab/LICENSE.txt">
          DEM: Mapzen / USGS / provedores · fontes e licenças
        </a>
        <span> · Assets próprios MIT</span>
        <span> · </span>
        <a href="/models/human/LICENSE.txt">
          Humano/texturas: tevy CC0 · corrida original MIT
        </a>
      </footer>
    </section>
  )
}
