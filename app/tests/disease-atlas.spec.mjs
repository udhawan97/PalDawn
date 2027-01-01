import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test.describe.configure({ timeout: 60_000 })

test('landing offers ten English-only disease journeys and opens diabetes', async ({ page }) => {
  await page.goto('./')

  const startingJourneys = page.getByRole('complementary', { name: 'Ten starting journeys' })
  await expect(startingJourneys.locator('ol').getByRole('button')).toHaveCount(10)
  await expect(startingJourneys.getByRole('button', { name: '08 Diabetes' })).toBeVisible()
  expect(await page.locator('body').innerText()).not.toMatch(/[\u0900-\u097f]/)

  await page.getByRole('button', { name: 'Explore diabetes' }).click()
  await expect(page.getByRole('heading', { name: 'Diabetes mellitus', level: 1 })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Diabetes mellitus mechanism steps' }).getByRole('button')).toHaveCount(11)
  await expect(page.getByRole('link', { name: /Your digestive system and how it works/ })).toHaveAttribute('href', /niddk\.nih\.gov/)
})

test('exact Atlas links restore the authored step and close safely', async ({ page }) => {
  await page.goto('./#atlas/diabetes/pancreas-senses?part=pancreas')
  await expect(page.getByRole('heading', { name: 'The pancreas releases insulin' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Organ study' })).toHaveAttribute('data-focus-part', 'pancreas')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'The pancreas releases insulin' })).toBeVisible()
  await page.getByRole('button', { name: /Back to overview/ }).click()
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()
  expect(new URL(page.url()).hash).toBe('')

  await page.goto('./#atlas/not-a-disease/not-a-step')
  await expect(page.getByRole('alert')).toContainText('Atlas study link is unavailable')
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()
})

test('Atlas study records persist and join the local backup', async ({ page }) => {
  await page.goto('./#atlas/diabetes/pancreas-senses')
  await page.getByRole('button', { name: 'Save step' }).click()
  await page.getByRole('button', { name: 'Mark studied' }).click()
  await page.getByRole('button', { name: 'Private note' }).click()
  await page.getByLabel(/Private note · stored only in this browser/).fill('Compare the control signal with the tissue response.')
  await expect(page.getByRole('status').filter({ hasText: 'Study saved' })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('button', { name: 'Saved step' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Studied ✓' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Private note' }).click()
  await expect(page.getByLabel(/Private note · stored only in this browser/)).toHaveValue('Compare the control signal with the tissue response.')

  await page.getByRole('button', { name: 'Settings' }).click()
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download local data' }).click()
  const download = await downloadEvent
  const path = await download.path()
  const backup = JSON.parse(await readFile(path, 'utf8'))
  expect(backup.schema_version).toBe(3)
  expect(backup.atlasStudy.records['diabetes:pancreas-senses'].saved).toBe(true)
  expect(backup.atlasStudy.records['diabetes:pancreas-senses'].studied).toBe(true)
})

test('focused reading compares both tracks and exports notes only when requested', async ({ page }) => {
  await page.goto('./#atlas/diabetes/pancreas-senses')
  await page.getByRole('button', { name: 'Save step' }).click()
  await page.getByRole('button', { name: 'Private note' }).click()
  await page.getByLabel(/Private note · stored only in this browser/).fill('Private comparison note')
  await page.getByRole('button', { name: 'Compare pathway' }).click()

  const reading = page.getByRole('dialog', { name: 'Diabetes mellitus' })
  await expect(reading).toBeVisible()
  await expect(reading.locator('.atlas-reading-steps > li')).toHaveCount(11)
  await expect(reading.getByRole('heading', { name: 'Plain English' }).first()).toBeVisible()
  await expect(reading.getByRole('heading', { name: 'Clinical terms' }).first()).toBeVisible()

  const firstDownload = page.waitForEvent('download')
  await reading.getByRole('button', { name: 'Download selected study' }).click()
  const withoutNotes = await readFile(await (await firstDownload).path(), 'utf8')
  expect(withoutNotes).not.toContain('Private comparison note')

  await reading.getByRole('checkbox', { name: 'Show private notes and include in export' }).check()
  const secondDownload = page.waitForEvent('download')
  await reading.getByRole('button', { name: 'Download selected study' }).click()
  const withNotes = await readFile(await (await secondDownload).path(), 'utf8')
  expect(withNotes).toContain('Private comparison note')
  expect(withNotes).toContain('Clinical terms')
  expect(withNotes).toContain('niddk.nih.gov')
})

test('Atlas Study Desk filters local work, discovers authored systems, and exposes exact evidence links', async ({ page }) => {
  await page.goto('./#atlas/diabetes/pancreas-senses')
  await page.getByRole('button', { name: 'Save step' }).click()
  await page.getByRole('button', { name: 'Private note' }).click()
  await page.getByLabel(/Private note · stored only in this browser/).fill('Review the insulin control signal.')
  await page.getByRole('button', { name: /Back to overview/ }).click()

  await page.getByRole('button', { name: 'My condition study' }).click()
  let desk = page.getByRole('dialog', { name: 'Your Atlas study desk' })
  await expect(desk).toBeVisible()
  await expect(desk.getByRole('button', { name: '1 Saved' })).toBeVisible()
  await desk.getByLabel('Find a saved step or private note').fill('insulin control')
  await expect(desk.getByRole('heading', { name: 'The pancreas releases insulin' })).toBeVisible()

  await page.emulateMedia({ media: 'print' })
  await expect(desk.getByText('Review the insulin control signal.')).not.toBeVisible()
  await page.emulateMedia({ media: 'screen' })
  await desk.getByRole('checkbox', { name: 'Include private notes in download and print' }).check()
  await page.emulateMedia({ media: 'print' })
  await expect(desk.getByText('Review the insulin control signal.')).toBeVisible()
  await page.emulateMedia({ media: 'screen' })
  const downloadEvent = page.waitForEvent('download')
  await desk.getByRole('button', { name: 'Download complete study' }).click()
  const markdown = await readFile(await (await downloadEvent).path(), 'utf8')
  expect(markdown).toContain('Review the insulin control signal.')
  expect(markdown).toContain('The pancreas releases insulin')

  await desk.getByRole('button', { name: 'Body systems' }).click()
  await desk.getByRole('button', { name: /^Pancreas / }).click()
  const pancreasResult = desk.locator('.atlas-system-results li').filter({ hasText: 'The pancreas releases insulin' })
  await pancreasResult.getByRole('button', { name: 'Open exact step' }).click()
  await expect(page.getByRole('heading', { name: 'The pancreas releases insulin' })).toBeVisible()

  await page.getByRole('button', { name: /Back to overview/ }).click()
  await expect(page.getByRole('button', { name: 'My condition study' })).toBeFocused()
  await page.getByRole('button', { name: 'My condition study' }).click()
  desk = page.getByRole('dialog', { name: 'Your Atlas study desk' })
  await desk.getByRole('button', { name: 'Evidence library' }).click()
  await desk.getByLabel('Find a source, organization, or condition').fill('NIDDK digestive')
  await expect(desk.getByRole('link', { name: 'Open source' })).toHaveAttribute('href', /niddk\.nih\.gov/)
  await expect(desk.getByRole('button', { name: 'Food enters the digestive tract' })).toBeVisible()
})

test('Atlas Study Desk stays bounded on a narrow screen and restores focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  const trigger = page.getByRole('button', { name: 'My condition study' })
  await trigger.click()
  const desk = page.getByRole('dialog', { name: 'Your Atlas study desk' })
  await expect(desk).toBeVisible()
  const bounds = await desk.boundingBox()
  expect(bounds).not.toBeNull()
  expect(bounds.x).toBeGreaterThanOrEqual(0)
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390)
  await expect(desk.getByRole('button', { name: 'Close Atlas study desk' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(desk).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('lung infection opens a labelled organ drawing with a sourced anatomy guide', async ({ page }) => {
  await page.goto('./')
  const organ = page.getByRole('combobox', { name: 'Choose an organ' })
  await organ.selectOption('heart')
  await expect(page.getByRole('img', { name: /^Heart\./ })).toBeVisible()
  await organ.selectOption('lungs')
  await page.getByRole('button', { name: 'Open lung infection' }).click()
  const stage = page.getByRole('region', { name: 'Organ study' })
  await expect(stage).toHaveAttribute('data-focus-part', 'lungs')
  const airSacs = stage.getByRole('button', { name: 'Air sacs · 3D' })
  await expect(airSacs).toHaveAttribute('aria-pressed', 'true')
  const model = stage.locator('canvas')
  await expect(model).toBeVisible()
  await model.press('ArrowLeft')
  await expect(stage).toHaveAttribute('data-phase-detail', 'arrival')
  await stage.getByRole('button', { name: 'Pneumonia' }).click()
  await expect(stage.getByText(/Fluid can collect/)).toBeVisible()
  await stage.getByRole('button', { name: 'Capillaries' }).click()
  await expect(stage.getByRole('button', { name: 'Capillaries' })).toHaveAttribute('aria-pressed', 'false')
  await stage.getByRole('button', { name: 'Drawing' }).click()
  await expect(model).toHaveCount(0)
  await expect(stage.getByRole('img', { name: /^Lungs\./ })).toBeVisible()
  await expect(stage.getByText('Trachea', { exact: true })).toBeVisible()
  await stage.getByRole('button', { name: 'Hide labels' }).click()
  await expect(stage.getByRole('button', { name: 'Show labels' })).toHaveAttribute('aria-pressed', 'false')
  await stage.getByRole('button', { name: 'Show labels' }).click()
  await expect(stage.getByText('Main bronchus', { exact: true })).toBeVisible()
  await stage.getByRole('button', { name: 'Enlarge' }).click()
  await expect(stage.getByRole('button', { name: 'Fit drawing' })).toHaveAttribute('aria-pressed', 'true')
  await stage.getByRole('button', { name: 'Fit drawing' }).click()
  await expect(stage.getByRole('button', { name: 'Enlarge' })).toHaveAttribute('aria-pressed', 'false')
  const guide = page.getByRole('complementary', { name: 'Anatomy and function' })
  for (const title of ['Normal function', 'What changes', 'What to look for']) await expect(guide).toContainText(title)
  await expect(guide).toContainText('alveoli')
  await expect(guide.getByRole('link')).toHaveAttribute('href', 'https://www.nhlbi.nih.gov/health/pneumonia/causes')
  await expect(page.getByRole('button', { name: 'Explode systems' })).toHaveCount(0)
})

test('diabetes controls connect the explanation depth, mechanism and organ focus', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore diabetes' }).click()

  await page.getByRole('button', { name: 'Clinical terms' }).click()
  await page.getByRole('button', { name: 'Step 5: Diabetes changes the control loop' }).click()
  await expect(page.getByRole('region', { name: 'Diabetes changes the control loop' })).toContainText('autoimmune beta-cell destruction')
  await expect(page.getByRole('button', { name: 'Blood vessels', exact: true })).toBeVisible()
  const immune = page.getByRole('button', { name: 'Immune system', exact: true })
  await immune.click()
  await expect(immune).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/#atlas\/diabetes\/types-diverge\?part=immune$/)
  await page.getByRole('button', { name: 'Pancreas', exact: true }).click()
  await expect(immune).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('region', { name: 'Organ study' })).toHaveAttribute('data-focus-part', 'pancreas')
})

test('Atlas exposes drawing controls only when the visual study is active', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore diabetes' }).click()

  const renderedStage = page.getByRole('region', { name: 'Organ study' })
  await expect(renderedStage).toHaveAttribute('data-renderer', 'available')
  await expect(renderedStage.getByRole('img', { name: /^Pancreas\./ })).toBeVisible()
  await expect(renderedStage.getByRole('button', { name: 'How to use' })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Anatomy and function' })).toContainText('insulin')

  const textPage = await page.context().newPage()
  await textPage.addInitScript(() => {
    localStorage.setItem('paldawn:settings:v1', JSON.stringify({
      state: { textVoyagePreferred: true },
      version: 1,
    }))
  })
  await textPage.goto('./')
  await textPage.getByRole('button', { name: 'Explore diabetes' }).click()

  const sceneFreeStage = textPage.getByRole('region', { name: 'Scene-free mechanism guide' })
  await expect(sceneFreeStage).toHaveAttribute('data-renderer', 'unavailable')
  await expect(sceneFreeStage).not.toHaveAttribute('data-focus-part', /.+/)
  await expect(sceneFreeStage.getByRole('img')).toHaveCount(0)
  await expect(textPage.getByRole('button', { name: /Hide labels|Enlarge|How to use|Whole body|3D model/ })).toHaveCount(0)
  await expect(sceneFreeStage.getByRole('group', { name: 'Structures in this step' })).toHaveCount(0)
  await expect(sceneFreeStage.locator('canvas')).toHaveCount(0)
  await expect(sceneFreeStage.getByRole('note')).toContainText('3D body controls are unavailable')

  const mechanismContext = textPage.getByRole('complementary', { name: 'Mechanism context' })
  await expect(mechanismContext).toContainText('Structures in this step')
  await expect(mechanismContext).toContainText('insulin')
  await expect(mechanismContext).not.toContainText(/close focus|phase anchor|highlighted structure in the 3D view/i)
  const search = textPage.getByRole('searchbox', { name: 'Find a route' })
  await search.fill('pancreas')
  await textPage.getByRole('region', { name: 'Atlas search results' }).locator('button[data-kind="pathway"]').first().click()
  await expect(textPage.getByRole('heading', { name: 'Diabetes mellitus', level: 1 })).toBeVisible()
  await textPage.getByRole('button', { name: 'Step 5: Diabetes changes the control loop' }).click()
  await expect(textPage.getByRole('button', { name: 'Step 5: Diabetes changes the control loop' })).toHaveAttribute('aria-current', 'step')
  await expect(textPage.getByRole('button', { name: 'Next step' })).toBeVisible()

  await textPage.goBack()
  await expect(textPage.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()
  await textPage.goForward()
  await expect(textPage.getByRole('button', { name: 'Step 5: Diabetes changes the control loop' })).toHaveAttribute('aria-current', 'step')
  await textPage.getByRole('button', { name: 'Research lens' }).click()
  const evidenceMap = textPage.getByRole('dialog', { name: 'Evidence map' })
  await expect(evidenceMap).toBeVisible()
  await expect(evidenceMap.getByRole('link', { name: /What is diabetes/ })).toHaveAttribute('href', /niddk\.nih\.gov/)
  await textPage.close()
})

test('Atlas Wayfinder searches existing routes and arrives at the matched structure', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore diabetes' }).click()

  await page.keyboard.press('/')
  const search = page.getByRole('searchbox', { name: 'Find a route' })
  await expect(search).toBeFocused()
  await expect(page.getByRole('dialog', { name: 'Full transcript' })).toHaveCount(0)
  await search.fill('pancreas')

  const results = page.getByRole('region', { name: 'Atlas search results' })
  await expect(results).toContainText(/route[s]? found/)
  await results.locator('button[data-kind="pathway"]').first().click()

  await expect(page.getByRole('heading', { name: 'Diabetes mellitus', level: 1 })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Organ study' })).toHaveAttribute('data-focus-part', 'pancreas')
  await expect(page.getByRole('complementary', { name: 'Anatomy and function' })).toContainText('Pancreas')

  await search.fill('kidney diseases')
  await page.getByRole('button', { name: 'Go to Kidney diseases. Renal · WHO #9' }).click()
  await expect(page.getByRole('heading', { name: 'Kidney diseases', level: 1 })).toBeVisible()

  await search.fill('not a paldawn route')
  await expect(page.getByText('No route found')).toBeVisible()
  await search.press('Escape')
  await expect(search).toHaveValue('')
  await expect(page.getByRole('button', { name: '09 Kidney disease Renal' })).toHaveAttribute('aria-current', 'page')
})

test('Atlas Wayfinder focus survives browser history restoration', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore diabetes' }).click()
  const search = page.getByRole('searchbox', { name: 'Find a route' })
  await search.fill('pancreas')
  await page.getByRole('region', { name: 'Atlas search results' }).locator('button[data-kind="pathway"]').first().click()
  await expect(page.getByRole('region', { name: 'Organ study' })).toHaveAttribute('data-focus-part', 'pancreas')

  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()
  await page.goForward()
  await expect(page.getByRole('region', { name: 'Organ study' })).toHaveAttribute('data-focus-part', 'pancreas')
})

test('Research Lens maps bundled sources to authored steps and returns to the mechanism', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore diabetes' }).click()
  const trigger = page.getByRole('button', { name: 'Research lens' })
  await trigger.click()

  const lens = page.getByRole('dialog', { name: 'Evidence map' })
  await expect(lens).toBeVisible()
  await expect(page.getByRole('button', { name: 'Close Research lens' })).toBeFocused()
  await expect(lens.getByRole('note')).toContainText('Named qualified review pending')
  await expect(lens.locator('.atlas-evidence-metrics')).toHaveAttribute('data-source-count', '8')
  await expect(lens.locator('.atlas-evidence-metrics')).toHaveAttribute('data-step-coverage', '11/11')
  await expect(lens.getByText('Index context').first()).toBeVisible()

  const diabetesSource = lens.locator('.atlas-evidence-source').filter({ hasText: 'What is diabetes?' })
  await expect(diabetesSource.getByRole('link')).toHaveAttribute('href', /niddk\.nih\.gov/)
  await diabetesSource.getByRole('button', { name: 'Go to step 3: The pancreas releases insulin' }).click()

  await expect(lens).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'The pancreas releases insulin' })).toBeVisible()
  await expect(trigger).toBeFocused()
})

test('mobile Research Lens stays bounded and restores focus after Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore diabetes' }).click()
  const trigger = page.getByRole('button', { name: 'Research lens' })
  await trigger.click()

  const lens = page.getByRole('dialog', { name: 'Evidence map' })
  await expect(lens).toBeVisible()
  const geometry = await page.evaluate(() => {
    const dialog = document.querySelector('.atlas-research-lens').getBoundingClientRect()
    const stepButton = document.querySelector('.atlas-evidence-coverage button').getBoundingClientRect()
    return {
      bodyOverflow: document.body.scrollWidth - document.body.clientWidth,
      dialogLeft: dialog.left,
      dialogRight: dialog.right,
      dialogTop: dialog.top,
      dialogBottom: dialog.bottom,
      stepWidth: stepButton.width,
      stepHeight: stepButton.height,
    }
  })
  expect(geometry.bodyOverflow).toBeLessThanOrEqual(1)
  expect(geometry.dialogLeft).toBeGreaterThanOrEqual(-1)
  expect(geometry.dialogRight).toBeLessThanOrEqual(391)
  expect(geometry.dialogTop).toBeGreaterThanOrEqual(0)
  expect(geometry.dialogBottom).toBeLessThanOrEqual(845)
  expect(geometry.stepWidth).toBeGreaterThanOrEqual(44)
  expect(geometry.stepHeight).toBeGreaterThanOrEqual(44)

  await page.keyboard.press('Escape')
  await expect(lens).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('mobile Atlas Wayfinder keeps its result rail bounded and touchable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore diabetes' }).click()
  await page.getByRole('searchbox', { name: 'Find a route' }).fill('pancreas')

  const results = page.getByRole('region', { name: 'Atlas search results' })
  const firstResult = results.locator('button[data-kind="pathway"]').first()
  await expect(firstResult).toBeVisible()
  const geometry = await page.evaluate(() => {
    const library = document.querySelector('.atlas-library').getBoundingClientRect()
    const result = document.querySelector('.atlas-search-results button').getBoundingClientRect()
    return {
      bodyOverflow: document.body.scrollWidth - document.body.clientWidth,
      libraryLeft: library.left,
      libraryRight: library.right,
      resultHeight: result.height,
    }
  })
  expect(geometry.bodyOverflow).toBeLessThanOrEqual(1)
  expect(geometry.libraryLeft).toBeGreaterThanOrEqual(-1)
  expect(geometry.libraryRight).toBeLessThanOrEqual(391)
  expect(geometry.resultHeight).toBeGreaterThanOrEqual(44)

  await firstResult.click()
  await expect(page.getByRole('region', { name: 'Organ study' })).toHaveAttribute('data-focus-part', 'pancreas')
})

