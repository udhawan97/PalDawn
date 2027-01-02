import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const STUDY_KEY = 'paldawn:anatomy-study:v1'

const openTextStudy = async (page) => {
  const trigger = page.getByRole('button', { name: 'Text study', exact: true })
  const active = page.getByRole('button', { name: 'Enable 3D', exact: true })
  await expect(trigger.or(active)).toBeVisible()
  if (await trigger.isVisible()) await trigger.click()
  await expect(active).toBeVisible()
  await expect(page.locator('.study-stage-top')).toContainText(/[1-9].* MESHES \/ MALE/)
}

test.describe.configure({ timeout: 60_000 })

// These storage journeys select Text study on every visit. Let the real click
// finish before the atlas can start a competing 3D load on history traversal.
async function deferAtlasUntilTextStudy(page) {
  await page.route('**/anatomy/models/atlas.json*', async route => {
    await page.getByRole('button', { name: 'Enable 3D', exact: true }).waitFor()
    await route.continue()
  })
}

test('Anatomy study IDs, read marks and unavailable records survive reload and export', async ({ page }) => {
  await page.addInitScript(({ key, value }) => {
    if (window.sessionStorage.getItem('paldawn:test:anatomy-seeded')) return
    window.localStorage.setItem(key, JSON.stringify(value))
    window.sessionStorage.setItem('paldawn:test:anatomy-seeded', 'true')
  }, {
    key: STUDY_KEY,
    value: {
      queue: [{ id: 'function:heart', read: false }, { id: 'retired-topic', read: false }],
      saved: { male: ['FMA7088', 'retired-concept'], female: ['HRA:VH_F_heart'] },
      lastSelection: { male: 'FMA7088', female: null },
    },
  })
  await page.goto('./?study=anatomy&reference=male')

  await expect(page.getByRole('heading', { name: /Know the body/ })).toBeVisible()
  await page.getByRole('button', { name: 'Text study' }).click()
  await expect(page.getByRole('heading', { name: 'heart', exact: true })).toBeVisible()
  await expect(page.getByText('Saved study list (2)')).toBeVisible()
  await expect(page.getByText('1 unavailable saved structure')).toBeVisible()
  await page.getByRole('button', { name: 'Queue (2)' }).click()
  await expect(page.getByText('Unavailable saved reading')).toBeVisible()
  await expect(page.getByText('0 read')).toBeVisible()
  await expect(page.getByText('2 unread')).toBeVisible()
  await page.getByRole('button', { name: 'Unread 2' }).click()
  await expect(page.getByRole('link', { name: /Continue next unread/ })).toHaveAttribute('href', /^https:\/\//)
  await page.getByRole('button', { name: 'All 2' }).click()
  const heartReading = page.locator('.research-queue article').filter({ hasText: 'coordinated heartbeat' })
  await heartReading.getByRole('button', { name: 'Move down' }).click()
  await heartReading.getByRole('button', { name: 'Mark read' }).click()
  await expect(heartReading.getByRole('button', { name: 'Read ✓' })).toBeVisible()

  await page.reload()
  await page.getByRole('button', { name: 'Text study' }).click()
  await page.getByRole('button', { name: 'Queue (2)' }).click()
  await expect(page.getByRole('button', { name: 'Read ✓' })).toBeVisible()
  await expect(page.getByText('Unavailable saved reading')).toBeVisible()

  await page.getByText('Saved Anatomy study & backup').click()
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download Anatomy backup' }).click()
  const backup = JSON.parse(await readFile(await (await downloadEvent).path(), 'utf8'))
  expect(backup.schema_version).toBe(2)
  expect(backup.anatomy_preview).toBe(true)
  expect(backup.study.queue).toEqual([{ id: 'retired-topic', read: false }, { id: 'function:heart', read: true }])
  expect(backup.study.saved.male).toEqual(['FMA7088', 'retired-concept'])
  expect(backup.study.lastSelection.male).toBe('FMA7088')
})

test('Anatomy storage failure keeps the reading in memory and reports the unsaved state', async ({ page }) => {
  await page.addInitScript((key) => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('blocked', 'QuotaExceededError')
      return setItem.call(this, name, value)
    }
  }, STUDY_KEY)
  await page.goto('./?study=anatomy&reference=male')
  await page.getByRole('button', { name: 'Text study' }).click()

  await page.getByRole('button', { name: 'Save this question' }).click()
  await expect(page.getByRole('button', { name: 'Queue (1)' })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'browser storage is unavailable' })).toBeVisible()
})

