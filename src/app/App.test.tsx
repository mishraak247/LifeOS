import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
})

function renderApp(path = '/?date=2024-02-29') {
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
  return userEvent.setup()
}

it('opens a requested day with seven dates and no sample data', () => {
  renderApp()
  expect(document.querySelector('time')).toHaveAttribute('datetime', '2024-02-29')
  expect(document.querySelectorAll('button.day')).toHaveLength(7)
  expect(screen.getByText('No items yet')).toBeVisible()
  expect(screen.queryByText('Pottery class')).not.toBeInTheDocument()
})

it('collapses one card without hiding adjacent cards', async () => {
  const user = renderApp()
  const section = screen.getByRole('region', { name: 'Tasks' })
  const button = within(section).getByRole('button')
  await user.click(button)
  expect(button).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getByText('No tasks for this day')).not.toBeVisible()
  expect(screen.getByText('No routines planned')).toBeVisible()
  await user.click(button)
  expect(screen.getByText('No tasks for this day')).toBeVisible()
})

it('carries a selected date into upcoming and opens the next day', async () => {
  const user = renderApp()
  await user.click(screen.getByRole('link', { name: 'Upcoming' }))
  const list = await screen.findByRole('list')
  expect(within(list).getAllByRole('link')).toHaveLength(7)
  await user.click(within(list).getAllByRole('link')[0]!)
  expect(document.querySelector('time')).toHaveAttribute('datetime', '2024-03-01')
})

it.each(['/?date=2026-04-31', '/unknown'])('can recover from an invalid location %s', async path => {
  const user = renderApp(path)
  await user.click(screen.getByRole('link', { name: 'Return to today' }))
  expect(screen.getByRole('button', { current: 'date' })).toHaveAttribute('aria-pressed', 'true')
})
