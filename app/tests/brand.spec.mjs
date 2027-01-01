import { expect, test } from '@playwright/test'

const useFallbackHeadingFont = (page) => page.addStyleTag({
  content: '.intro h1 { font-family: Georgia, serif !important; }',
})

test('the living mark is visible and honors reduced motion', async ({ page, context }) => {
  await page.goto('./')

  const mark = page.locator('.brand-icon')
  await expect(mark).toBeVisible()
  await expect(mark).toHaveAttribute('src', /icon\.svg$/)
  await expect.poll(() => mark.evaluate((image) => image.naturalWidth)).toBeGreaterThan(0)

  const iconPage = await context.newPage()
  await iconPage.goto(await mark.getAttribute('src'))
  await expect(iconPage.locator('.traveler')).toHaveCSS('animation-name', 'passage')

  await iconPage.emulateMedia({ reducedMotion: 'reduce' })
  await expect(iconPage.locator('.traveler')).toHaveCSS('animation-name', 'none')
  await expect(iconPage.locator('.traveler')).toHaveCSS('display', 'none')

  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('Reduced motion').check()
  await expect(mark).toHaveAttribute('src', /icon-static\.svg$/)
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /icon-static\.svg$/)
  await expect(page.locator('.flight-ui')).toHaveAttribute('data-reduced-motion', 'true')
  await expect(page.locator('.intro')).toHaveCSS('animation-name', 'none')
  await expect(page.locator('.anatomy-figure')).toHaveCSS('animation-name', 'none')

  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === 'webgl2') return null
      return getContext.call(this, type, ...args)
    }
  })
  await page.reload()
  await expect(page.getByRole('img', { name: /^Lungs\./ })).toBeVisible()
  await page.getByRole('button', { name: 'Enter step mode' }).click()
  await expect(page.locator('.fallback-brand-icon')).toHaveAttribute('src', /icon-static\.svg$/)
})

test('the living-instrument contract reaches the intro and install surfaces', async ({ page }) => {
  await page.goto('./')

  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Enter the body. Follow what happens next.')
  const home = page.getByRole('main')
  await expect(home.getByRole('combobox', { name: 'Choose an organ' })).toHaveValue('lungs')
  await expect(home.getByRole('img', { name: /^Lungs\. Trachea/ })).toBeVisible()
  await expect(home.getByRole('link', { name: /Anatomy source/ })).toHaveAttribute('href', /^https:\/\/www\.nhlbi\.nih\.gov\//)
  await expect(page.locator('.safety-line')).toContainText(/Education only.*unreviewed/)

  const tokens = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement)
    return Object.fromEntries(['--ink-0', '--ink-1', '--bone', '--dawn', '--vital'].map((token) => [token, style.getPropertyValue(token).trim()]))
  })
  expect(tokens).toEqual({
    '--ink-0': '#07121b',
    '--ink-1': '#101c27',
    '--bone': '#edf0e9',
    '--dawn': '#cba573',
    '--vital': '#9fd8df',
  })

  const manifest = await page.evaluate(async () => fetch('./site.webmanifest').then((response) => response.json()))
  expect(manifest.theme_color).toBe('#101c27')
  expect(manifest.background_color).toBe('#07121b')
  expect(manifest.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ src: 'icon-app.svg', purpose: 'any' }),
    expect.objectContaining({ src: 'icon-maskable-512.png', purpose: 'maskable' }),
  ]))

  await page.emulateMedia({ reducedMotion: 'reduce' })
  const repeating = await home.evaluate(element => element.getAnimations({ subtree: true })
    .some(animation => animation.effect?.getTiming().iterations > 1))
  expect(repeating, 'reduced motion prevents looping animations').toBe(false)

  const hiddenLandingFrames = await page.locator('.intro, .anatomy-figure, .top-diseases').evaluateAll((elements) =>
    elements.flatMap((element) => element.getAnimations().flatMap((animation) =>
      animation.effect?.getKeyframes().filter((frame) => Number(frame.opacity) < 1) ?? [],
    )),
  )
  expect(hiddenLandingFrames, 'entrance motion must not make primary content transparent').toEqual([])

  await page.getByRole('button', { name: /Open lung infection/ }).click()
  const hiddenAtlasFrames = await page.locator('.atlas').evaluate((element) =>
    element.getAnimations().flatMap((animation) =>
      animation.effect?.getKeyframes().filter((frame) => Number(frame.opacity) < 1) ?? [],
    ),
  )
  expect(hiddenAtlasFrames, 'Atlas entrance motion must keep clinical content visible').toEqual([])
})

