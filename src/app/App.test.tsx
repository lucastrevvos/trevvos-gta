import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { App } from './App'

test('apresenta a entrada do projeto e o acesso ao seu desenvolvimento', () => {
  render(<App />)

  expect(screen.getByRole('main', { name: 'Trevvos GTA' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1, name: 'Trevvos GTA' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Acompanhar o desenvolvimento' })).toHaveAttribute(
    'href',
    'https://github.com/lucastrevvos/trevvos-gta/issues',
  )
})