test('organ selection belongs to the current step and resets on the next step', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore diabetes' }).click()

  const stage = page.getByRole('region', { name: 'Organ study' })
  await expect(stage).toHaveAttribute('data-phase-detail', 'meal')
  await expect(stage).toHaveAttribute('data-focus-part', 'pancreas')
  await page.getByRole('button', { name: 'Stomach', exact: true }).click()
  await expect(stage).toHaveAttribute('data-focus-part', 'stomach')
  await expect(stage.getByRole('status')).toContainText('no separate figure')
  await expect(stage.getByRole('img', { name: /^Pancreas\./ })).toBeVisible()
  await expect(page).toHaveURL(/#atlas\/diabetes\/meal\?part=stomach$/)

  await page.getByRole('button', { name: 'Next step' }).click()
  await expect(stage).toHaveAttribute('data-phase-detail', 'absorption')
  await expect(stage).toHaveAttribute('data-focus-part', 'pancreas')
  await expect(page).toHaveURL(/#atlas\/diabetes\/absorption$/)
  const structures = stage.getByRole('group', { name: 'Structures in this step' })
  await expect(structures.getByRole('button', { name: /^(Intestines|Blood vessels|Liver)$/ })).toHaveCount(3)
  await expect(structures.getByRole('button', { name: 'Stomach' })).toHaveCount(0)
})

test('mobile atlas and its how-to guide remain bounded and usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')

  const startingJourneys = page.getByRole('complementary', { name: 'Ten starting journeys' })
  await expect(startingJourneys).toBeVisible()
  await expect(startingJourneys.locator('ol').getByRole('button')).toHaveCount(10)
  await page.getByRole('button', { name: 'Explore diabetes' }).click()

  const geometry = await page.evaluate(() => {
    const elements = Array.from(document.body.querySelectorAll('*'))
    const ownsOverflow = (element) => {
      let parent = element.parentElement
      while (parent) {
        if (['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(parent).overflowX)) return true
        parent = parent.parentElement
      }
      return ['hidden', 'clip'].includes(getComputedStyle(element).overflowX)
    }
    return {
      bodyOverflow: document.body.scrollWidth - document.body.clientWidth,
      rootOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      scrollOwners: elements
        .filter((element) => ['auto', 'scroll'].includes(getComputedStyle(element).overflowX) && element.scrollWidth > element.clientWidth + 1)
        .map((element) => {
          const rect = element.getBoundingClientRect()
          return { left: rect.left, right: rect.right, scrollWidth: element.scrollWidth, clientWidth: element.clientWidth }
        }),
      unownedEscapes: elements.filter((element) => {
        const rect = element.getBoundingClientRect()
        return (rect.left < -1 || rect.right > window.innerWidth + 1) && !ownsOverflow(element)
      }).length,
    }
  })
  expect(geometry.bodyOverflow).toBeLessThanOrEqual(1)
  expect(geometry.rootOverflow).toBeLessThanOrEqual(1)
  expect(geometry.scrollOwners.length).toBeGreaterThan(0)
  expect(geometry.scrollOwners.every((owner) => owner.left >= -1 && owner.right <= 391 && owner.scrollWidth > owner.clientWidth)).toBe(true)
  expect(geometry.unownedEscapes).toBe(0)
  await expect(page.getByRole('button', { name: 'Next step' })).toBeVisible()

  const learningSurface = await page.evaluate(() => {
    const visibleHeights = (selector) => [...document.querySelectorAll(selector)]
      .filter((element) => element instanceof HTMLElement && element.offsetParent !== null)
      .map((element) => element.getBoundingClientRect().height)
    const review = document.querySelector('.atlas-review-boundary')
    return {
      reading: visibleHeights('.atlas-reading-switch button'),
      view: visibleHeights('.atlas-stage .figure-tools button'),
      structures: visibleHeights('.phase-parts button'),
      steps: visibleHeights('.atlas-step-actions button'),
      evidence: visibleHeights('.atlas-sources a'),
      reviewFont: Number.parseFloat(getComputedStyle(review).fontSize),
    }
  })
  for (const [group, heights] of Object.entries(learningSurface).filter(([key]) => key !== 'reviewFont')) {
    expect(heights.length, `${group} controls exist`).toBeGreaterThan(0)
    expect(Math.min(...heights), `${group} minimum control height from ${heights.join(', ')}`).toBeGreaterThanOrEqual(44)
  }
  expect(learningSurface.reviewFont, 'medical review status remains readable').toBeGreaterThanOrEqual(12)
  await expect(page.getByRole('note', { name: 'Medical review status' })).toContainText('not yet been reviewed by a named qualified clinician')

  const guideTrigger = page.getByRole('button', { name: 'How to use' })
  await guideTrigger.click()
  await expect(page.getByRole('heading', { name: 'How to study a condition' })).toBeVisible()
  await expect(page.getByText('Choose a condition.')).toBeVisible()
  const closeGuide = page.getByRole('button', { name: 'Close how-to guide' })
  await expect(closeGuide).toBeFocused()
  await page.locator('.atlas-guide').evaluate((element) => { element.scrollTop = element.scrollHeight })
  const stickyHeader = await page.evaluate(() => {
    const guide = document.querySelector('.atlas-guide').getBoundingClientRect()
    const heading = document.querySelector('.atlas-guide-heading').getBoundingClientRect()
    const close = document.querySelector('[aria-label="Close how-to guide"]').getBoundingClientRect()
    return { guideTop: guide.top, headingTop: heading.top, closeTop: close.top, closeBottom: close.bottom, guideBottom: guide.bottom }
  })
  expect(stickyHeader.headingTop).toBeGreaterThanOrEqual(stickyHeader.guideTop - 1)
  expect(stickyHeader.closeTop).toBeGreaterThanOrEqual(stickyHeader.guideTop)
  expect(stickyHeader.closeBottom).toBeLessThanOrEqual(stickyHeader.guideBottom)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'How to study a condition' })).toHaveCount(0)
  await expect(guideTrigger).toBeFocused()
})