test('system notices stay collapsed until requested', async ({ page }) => {
  test.setTimeout(90_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const overlapArea = (first, second) => (
    Math.max(0, Math.min(first.x + first.width, second.x + second.width) - Math.max(first.x, second.x))
    * Math.max(0, Math.min(first.y + first.height, second.y + second.height) - Math.max(first.y, second.y))
  )
  const expectSummaryClear = async (viewport, summary) => {
    const label = `${viewport.width}x${viewport.height}`
    const summaryBox = await summary.boundingBox()
    const mastheadBox = await page.locator('.masthead').boundingBox()
    const wordmarkBox = await page.locator('.wordmark').boundingBox()
    const utilityBox = await page.locator('.utility-nav').boundingBox()
    const homeBox = await page.locator('.atlas-home').boundingBox()
    expect(summaryBox.height, `${label} summary target height`).toBeGreaterThanOrEqual(44)
    expect(summaryBox.y, `${label} summary inside masthead top`).toBeGreaterThanOrEqual(mastheadBox.y)
    expect(summaryBox.y + summaryBox.height, `${label} summary inside masthead bottom`).toBeLessThanOrEqual(mastheadBox.y + mastheadBox.height)
    expect(overlapArea(summaryBox, wordmarkBox), `${label} summary clear of wordmark`).toBe(0)
    expect(overlapArea(summaryBox, utilityBox), `${label} summary clear of utility navigation`).toBe(0)
    expect(overlapArea(summaryBox, homeBox), `${label} summary clear of the scrollable atlas`).toBe(0)
    if (viewport.height > viewport.width && viewport.width <= 600) {
      expect(summaryBox.x - (wordmarkBox.x + wordmarkBox.width), `${label} wordmark-to-summary reserve`).toBeGreaterThanOrEqual(4)
      expect(utilityBox.x - (summaryBox.x + summaryBox.width), `${label} summary-to-utility reserve`).toBeGreaterThanOrEqual(8)
    }
    if (viewport.height > viewport.width && viewport.width >= 541 && viewport.width <= 600) {
      await expect(page.locator('.wordmark-name'), `${label} wordmark name remains visible`).toBeVisible()
    }
    if (viewport.height > viewport.width && viewport.width >= 601 && viewport.width <= 620) {
      expect(summaryBox.x - (wordmarkBox.x + wordmarkBox.width), `${label} wordmark-to-summary reserve`).toBeGreaterThanOrEqual(8)
      expect(utilityBox.x - (summaryBox.x + summaryBox.width), `${label} summary-to-utility reserve`).toBeGreaterThanOrEqual(8)
    }
  }
  const viewports = [
    { width: 320, height: 568 },
    { width: 320, height: 812 },
    { width: 540, height: 800 },
    { width: 541, height: 800 },
    { width: 560, height: 800 },
    { width: 601, height: 800 },
    { width: 562, height: 561 },
    { width: 720, height: 561 },
    { width: 900, height: 561 },
    { width: 900, height: 691 },
    { width: 900, height: 800 },
    { width: 1200, height: 561 },
    { width: 1440, height: 600 },
    { width: 1440, height: 900 },
    { width: 768, height: 1024 },
  ]

  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    await page.goto('./')
    await expect(page.locator('.flight-ui')).toBeVisible()
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('paldawn:offline-ready')))
    const summary = page.locator('.system-notice-summary')
    const banner = page.locator('.system-banner-offline-ready')
    await expect(summary).toBeVisible()
    await expect(summary.locator('.system-notice-label')).toHaveText('Offline ready')
    await expect(banner).toBeHidden()
    await expectSummaryClear(viewport, summary)
    await summary.click()
    await expect(banner).toBeVisible()
    await banner.getByRole('button', { name: 'Dismiss' }).click()
    await expect(banner).toBeHidden()
    await expect(summary).toBeHidden()
  }

  for (const viewport of [
    { width: 320, height: 568 },
    { width: 540, height: 800 },
    { width: 541, height: 800 },
    { width: 560, height: 800 },
    { width: 601, height: 800 },
    { width: 562, height: 561 },
    { width: 667, height: 375 },
    { width: 844, height: 390 },
    { width: 900, height: 691 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto('./')
    await expect(page.locator('.flight-ui')).toBeVisible()
    await page.evaluate(() => {
      window.dispatchEvent(new Event('offline'))
      window.dispatchEvent(new CustomEvent('paldawn:update-ready'))
    })
    const summary = page.locator('.system-notice-summary')
    const offline = page.getByText('Offline mode · cached voyage controls remain available.')
    const update = page.locator('.system-banner-update-ready')
    await expect(summary).toBeVisible()
    await expect(summary.locator('.system-notice-label')).toHaveText('2 notices')
    await expect(summary).toHaveAccessibleName(/Offline mode, Update ready\. Show system notice details\./)
    await expect(offline).toBeHidden()
    await expect(update).toBeHidden()
    await expectSummaryClear(viewport, summary)

    await summary.click()
    await expect(offline).toBeVisible()
    await expect(update).toBeVisible()
    const updateTarget = await update.getByRole('button', { name: 'Update and reload open tabs' }).boundingBox()
    expect(updateTarget.height, `${viewport.width}x${viewport.height} update target height`).toBeGreaterThanOrEqual(44)
    await summary.click()
    await expect(offline).toBeHidden()
    await expect(update).toBeHidden()
  }

  await page.setViewportSize({ width: 667, height: 375 })
  await page.goto('./')
  await expect(page.locator('.flight-ui')).toBeVisible()
  await page.getByRole('button', { name: /Open lung infection/ }).click()
  await expect(page.locator('.flight-ui')).toHaveAttribute('data-atlas', 'true')
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('paldawn:update-ready')))
  const atlasSummary = page.locator('.system-notice-summary')
  const atlasUpdate = page.locator('.system-banner-update-ready')
  await expect(atlasSummary).toBeVisible()
  await expect(atlasUpdate).toBeHidden()
  await atlasSummary.click()
  await expect(atlasUpdate).toBeVisible()
  await atlasSummary.click()
  await expect(atlasUpdate).toBeHidden()
  await atlasSummary.focus()
  await page.keyboard.press('Enter')
  await expect(atlasUpdate).toBeVisible()
  await expect(atlasSummary).toBeFocused()
  await atlasUpdate.getByRole('button', { name: 'Update and reload open tabs' }).focus()
  await page.keyboard.press('Escape')
  await expect(atlasUpdate).toBeHidden()
  await expect(atlasSummary).toHaveAttribute('aria-expanded', 'false')
  await expect(atlasSummary).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()

  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./')
  await expect(page.locator('.flight-ui')).toBeVisible()
  await page.evaluate(() => {
    window.dispatchEvent(new Event('offline'))
    window.dispatchEvent(new CustomEvent('paldawn:update-ready'))
  })
  await page.getByRole('button', { name: 'Enter step mode' }).click()
  await expect(page.locator('.flight-ui')).toHaveAttribute('data-entered', 'true')
  const enteredSummary = page.locator('.system-notice-summary')
  const enteredSummaryBox = await enteredSummary.boundingBox()
  const phaseRail = page.getByRole('navigation', { name: 'Journey stages' })
  const phaseRailBox = await phaseRail.boundingBox()
  expect(overlapArea(enteredSummaryBox, phaseRailBox), '320x568 summary clear of entered journey stages').toBe(0)
  for (const phase of await phaseRail.getByRole('button').all()) {
    const phaseBox = await phase.boundingBox()
    expect(overlapArea(enteredSummaryBox, phaseBox), '320x568 summary clear of each phase target').toBe(0)
  }
  const firstPhase = phaseRail.getByRole('button').first()
  await firstPhase.click({ trial: true })

  await page.goto('./')
  await expect(page.locator('.flight-ui')).toBeVisible()
  await page.getByRole('button', { name: 'Explore diabetes' }).click()
  await expect(page.locator('.flight-ui')).toHaveAttribute('data-atlas', 'true')
  await page.evaluate(() => {
    window.dispatchEvent(new Event('offline'))
    window.dispatchEvent(new CustomEvent('paldawn:update-ready'))
  })
  const portraitAtlasSummary = page.locator('.system-notice-summary')
  const portraitAtlasSummaryBox = await portraitAtlasSummary.boundingBox()
  const atlasLibrary = page.locator('.atlas-library')
  const atlasLibraryBox = await atlasLibrary.boundingBox()
  expect(overlapArea(portraitAtlasSummaryBox, atlasLibraryBox), '320x568 summary clear of Atlas library').toBe(0)
  const firstDisease = atlasLibrary.getByRole('button').first()
  await firstDisease.click({ trial: true })
  await portraitAtlasSummary.click()
  await expect(page.locator('.system-banner-update-ready')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.system-banner-update-ready')).toBeHidden()
})