test('Anatomy clear remains available for a resume-only record', async ({ page }) => {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), {
    key: STUDY_KEY,
    value: {
      queue: [],
      saved: { male: [], female: [] },
      lastSelection: { male: 'FMA7088', female: null },
    },
  })
  await page.goto('./?study=anatomy&reference=male')
  await page.getByRole('button', { name: 'Text study' }).click()
  await page.getByText('Saved Anatomy study & backup').click()
  await page.getByRole('button', { name: 'Clear local Anatomy study' }).click()
  await page.getByRole('button', { name: 'Confirm clear Anatomy study' }).click()
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), STUDY_KEY)).toBeNull()
  await expect(page.getByText('Local Anatomy study cleared.')).toBeVisible()
})

async function seedStudy(page, study) {
  await page.addInitScript(({ key, study }) => {
    if (sessionStorage.getItem('anatomy-regression-seeded')) return
    localStorage.setItem(key, JSON.stringify(study))
    sessionStorage.setItem('anatomy-regression-seeded', 'true')
  }, { key: STUDY_KEY, study })
}

async function anatomyBackup(page) {
  const summary = page.getByText('Saved Anatomy study & backup', { exact: true })
  if (!await summary.evaluate(element => element.parentElement.open)) await summary.click()
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download Anatomy backup' }).click()
  return JSON.parse(await readFile(await (await downloaded).path(), 'utf8')).study
}

test('a full structure list refuses additions without falsely saving or changing its backup', async ({ page }) => {
  const atlas = JSON.parse(await readFile(new URL('../../output/anatomy/models/atlas.json', import.meta.url), 'utf8'))
  const ids = atlas.concepts.filter(concept => concept.id !== 'FMA7088').slice(0, 750).map(concept => concept.id)
  await seedStudy(page, { queue: [], saved: { male: ids, female: [] }, lastSelection: { male: 'FMA7088', female: null } })
  await page.goto('./?study=anatomy&reference=male')
  await page.getByRole('button', { name: 'Text study', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'heart', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Add to study list', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'study list is full (750 structures)' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add to study list', exact: true })).toHaveAttribute('aria-pressed', 'false')
  expect((await anatomyBackup(page)).saved.male).toEqual(ids)
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).saved.male, STUDY_KEY)).toEqual(ids)
  await page.reload()
  await page.getByRole('button', { name: 'Text study', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Add to study list', exact: true })).toHaveAttribute('aria-pressed', 'false')
})