test('atlas history keeps Back inside PalDawn and restores the current mechanism step', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore diabetes' }).click()
  await page.getByRole('button', { name: 'Step 5: Diabetes changes the control loop' }).click()
  await expect(page).toHaveURL(/#atlas\/diabetes\/types-diverge$/)

  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()

  await page.goForward()
  await expect(page.getByRole('heading', { name: 'Diabetes mellitus', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Step 5: Diabetes changes the control loop' })).toHaveAttribute('aria-current', 'step')

  await page.getByRole('button', { name: 'Back to overview' }).click()
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explore diabetes' })).toBeFocused()
  await page.getByRole('button', { name: 'Explore diabetes' }).click()
  await expect(page.getByRole('button', { name: 'Step 5: Diabetes changes the control loop' })).toHaveAttribute('aria-current', 'step')
})

test('rapid repeated Atlas close requests traverse history only once', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore diabetes' }).click()

  const backCalls = await page.evaluate(() => {
    const originalBack = window.history.back.bind(window.history)
    let calls = 0
    window.history.back = () => {
      calls += 1
      originalBack()
    }
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    return calls
  })

  expect(backCalls).toBe(1)
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()
  await page.goForward()
  await expect(page.getByRole('heading', { name: 'Diabetes mellitus', level: 1 })).toBeVisible()
})

test('Escape closes only the topmost Atlas surface and restart returns to the intro', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore diabetes' }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Settings' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Diabetes mellitus', level: 1 })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explore diabetes' })).toBeFocused()

  await page.getByRole('button', { name: 'Explore diabetes' }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Restart voyage' }).click()
  await page.getByRole('button', { name: 'Confirm restart voyage' }).click()
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()
  await expect(page.locator('#intro-title')).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Diabetes mellitus', level: 1 })).toHaveCount(0)
})

test('the final mechanism step closes with a clear next decision', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore diabetes' }).click()
  await page.getByRole('button', { name: 'Step 11: Management supports the feedback loop' }).click()

  await expect(page.getByText('Mechanism complete.')).toBeVisible()
  const chooseAnother = page.getByRole('button', { name: 'Choose another condition' })
  await expect(chooseAnother).toBeEnabled()
  await chooseAnother.click()
  await expect(page.getByRole('complementary', { name: 'Ten starting journeys' })).toBeVisible()
})