async function checkHomeLayout(page, viewport) {
  const label = `${viewport.width}x${viewport.height}`
  const home = page.locator('.atlas-home')
  const safety = page.locator('.safety-line')
  await expect(safety).toBeInViewport({ ratio: 1 })
  const geometry = await home.evaluate(element => {
    const rect = selector => document.querySelector(selector).getBoundingClientRect()
    const panels = [...element.children].map(panel => panel.getBoundingClientRect())
    return {
      mastheadBottom: rect('.masthead').bottom,
      top: element.getBoundingClientRect().top,
      bottom: element.getBoundingClientRect().bottom,
      safetyTop: rect('.safety-line').top,
      safetySize: parseFloat(getComputedStyle(document.querySelector('.safety-line')).fontSize),
      overflow: Math.max(...[element, ...element.children].map(node => node.scrollWidth - node.clientWidth)),
      overlaps: panels.some((a, i) => panels.slice(i + 1).some(b =>
        a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)),
    }
  })
  expect.soft(geometry.top, `${label} home starts below navigation`).toBeGreaterThanOrEqual(geometry.mastheadBottom - 1)
  expect.soft(geometry.bottom, `${label} home scrolls above safety`).toBeLessThanOrEqual(geometry.safetyTop + 1)
  expect.soft(geometry.safetySize, `${label} education notice font size`).toBeGreaterThanOrEqual(12)
  expect.soft(geometry.overflow, `${label} no horizontal scrolling within home`).toBeLessThanOrEqual(1)
  expect.soft(geometry.overlaps, `${label} illustration, introduction and disease index are separate`).toBe(false)
}

