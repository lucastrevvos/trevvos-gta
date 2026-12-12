import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { CHARACTER_CONFIG } from '../character/characterConfig'
import { createCharacterState } from '../character/characterMotion'
import { GameHud } from './GameHud'

test('HUD mostra ritmo, orientação, minimapa e missão vazia; libera câmera e saída', () => {
  const camera = vi.fn()
  const exit = vi.fn()
  const state = createCharacterState(CHARACTER_CONFIG)
  const { rerender } = render(<GameHud state={state} active cameraMode="follow" roads={[]} minimap onCamera={camera} onExit={exit} />)
  expect(screen.getByRole('img', { name: 'Minimapa simplificado da área' })).toBeVisible()
  expect(screen.getByText('Nenhuma missão ativa')).toBeVisible()
  expect(screen.getByLabelText('Velocidade do personagem')).toHaveTextContent('0.0 m/s')
  fireEvent.click(screen.getByRole('button', { name: 'Câmera livre' }))
  expect(camera).toHaveBeenCalledWith('free')
  fireEvent.click(screen.getByRole('button', { name: 'Acompanhar' }))
  expect(camera).toHaveBeenLastCalledWith('follow')
  fireEvent.click(screen.getByRole('button', { name: 'Sair do controle' }))
  expect(exit).toHaveBeenCalledOnce()
  rerender(<GameHud state={{ ...state, animation: 'walk', speedMetersPerSecond: 1.5, headingDegrees: 90 }} active cameraMode="free" roads={[]} minimap={false} onCamera={camera} onExit={exit} />)
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  expect(screen.getByLabelText('Velocidade do personagem')).toHaveTextContent('1.5 m/s')
  expect(screen.getByLabelText('Direção do personagem')).toHaveTextContent('L · 90°')
})

test('aviso trata a borda como recorte temporário do protótipo e não regra física', () => {
  render(<GameHud state={{ ...createCharacterState(CHARACTER_CONFIG), atBoundary: true }} active cameraMode="follow" roads={[]} minimap={false} onCamera={vi.fn()} onExit={vi.fn()} />)
  const notice = screen.getByRole('status', { name: 'Limite temporário de exploração' })
  expect(notice).toHaveTextContent('será revisto')
  expect(notice).toHaveTextContent('direção oposta')
  expect(notice).toHaveTextContent('não é uma barreira física nem uma regra definitiva')
  expect(screen.getByText('Nenhuma missão ativa')).toBeVisible()
})
