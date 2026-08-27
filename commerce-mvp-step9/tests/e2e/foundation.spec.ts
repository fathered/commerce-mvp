import { expect, test } from '@playwright/test'

test('foundation page and worker health endpoint are reachable', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Executable Foundation' })).toBeVisible()

  const response = await page.request.get('/api/v1/health')
  expect(response.ok()).toBe(true)

  const body = (await response.json()) as {
    data: { status: string; service: string }
  }

  expect(body.data.status).toBe('ok')
  expect(body.data.service).toBe('commerce-mvp-api')
})
