import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

test('home presents clear body, condition, and study destinations', async ({ page }) => {
  await page.goto('./')

  await expect(page.getByRole('combobox', { name: 'Choose an organ' })).toBeVisible()
  const search = page.getByRole('searchbox', { name: /Search .* readings/ })
  await search.fill('pneumonia')
  await expect(page.getByRole('heading', { name: 'Pneumonia', exact: true })).toBeVisible()
  await expect(page.locator('a[href="https://medlineplus.gov/pneumonia.html"]')).toBeVisible()
  await page.getByRole('button', { name: 'Return to journeys' }).click()

  await page.getByRole('button', { name: 'Open 3D Anatomy Lab' }).first().click()
  await expect(page.getByRole('heading', { name: 'Explore the body in 3D' })).toBeVisible()
  await expect(page.getByText(/Qualified anatomy and clinical review is pending/)).toBeVisible()
  await expect(page).toHaveURL(/#body$/)

  await page.getByRole('button', { name: 'Home' }).click()
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()
  await expect(page).toHaveURL(/#home$/)

  await page.getByRole('button', { name: 'Conditions', exact: true }).click()
  await expect(page.getByRole('dialog', { name: /Fifty conditions/i })).toBeVisible()

  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'My study' }).click()
  await expect(page.getByRole('heading', { name: 'Compare, note, and continue.' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your condition study' })).toBeVisible()
  await expect(page).toHaveURL(/#study$/)
})

test('lung infection opens a labeled anatomical drawing without a WebGL dependency', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args)
    }
  })
  await page.goto('./')
  await page.getByRole('button', { name: /Open lung infection/ }).click()

  const shell = page.locator('.flight-ui')
  await expect(shell).toHaveAttribute('data-atlas', 'true')
  await expect(page.getByRole('heading', { name: 'Lower respiratory infection' })).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(0)
  await expect(page.getByRole('img', { name: /^Lungs/ })).toBeVisible()
  await expect(page.getByText('Main bronchus', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Lungs', exact: true }).click()
  await expect(page).toHaveURL(/part=lungs$/)
  await expect(page.getByRole('complementary', { name: 'Anatomy and function' })).toContainText('alveoli')
})

test('direct destination hashes remain usable on reload', async ({ page }) => {
  await page.goto('./#body')
  await expect(page.getByRole('heading', { name: 'Explore the body in 3D' })).toBeVisible()
  await expect(page).toHaveURL(/#body$/)

  await page.goto('./#conditions')
  await expect(page.getByRole('dialog', { name: /Fifty conditions/i })).toBeVisible()
  await expect(page).toHaveURL(/#conditions$/)

  await page.goto('./#study')
  await expect(page.getByRole('heading', { name: 'Compare, note, and continue.' })).toBeVisible()
  await expect(page).toHaveURL(/#study$/)
})

test('primary destinations stay synchronized with close, Back, Forward, and reload', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Open 3D Anatomy Lab' }).first().click()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Explore the body in 3D' })).toBeHidden()
  await page.goForward()
  await expect(page.getByRole('heading', { name: 'Explore the body in 3D' })).toBeVisible()
  await page.getByRole('button', { name: 'Close panel' }).click()
  await expect(page).toHaveURL(/#home$/)

  await page.getByRole('button', { name: 'Conditions', exact: true }).click()
  await page.goBack()
  await expect(page.getByRole('dialog', { name: /Fifty conditions/i })).toBeHidden()
  await page.goForward()
  await expect(page.getByRole('dialog', { name: /Fifty conditions/i })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/#home$/)

  await page.getByRole('button', { name: 'My study' }).click()
  await page.getByRole('button', { name: 'Close panel' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Compare, note, and continue.' })).toBeHidden()

  const historyLength = await page.evaluate(() => history.length)
  await page.getByRole('button', { name: 'Home' }).click()
  await page.getByRole('button', { name: 'Home' }).click()
  expect(await page.evaluate(() => history.length)).toBe(historyLength)
})
