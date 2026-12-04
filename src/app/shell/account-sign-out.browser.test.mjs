import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright'

const origin = process.env.APP_SHELL_TEST_ORIGIN ?? 'http://127.0.0.1:4173'
const user = { id: 'shell-test-user', name: 'Shell Test User', email: 'shell@example.test' }
let browser

before(async () => {
  browser = await chromium.launch()
})

after(async () => {
  await browser?.close()
})

function deferred() {
  let resolve
  const promise = new Promise((complete) => {
    resolve = complete
  })
  return { promise, resolve }
}

for (const firstControl of ['menu', 'page']) {
  for (const status of [204, 503]) {
    void test(`${firstControl} starts sign-out with status ${status}`, async () => {
      const context = await browser.newContext()
      const firstResponse = deferred()
      const retryResponse = deferred()
      try {
        const page = await context.newPage()
        page.setDefaultTimeout(7000)
        let requests = 0
        let signedOut = false
        await page.route('**/api/auth/session', (route) =>
          route.fulfill({
            json: signedOut ? null : { user, expiresAt: '2027-01-01T00:00:00.000Z' },
          }),
        )
        await page.route('**/api/me', (route) => route.fulfill({ json: user }))
        await page.route('**/api/auth/sign-out', async (route) => {
          const attempt = ++requests
          await (attempt === 1 ? firstResponse.promise : retryResponse.promise)
          if (attempt === 1 && status === 503) {
            await route.fulfill({ status, json: { code: 'AUTH_UNAVAILABLE' } })
            return
          }
          signedOut = true
          await route.fulfill({ status: 204 })
        })

        await page.goto(new URL('/account', origin).href)
        await page.locator('main').getByText(user.email, { exact: true }).waitFor()
        const card = page.getByRole('button', { name: /^Account,/ })
        const pageButton = page.locator('main').getByRole('button', { name: /^Sign(?:ing)? out/ })
        const region = await page.getByRole('status').elementHandle()
        await region.evaluate((node) => {
          window.signOutAnnouncements = 0
          let active = false
          new MutationObserver(() => {
            const next = Boolean(node.textContent.trim())
            if (next && !active) window.signOutAnnouncements++
            active = next
          }).observe(node, { childList: true, characterData: true, subtree: true })
        })
        const pressMenu = async () => {
          await card.click()
          await page.getByRole('menuitem', { name: /^Sign(?:ing)? out/ }).click()
        }
        const sent = page.waitForRequest('**/api/auth/sign-out')
        if (firstControl === 'menu') await pressMenu()
        else await pageButton.click()
        await sent

        await page.waitForFunction(() => window.signOutAnnouncements === 1)
        assert.equal(await page.getByRole('status').count(), 1)
        assert.equal(await card.getAttribute('aria-busy'), 'true')
        assert.ok(await pageButton.isDisabled())
        if (firstControl === 'page') {
          await pressMenu()
        } else {
          const bounds = await pageButton.boundingBox()
          assert.ok(bounds)
          await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
        }
        assert.equal(requests, 1)
        firstResponse.resolve()

        if (status === 503) {
          const retry = page.getByRole('button', { name: 'Try signing out again' })
          await retry.waitFor()
          assert.equal(await page.getByText(user.email, { exact: true }).count(), 0)
          assert.equal(await page.evaluate(() => location.pathname), '/account')
          assert.ok(await region.evaluate((node) => node.isConnected))
          assert.equal(await page.getByRole('status').count(), 1)
          await page.waitForFunction(() => !document.querySelector('output')?.textContent.trim())
          const retried = page.waitForRequest('**/api/auth/sign-out')
          await retry.click()
          await retried
          await page.waitForFunction(() => window.signOutAnnouncements === 2)
          assert.equal(await page.getByRole('status').count(), 1)
          assert.ok(await region.evaluate((node) => node.isConnected))
          retryResponse.resolve()
        }

        await page.waitForURL(new URL('/auth/sign-in', origin).href)
        assert.equal(requests, status === 503 ? 2 : 1)
        assert.equal(await page.evaluate(() => window.signOutAnnouncements), status === 503 ? 2 : 1)
      } finally {
        firstResponse.resolve()
        retryResponse.resolve()
        await context.close()
      }
    })
  }
}