const introViewports = [
  { width: 320, height: 568 },
  { width: 320, height: 812 },
  { width: 350, height: 812 },
  { width: 375, height: 801 },
  { width: 375, height: 812 },
  { width: 414, height: 896 },
  { width: 667, height: 375 },
  { width: 720, height: 450 },
  { width: 766, height: 480 },
  { width: 766, height: 481 },
  { width: 766, height: 559 },
  { width: 766, height: 560 },
  { width: 766, height: 561 },
  { width: 766, height: 575 },
  { width: 766, height: 576 },
  { width: 821, height: 480 },
  { width: 844, height: 390 },
  { width: 896, height: 414 },
  { width: 562, height: 561 },
  { width: 600, height: 561 },
  { width: 667, height: 561 },
  { width: 691, height: 690 },
  { width: 719, height: 561 },
  { width: 720, height: 561 },
  { width: 720, height: 690 },
  { width: 819, height: 561 },
  { width: 819, height: 690 },
  { width: 820, height: 560 },
  { width: 820, height: 561 },
  { width: 820, height: 575 },
  { width: 820, height: 576 },
  { width: 821, height: 560 },
  { width: 821, height: 561 },
  { width: 821, height: 575 },
  { width: 844, height: 561 },
  { width: 896, height: 561 },
  { width: 900, height: 560 },
  { width: 900, height: 561 },
  { width: 900, height: 690 },
  { width: 900, height: 691 },
  { width: 901, height: 691 },
  { width: 900, height: 800 },
  { width: 1200, height: 500 },
  { width: 1200, height: 560 },
  { width: 1200, height: 561 },
  { width: 1440, height: 561 },
  { width: 1440, height: 600 },
  { width: 1440, height: 690 },
  { width: 1440, height: 691 },
  { width: 1440, height: 700 },
  { width: 1440, height: 701 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
]

for (const viewport of introViewports) {
  test(`the branded introduction does not overflow at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize(viewport)
    await page.goto('./')
    await useFallbackHeadingFont(page)
    await expect(page.locator('.brand-icon')).toBeVisible()
    await page.locator('.intro, .anatomy-figure, .top-diseases').evaluateAll(async (elements) => {
      await Promise.all(elements.flatMap((element) => element.getAnimations()).map((animation) => animation.finished))
    })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, `${viewport.width}x${viewport.height} horizontal overflow`).toBeLessThanOrEqual(1)
    const controls = page.locator('.wordmark:visible, .utility-nav .text-button:visible, .intro:visible, .anatomy-figure:visible, .top-diseases:visible')
    const bounds = await controls.evaluateAll((elements) => elements.map((element) => {
      const box = element.getBoundingClientRect()
      return { label: element.textContent?.trim(), left: box.left, right: box.right }
    }))
    for (const box of bounds) {
      expect(box.left, `${viewport.width}px ${box.label} left edge`).toBeGreaterThanOrEqual(0)
      expect(box.right, `${viewport.width}px ${box.label} right edge`).toBeLessThanOrEqual(viewport.width)
    }

    await checkHomeLayout(page, viewport)
    const targetHeights = await page.locator('.intro button:visible, .top-diseases ol button:visible').evaluateAll(buttons =>
      buttons.map(button => ({ label: button.textContent.trim(), height: button.getBoundingClientRect().height })))
    expect(targetHeights.length).toBeGreaterThan(0)
    for (const target of targetHeights) {
      expect(target.height, `${viewport.width}x${viewport.height} ${target.label} target height`).toBeGreaterThanOrEqual(44)
    }

    // The mobile layout scrolls from the drawing to the introduction and then to the disease list.
    const trachea = page.locator('.plate-labels').filter({ hasText: 'Trachea' })
    await page.getByRole('button', { name: 'Hide labels' }).click()
    await expect(trachea).toHaveCSS('display', 'none')
    await page.getByRole('button', { name: 'Show labels' }).click()
    await expect(trachea).toBeVisible()
    await page.getByRole('button', { name: 'Open lung infection' }).click({ trial: true })
    await page.locator('.top-diseases ol button').last().click({ trial: true })
  })
}

test('a saved voyage keeps resume controls inside constrained landscape layouts', async ({ page }) => {
  test.setTimeout(90_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    localStorage.setItem('paldawn:journey:v1', JSON.stringify({ progress: 0.02, narrationMode: 'guide' }))
  })
  const viewports = [
    { width: 667, height: 375 },
    { width: 720, height: 450 },
    { width: 766, height: 480 },
    { width: 766, height: 481 },
    { width: 766, height: 559 },
    { width: 766, height: 560 },
    { width: 766, height: 561 },
    { width: 766, height: 575 },
    { width: 766, height: 576 },
    { width: 821, height: 480 },
    { width: 844, height: 390 },
    { width: 896, height: 414 },
    { width: 562, height: 561 },
    { width: 600, height: 561 },
    { width: 667, height: 561 },
    { width: 691, height: 690 },
    { width: 719, height: 561 },
    { width: 720, height: 561 },
    { width: 720, height: 690 },
    { width: 819, height: 561 },
    { width: 819, height: 690 },
    { width: 820, height: 560 },
    { width: 820, height: 561 },
    { width: 820, height: 575 },
    { width: 820, height: 576 },
    { width: 821, height: 560 },
    { width: 821, height: 561 },
    { width: 821, height: 575 },
    { width: 844, height: 561 },
    { width: 896, height: 561 },
    { width: 900, height: 560 },
    { width: 900, height: 561 },
    { width: 900, height: 691 },
    { width: 901, height: 691 },
    { width: 900, height: 800 },
    { width: 1200, height: 500 },
    { width: 1200, height: 560 },
    { width: 1200, height: 561 },
    { width: 1440, height: 600 },
  ]

  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    await page.goto('./')
    await useFallbackHeadingFont(page)
    await page.locator('.intro, .anatomy-figure, .top-diseases').evaluateAll(async (elements) => {
      await Promise.all(elements.flatMap((element) => element.getAnimations()).map((animation) => animation.finished))
    })
    const resume = page.getByRole('button', { name: 'Resume at Approach' })
    await expect(resume).toBeVisible()
    await resume.evaluate(button => button.scrollIntoView({ block: 'center' }))

    await checkHomeLayout(page, viewport)
    await expect(resume).toBeInViewport({ ratio: 0.99 })
    await resume.click({ trial: true })
    const resumeBox = await resume.boundingBox()
    const safety = await page.locator('.safety-line').boundingBox()
    expect(resumeBox.height).toBeGreaterThanOrEqual(44)
    expect(resumeBox.y).toBeGreaterThanOrEqual((await page.locator('.atlas-home').boundingBox()).y - 1)
    expect(resumeBox.y + resumeBox.height).toBeLessThanOrEqual(safety.y + 1)
  }
})
