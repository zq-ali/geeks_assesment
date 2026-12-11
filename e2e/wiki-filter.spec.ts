import { expect, test } from '@playwright/test'

test('replayed edits and top pages follow the wiki filter', async ({ page }) => {
  await page.goto('/')

  const wiki = page.getByRole('combobox', { name: 'Wiki' })
  const edits = page.locator('.feed li small')
  const topPages = page.locator('.ranking li small')

  await expect(page.getByRole('status')).toHaveText('replay')
  await expect(edits.filter({ hasText: /^enwiki ·/ }).first()).toBeVisible()
  await expect(edits.filter({ hasText: /^frwiki ·/ }).first()).toBeVisible()
  await expect(topPages.filter({ hasText: /^enwiki$/ }).first()).toBeVisible()
  await expect(page.getByText('AI analysis is off.')).toBeVisible()

  await wiki.selectOption('frwiki')

  await expect(edits.filter({ hasText: /^frwiki ·/ }).first()).toBeVisible()
  await expect(edits.filter({ hasNotText: /^frwiki ·/ })).toHaveCount(0)
  await expect(topPages.filter({ hasText: /^frwiki$/ }).first()).toBeVisible()
  await expect(topPages.filter({ hasNotText: /^frwiki$/ })).toHaveCount(0)
  await expect(page.locator('.ranking').getByRole('link').first())
    .toHaveAttribute('href', /^https:\/\/fr\.wikipedia\.org\/wiki\//)
})
