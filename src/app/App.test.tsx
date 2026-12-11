import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { App } from './App'

vi.mock('../features/map/mapSession', () => ({ mountMap: vi.fn(() => vi.fn()) }))

test('apresenta o mapa como tela principal da aplicação', () => {
  render(<App />)

  expect(screen.getByRole('main', { name: 'Trevvos GTA' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1, name: 'Florianópolis' })).toBeVisible()
  expect(screen.getByRole('link', { name: '© OpenStreetMap contributors' })).toHaveAttribute(
    'href',
    'https://www.openstreetmap.org/copyright',
  )
})