test('a restored full reading queue refuses additions and permits them after a removal', async ({ page }) => {
  const queue = Array.from({ length: 150 }, (_, index) => ({ id: `retired-topic-${index}`, read: index % 2 === 0 }))
  await seedStudy(page, { queue, saved: { male: [], female: [] }, lastSelection: { male: 'FMA7088', female: null } })
  await page.goto('./?study=anatomy&reference=male')
  await page.getByRole('button', { name: 'Text study', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'heart', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Save this question', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'reading queue is full (150 readings)' })).toBeVisible()
  await expect(page.getByText('Reading was not added. Remove a saved reading to make room.', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save this question', exact: true })).toHaveAttribute('aria-pressed', 'false')
  expect((await anatomyBackup(page)).queue).toEqual(queue)
  await page.getByRole('button', { name: 'Queue (150)', exact: true }).click()
  await page.getByRole('button', { name: 'Remove unavailable retired-topic-0', exact: true }).click()
  await page.getByRole('button', { name: 'How it works', exact: true }).click()
  await page.getByRole('button', { name: 'Save this question', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Remove question from queue', exact: true })).toBeVisible()
  const expected = [...queue.slice(1), { id: 'function:heart', read: false }]
  expect((await anatomyBackup(page)).queue).toEqual(expected)
  await page.reload()
  await page.getByRole('button', { name: 'Text study', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Remove question from queue', exact: true })).toBeVisible()
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).queue, STUDY_KEY)).toEqual(expected)
})


// Exercise the production preparation listeners without installing a worker in the test browser.
async function observeUpdatePreparation(page) {
  await page.addInitScript(() => {
    class Worker {
      scriptURL = new URL('sw.js', location.href).href
      postMessage(message) { window.updateReply = message }
    }
    const worker = new Worker()
    const serviceWorker = Object.assign(new EventTarget(), {
      controller: worker, register: async () => ({ waiting: null, addEventListener() {} }),
    })
    Object.defineProperty(window, 'ServiceWorker', { configurable: true, value: Worker })
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: serviceWorker })
    window.sendUpdateMessage = data => {
      const event = new Event('message')
      Object.defineProperties(event, { data: { value: data }, source: { value: worker } })
      serviceWorker.dispatchEvent(event)
    }
  })
}

async function expectVeto(page) {
  await page.evaluate(() => window.sendUpdateMessage({ type: 'PALDAWN_PREPARE_UPDATE', requestId: 'handoff' }))
  await expect.poll(() => page.evaluate(() => window.updateReply)).toEqual({
    type: 'PALDAWN_UPDATE_PREPARED', requestId: 'handoff', ready: false,
  })
  await page.evaluate(() => window.sendUpdateMessage({ type: 'PALDAWN_UPDATE_BLOCKED', requestId: 'handoff', reason: 'unsaved' }))
}

test('unsaved First Light notes veto an update from Anatomy and survive the return trip', async ({ page }) => {
  await observeUpdatePreparation(page)
  await deferAtlasUntilTextStudy(page)
  await page.addInitScript(() => {
    localStorage.setItem('paldawn:settings:v1', JSON.stringify({ version: 1, state: { textVoyagePreferred: true } }))
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === 'paldawn:workspace:v1') throw new DOMException('blocked', 'QuotaExceededError')
      return setItem.call(this, name, value)
    }
  })
  await page.goto('./')
  const myStudy = page.getByRole('button', { name: 'My study', exact: true })
  const note = page.getByLabel('Private note for Approach')
  await myStudy.click()
  await note.fill('Fictional draft kept in this tab')
  await expect(page.getByRole('button', { name: 'Retry saving', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Explore the body', exact: true }).click()
  await openTextStudy(page)
  await expectVeto(page)
  await page.getByRole('button', { name: /Back to PalDawn/ }).click()
  await myStudy.click()
  await expect(note).toHaveValue('Fictional draft kept in this tab')
  await expect(page.getByRole('button', { name: 'Retry saving', exact: true })).toBeVisible()
})

test('unsaved Anatomy work survives Back and a disease-pathway round trip', async ({ page }) => {
  await observeUpdatePreparation(page)
  await deferAtlasUntilTextStudy(page)
  await seedStudy(page, { queue: [], saved: { male: [], female: [] }, lastSelection: { male: 'FMA7088', female: null } })
  await page.goto('./?study=anatomy&reference=male')
  await openTextStudy(page)
  await expect(page.getByRole('heading', { name: 'heart', exact: true })).toBeVisible()
  await page.evaluate(key => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('blocked', 'QuotaExceededError')
      return setItem.call(this, name, value)
    }
  }, STUDY_KEY)
  await page.getByRole('button', { name: 'Add to study list', exact: true }).click()
  await page.getByRole('button', { name: 'Save this question', exact: true }).click()
  await page.getByRole('button', { name: 'Queue (1)', exact: true }).click()
  await page.getByRole('button', { name: 'Mark read', exact: true }).click()
  for (const exit of ['back', 'disease']) {
    if (exit === 'back') {
      await page.getByRole('button', { name: 'Back to PalDawn', exact: false }).click()
      await expect(page.getByRole('button', { name: 'Explore the body', exact: true })).toBeVisible()
      await expectVeto(page)
    } else {
      await page.getByText(/Existing PalDawn disease pathways/).click()
      await page.locator('.study-lesson button').first().click()
    }
    await page.goBack()
    await openTextStudy(page)
    await expect(page.getByRole('button', { name: 'Remove from study list', exact: true })).toBeVisible()
    await expect(page.locator('.study-storage-status')).toHaveAttribute('data-persisted', 'false')
    await expect(page.locator('.study-storage-status')).toContainText(/could not be saved|browser storage is unavailable/)
    await page.getByRole('button', { name: 'Queue (1)', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Read ✓', exact: true })).toBeVisible()
    const backup = await anatomyBackup(page)
    expect(backup.saved.male).toContain('FMA7088')
    expect(backup.queue).toEqual([{ id: 'function:heart', read: true }])
  }
})

test('Anatomy replacement and clear remain authoritative after view changes', async ({ page }) => {
  await deferAtlasUntilTextStudy(page)
  const start = performance.now()
  const roundTrip = async (operation) => {
    await page.getByRole('button', { name: 'Back to PalDawn', exact: false }).click()
    await expect(page).toHaveURL('./?reference=male')
    await page.goBack()
    await expect(page).toHaveURL('./?study=anatomy&reference=male')
    await openTextStudy(page)
    if (process.env.CI) console.info(`Anatomy returned after ${operation}: ${Math.round(performance.now() - start)}ms`)
  }
  await page.goto('./?study=anatomy&reference=male')
  await openTextStudy(page)
  await page.getByText('Saved Anatomy study & backup', { exact: true }).click()
  const study = { queue: [{ id: 'function:heart', read: true }], saved: { male: ['FMA7088'], female: [] }, lastSelection: { male: 'FMA7088', female: null } }
  await page.locator('#anatomy-study-import').setInputFiles({ name: 'study.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ schema_version: 2, local_only: true, anatomy_preview: true, study })) })
  await page.getByRole('button', { name: 'Confirm backup replacement', exact: true }).click()
  await expect(page.getByText('Anatomy study backup restored in this browser.', { exact: true })).toBeVisible()
  await roundTrip('replacement')
  await expect(page.getByRole('heading', { name: 'heart', exact: true })).toBeVisible()
  expect(await anatomyBackup(page)).toEqual(study)
  await page.getByRole('button', { name: 'Clear local Anatomy study', exact: true }).click()
  await page.getByRole('button', { name: 'Confirm clear Anatomy study', exact: true }).click()
  await roundTrip('clear')
  await expect(page.getByRole('button', { name: 'Queue (0)', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add to study list', exact: true })).toBeVisible()
  expect(await page.evaluate(key => localStorage.getItem(key), STUDY_KEY)).toBeNull()
})

test('a condition structure opens the matching Anatomy reference and returns to the pathway', async ({ page }) => {
  // Both Linux engines can stall during 3D switches. Bound each action separately from the round trip.
  if (process.platform === 'linux') {
    test.setTimeout(120_000)
    page.setDefaultTimeout(60_000)
  }
  const inventory = page.locator('.study-stage-top')
  const expectAtlas = process.platform === 'linux' ? expect.configure({ timeout: 60_000 }) : expect
  const expectHighDetail = async () => {
    // The inventory can arrive long before the first complete frame.
    await page.locator('.study-stage canvas').waitFor({ state: 'visible' })
    await expectAtlas(page.getByRole('button', { name: 'High detail', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expectAtlas(page.getByRole('button', { name: 'Guided tour', exact: true })).toBeEnabled()
  }
  const start = performance.now()
  const mark = step => { if (process.env.CI) console.info(`Anatomy ${step}: ${Math.round(performance.now() - start)}ms`) }
  await page.goto('./?study=journeys#atlas/lower-respiratory-infection/arrival?part=lungs')
  await expect(page.getByRole('heading', { name: 'Lower respiratory infection' })).toBeVisible()

  await page.getByRole('button', { name: 'Explore lungs in Anatomy Lab ↗' }).click()
  await expectAtlas(inventory).toContainText(/[1-9].* MESHES \/ MALE/)
  await expectAtlas(page.getByRole('heading', { name: 'right lung', exact: true })).toBeVisible()
  await expectAtlas(page.getByText(/FMA7309/)).toBeVisible()
  await expectHighDetail()

  mark('lungs opened')
  await page.getByRole('button', { name: 'Female reference', exact: true }).click()
  mark('Female click returned')
  await expectAtlas(inventory).toContainText(/[1-9].* MESHES \/ FEMALE/)
  await expectAtlas(page.getByText(/HRA:VH_F_lungs/)).toBeVisible()
  await expectHighDetail()
  mark('female reference')
  await page.getByRole('button', { name: 'Male reference', exact: true }).click()
  mark('Male click returned')
  await expectAtlas(inventory).toContainText(/[1-9].* MESHES \/ MALE/)
  await expectAtlas(page.getByText(/FMA7309/)).toBeVisible()
  await expectHighDetail()

  mark('male reference, starting Back')
  await page.getByRole('button', { name: /Back to PalDawn/ }).click()
  mark('Back clicked')
  await expect(page.getByRole('heading', { name: 'Lower respiratory infection' })).toBeVisible()
  await expect(page).toHaveURL(/#atlas\/lower-respiratory-infection\/arrival\?part=lungs$/)

  mark('pathway restored')
  await page.getByRole('button', { name: 'Immune system', exact: true }).click()
  await expect(page.getByRole('button', { name: /Explore immune system in Anatomy Lab/ })).toHaveCount(0)
})

test('reloading a structure keeps its source ID and a linked lesson replaces the previous condition', async ({ page }) => {
  await page.goto('./#atlas/lower-respiratory-infection/arrival?part=lungs')
  await page.getByRole('button', { name: /Explore lungs in Anatomy Lab/ }).click()
  await page.getByRole('heading', { name: 'right lung', exact: true }).waitFor()
  await page.reload()
  await expect(page.getByText(/FMA7309/)).toBeVisible()
  await page.getByText(/Existing PalDawn disease pathways/).click()
  await page.locator('.study-lesson button').filter({ hasText: 'COVID-19' }).first().click()
  await expect(page).toHaveURL(/#atlas\/covid-19\//)
  await expect(page.getByRole('heading', { name: 'COVID-19', exact: true })).toBeVisible()
})

test('returning from Text study waits for the new High detail frame', async ({ page }) => {
  const canvas = page.locator('.study-stage canvas')
  const tour = page.getByRole('button', { name: 'Guided tour', exact: true })
  const recall = page.getByRole('button', { name: 'Identify a structure', exact: true })
  const loading = page.getByRole('status').filter({ hasText: 'Loading reference anatomy' })
  await page.goto('./?study=anatomy&reference=female')
  await canvas.waitFor({ state: 'visible' })
  await expect(page.getByRole('button', { name: 'High detail', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Text study', exact: true }).click()

  // Keep the first progress callback from hiding stale readiness from the previous frame.
  const { promise, resolve } = Promise.withResolvers()
  await page.route('**/anatomy/models/female-*.bin*', async route => { await promise; await route.continue() })
  try {
    await page.getByRole('button', { name: 'Enable 3D', exact: true }).click()
    await expect(loading).toHaveText('Loading reference anatomy · 0%')
    await expect(canvas).toBeHidden()
    await expect(tour).toBeDisabled()
    await expect(recall).toBeDisabled()
  } finally { resolve() }
  await canvas.waitFor({ state: 'visible' })
  await expect(loading).toHaveCount(0)
  await expect(tour).toBeEnabled()
  await expect(recall).toBeEnabled()
})

test('lung infection keeps the selected reference, opens an expandable model and offers a drawing', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('./')
  await page.getByRole('group', { name: 'Preview reference' }).getByRole('button', { name: 'Female', exact: true }).click()
  await page.getByRole('button', { name: 'Open lung infection' }).click()
  const stage = page.getByRole('region', { name: 'Organ study' })
  await expect(stage).toHaveAttribute('data-focus-part', 'lungs')
  await expect(stage.getByRole('button', { name: '3D model' })).toHaveAttribute('aria-pressed', 'true')
  await expect(stage.getByRole('button', { name: 'Female', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const canvas = stage.locator('canvas')
  await expect(canvas).toBeVisible({ timeout: 60_000 })
  const separate = stage.getByRole('slider', { name: /Separate pieces/ })
  await stage.getByRole('button', { name: 'Expand', exact: true }).click()
  await expect(separate).toHaveValue('100')
  await stage.getByRole('button', { name: 'Reassemble', exact: true }).click()
  await expect(separate).toHaveValue('0')
  await separate.fill('75')
  await expect(separate).toHaveValue('75')
  await stage.getByRole('button', { name: 'Whole body' }).click()
  await expect(stage.getByRole('slider', { name: /Separate anatomy/ })).toHaveValue('0')
  await stage.getByRole('button', { name: 'Organ view' }).click()
  await expect(separate).toHaveValue('0')
  await stage.getByRole('button', { name: 'Drawing', exact: true }).click()
  await expect(stage.getByRole('img', { name: /^Lungs\./ })).toBeVisible()
  await expect(canvas).toHaveCount(0)
  await stage.getByRole('button', { name: '3D model' }).click()
  await expect(stage.getByRole('button', { name: 'Female', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await stage.getByRole('button', { name: 'Male', exact: true }).click()
  await expect(stage.getByRole('button', { name: 'Male', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(canvas).toBeVisible({ timeout: 60_000 })
  await expect(separate).toHaveValue('0')
  await expect(stage.getByText(/Two unplaced fragments omitted/)).toBeVisible()
  await stage.getByRole('button', { name: 'Expand', exact: true }).click()
  await expect(separate).toHaveValue('100')
})

test('a picked lung segment can be isolated and restored with the keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./?reference=female#atlas/lower-respiratory-infection/arrival?part=lungs')
  const stage = page.getByRole('region', { name: 'Organ study' })
  const canvas = stage.locator('canvas')
  await expect(canvas).toBeVisible({ timeout: 45_000 })
  const { width, height } = await canvas.boundingBox()
  await canvas.click({ position: { x: width * .45, y: height * .56 } })
  const isolate = stage.getByRole('button', { name: 'Isolate', exact: true })
  await expect(isolate).toBeVisible()
  await isolate.press('Enter')
  await expect(stage.getByText(/1 mesh$/)).toBeVisible()
  await canvas.press('ArrowRight')
  await expect(stage).toHaveAttribute('data-phase-detail', 'arrival')
  await stage.getByRole('button', { name: 'Restore view', exact: true }).press('Enter')
  await expect(stage.getByRole('button', { name: 'Expand', exact: true })).toBeVisible()
  await expect(stage.getByRole('button', { name: 'Rotate', exact: true })).toBeDisabled()
})

test('candidate Explore body has one history entry and Back returns to the interactive home', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()
  await page.getByRole('button', { name: 'Explore body' }).click()
  await expect(page.getByRole('heading', { name: /Know the body/ })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()
  await expect(page).toHaveURL('./')
  await expect(page.getByRole('combobox', { name: 'Choose an organ' })).toBeVisible()
})

test('candidate primary hashes override legacy study queries', async ({ page, browserName }) => {
  await page.goto('./?study=anatomy#home')
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })).toBeVisible()

  await page.goto('./?study=anatomy#conditions')
  await expect(page.getByRole('dialog', { name: /Fifty conditions/i })).toBeVisible()
  await expect(page).toHaveURL(/#conditions$/)

  await page.goto('./#study')
  await expect(page.getByRole('heading', { name: 'Compare, note, and continue.' })).toBeVisible()

  await page.goto('./#body')
  await expect(page.getByRole('heading', { name: /Know the body/ })).toBeVisible()
  await page.getByRole('button', { name: /Back to PalDawn/ }).click()
  await expect(page).toHaveURL('./')
  const landing = page.getByRole('heading', { name: 'Enter the body. Follow what happens next.' })
  const render = browserName === 'webkit' && process.platform === 'linux' ? { timeout: 45_000 } : {}
  await expect(landing).toBeVisible(render)
  await page.reload()
  await expect(page).toHaveURL('./')
  await expect(landing).toBeVisible(render)
})

test('female layers animate and preserve the original HRA view across reload', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('./?reference=female')
  const sources = page.getByRole('combobox', { name: 'Female anatomy sources' })
  const canvas = page.locator('.figure-canvas canvas')
  const separate = page.getByRole('slider', { name: /Separate anatomy/ })
  await expect(sources).toHaveValue('full')
  await expect(page.locator('.figure-tools')).toContainText('2,493 meshes')
  await expect(page.locator('.figure-tools')).toContainText('1,360 male-derived meshes')
  await expect(canvas).toBeVisible({ timeout: 90_000 })
  await page.getByRole('button', { name: 'Rotate', exact: true }).click()
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.getByRole('button', { name: 'Expand', exact: true }).click()
  await expect(separate).toHaveValue('100')
  await page.getByRole('button', { name: 'Reassemble', exact: true }).click()
  await expect(separate).toHaveValue('0')
  await sources.selectOption('female')
  await expect(page.locator('.figure-tools')).toContainText('1,133 meshes')
  await expect(page.locator('.figure-tools')).toContainText('Estimated finger joint boundaries')
  await expect(canvas).toBeVisible({ timeout: 90_000 })
  await expect(page).toHaveURL(/layers=female/)
  await sources.selectOption('hra')
  await expect(page.locator('.figure-tools')).toContainText('888 meshes')
  await expect(page.locator('.figure-tools')).not.toContainText('Estimated finger joint boundaries')
  await page.reload()
  await expect(sources).toHaveValue('hra')
  await expect(canvas).toBeVisible({ timeout: 70_000 })
  await expect(page.locator('.figure-tools')).toContainText('Original HRA')
})

test('fitted structures have their own study cards without changing HRA membership', async ({ page }) => {
  await page.route('**/anatomy/models/atlas-female*.json*', async route => {
    await page.getByRole('button', { name: 'Enable 3D', exact: true }).waitFor()
    await route.continue()
  })
  await page.goto('./?reference=female&study=anatomy')
  await page.getByRole('button', { name: 'Text study', exact: true }).click()
  const sources = page.getByRole('combobox', { name: 'Female anatomy sources' })
  const field = page.getByLabel('Find a structure')
  await field.fill('rib cage')
  await expect(page.locator('.study-results')).toContainText('41 pieces')
  await expect(page.locator('.study-scope')).toContainText('1,360 male-derived meshes out of 2,493')
  await expect(page.locator('.study-results')).toContainText('Female sources and male fits')
  await field.fill('FMA34682')
  await page.getByRole('button', { name: /Acromial part of right deltoid/i }).click()
  await expect(page.locator('.study-meta')).toContainText('MuscleMap · Estimated deltoid boundaries')
  await field.fill('FMA4754')
  await page.locator('.study-results button').filter({ hasText: 'FMA4754' }).click()
  await expect(page.locator('.study-meta')).toContainText('Fitted from male BodyParts3D')
  await sources.selectOption('female')
  await expect(page.locator('.study-count')).toContainText('1,501 concepts · 1,133 source meshes')
  const fingerSource = 'Female CT · BoneHub · Estimated finger joint boundaries'
  for (const side of ['Left', 'Right']) {
    const bones = [[side + ' humerus', 'Female CT · Utah'], [side + ' radius', 'Female CT · Vienna'], [side + ' ulna', 'Female CT · Vienna']]
    for (const digit of ['thumb', 'index finger', 'middle finger', 'ring finger', 'little finger']) {
      for (const level of ['Proximal', 'Middle', 'Distal']) {
        if (digit === 'thumb' && level === 'Middle') continue
        bones.push([`${level} phalanx of ${side.toLowerCase()} ${digit}`, fingerSource])
      }
    }
    for (const [name, source] of bones) {
      await field.fill(name)
      const result = page.locator('.study-results button').filter({ has: page.getByText(name, { exact: true }) })
      await expect(result).toContainText(source)
      await result.click()
      await expect(page.locator('.study-inspector > h2')).toHaveText(name)
      await expect(page.locator('.study-meta')).toContainText(source + ' · 1 source mesh')
    }
    const hand = side.toLowerCase() + ' hand'
    await field.fill(hand)
    await page.locator('.study-results').getByText(hand, { exact: true }).click()
    await expect(page.locator('.study-meta')).toContainText(fingerSource + ' · 19 source meshes')
  }
  await field.fill('FMA60328')
  await page.locator('.study-results').getByText('left little finger', { exact: true }).click()
  await expect(page.locator('.study-meta')).toContainText('3 source meshes')
  for (const [code, origin] of [['FMA22552', 'Denver'], ['FMA7987', 'BoneHub'], ['FMA7148', 'TotalSegmentator'], ['FMA7486', 'HRA female v1.10']]) {
    await field.fill(code)
    await expect(field).toHaveValue(code)
    await page.locator('.study-results button').filter({ hasText: code }).click()
    await expect(page.getByRole('complementary', { name: 'Structure study' }).getByRole('heading', { level: 2 })).toBeFocused()
    await expect(page.locator('.study-meta')).toContainText(origin)
  }
  await sources.selectOption('female')
  await expect(field).toHaveValue('FMA7486')
  await sources.selectOption('hra')
  await expect(page.locator('.study-count')).toContainText('888 source meshes')
  await field.fill('FMA34682')
  await expect(page.getByText(/No structures match/)).toBeVisible()
  await field.fill('HRA:VH_F_heart')
  await expect(page.locator('.study-results')).toContainText('HRA:VH_F_heart')
  await sources.selectOption('full')
  await expect(page.locator('.study-count')).toContainText('2,493 source meshes')
  await field.fill('HRA:VH_F_heart')
  await expect(page.locator('.study-results')).toContainText('HRA:VH_F_heart')
})

test('a direct hand link opens the right reference, persists on reload and clears on a new selection', async ({ page }) => {
  await page.goto('./?reference=female&layers=female&study=anatomy&structure=FMA9714')
  const selected = page.locator('.study-inspector > h2')
  await expect(selected).toHaveText('left hand')
  await expect(page.locator('.study-meta')).toContainText('19 source meshes')
  await page.reload()
  await expect(selected).toHaveText('left hand')
  await page.getByRole('button', { name: 'Text study', exact: true }).click()
  await page.getByLabel('Find a structure').fill('FMA23130')
  await page.locator('.study-results button').filter({ hasText: 'FMA23130' }).click()
  await expect(selected).toHaveText('Right humerus')
  await expect(page).not.toHaveURL(/structure=/)
  await page.reload()
  await expect(selected).toHaveText('Right humerus')
  await page.setViewportSize({ width: 320, height: 680 })
  const female = await page.getByRole('button', { name: 'Female reference' }).boundingBox()
  const back = await page.getByRole('button', { name: 'Back to PalDawn' }).boundingBox()
  expect(female.x + female.width).toBeLessThanOrEqual(back.x)
})

test('female regional studies isolate complete selections and disclose estimated surfaces', async ({ page }) => {
  await page.goto('./?reference=female&layers=female&study=anatomy&structure=Region:neck')
  const region = page.getByRole('combobox', { name: 'Study a region' })
  const meta = page.locator('.study-meta')
  await expect(region).toHaveValue('Region:neck')
  await expect(meta).toContainText('18 source meshes')
  await page.getByRole('button', { name: 'Text study', exact: true }).click()
  for (const [id, note] of [['shoulder','Estimated deltoid boundaries'], ['iliac','Estimated vessel boundaries'], ['portal','Estimated portal branches']]) {
    await region.selectOption('Region:' + id)
    await expect(meta).toContainText(note)
    await expect(page.locator('.study-stage-top')).toContainText('ISOLATED')
  }
  await page.reload()
  await expect(region).toHaveValue('Region:portal')
  await expect(meta).toContainText('9 source meshes')
  await expect(page.locator('.study-stage-top')).toContainText('ISOLATED')
  await page.getByRole('button', { name: 'Show surroundings', exact: true }).click()
  await expect(page.locator('.study-stage-top')).toContainText('REFERENCE ANATOMY')
  await page.getByText('Saved Anatomy study & backup', { exact: true }).click()
  const study = { queue: [], saved: { male: [], female: ['Region:neck'] }, lastSelection: { male: null, female: 'Region:neck' } }
  await page.locator('#anatomy-study-import').setInputFiles({ name: 'study.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ schema_version: 2, local_only: true, anatomy_preview: true, study })) })
  await page.getByRole('button', { name: 'Confirm backup replacement', exact: true }).click()
  await expect(region).toHaveValue('Region:neck')
  await expect(page.locator('.study-stage-top')).toContainText('ISOLATED')
  await page.getByLabel('Female anatomy sources').selectOption('hra')
  await expect(region).toHaveCount(0)
})
