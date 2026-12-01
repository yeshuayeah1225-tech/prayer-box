import { expect, test } from '@playwright/test';

async function intercept(page) {
  const forms = [];
  await page.route('https://**/*', route => route.abort());
  await page.route('https://prayer-test.invalid/exec**', route => {
    if (route.request().method() === 'POST') {
      forms.push(new URLSearchParams(route.request().postData()));
      return route.fulfill({ status: 200, body: 'OK' });
    }
    const query = new URL(route.request().url()).searchParams;
    const received = forms.some(form => form.get('requestId') === query.get('requestId'));
    return route.fulfill({ contentType: 'application/javascript', body: `${query.get('callback')}(${JSON.stringify({ received })});` });
  });
  return forms;
}

for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
  test(`prayer layout at ${width}px`, async ({ page }, info) => {
    await intercept(page);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('form')).toBeVisible();
    const metrics = await page.locator('main').evaluate(main => {
      const rect = main.getBoundingClientRect();
      return { center: Math.abs(rect.left - (innerWidth - rect.right)), overflow: document.documentElement.scrollWidth - innerWidth };
    });
    expect(metrics.center).toBeLessThanOrEqual(2);
    expect(metrics.overflow).toBeLessThanOrEqual(1);
    await expect(page.locator('footer a[href$="privacy.html"]')).toBeVisible();
    expect(errors).toEqual([]);
    await page.screenshot({ path: info.outputPath('layout.png'), fullPage: true });
  });
}

for (const mode of ['anonymous', 'named']) {
  test(`submits ${mode} prayer once and waits for receipt`, async ({ page }) => {
    const forms = await intercept(page);
    await page.goto('/');
    const button = page.locator('form button');
    await expect(button).toBeDisabled();
    await page.locator('#message').fill('synthetic acceptance test');
    if (mode === 'named') {
      await page.locator('input[value=named]').check();
      await expect(button).toBeDisabled();
      await page.locator('#name').fill('Test fixture');
    }
    await button.click();
    await expect(page.locator('.success-page')).toBeVisible();
    expect(forms).toHaveLength(1);
    expect(forms[0].get('mode')).toBe(mode);
    expect(forms[0].get('name')).toBe(mode === 'named' ? 'Test fixture' : null);
    await expect(page.locator('footer a[href$="privacy.html"]')).toBeVisible();
  });
}

test('back to top stays inside the white container at the footer', async ({ page }) => {
  await intercept(page);
  await page.setViewportSize({ width: 390, height: 300 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const top = page.locator('.totop');
  await expect(top).toBeVisible();
  const button = await top.boundingBox();
  const main = await page.locator('main').boundingBox();
  expect(button.x).toBeGreaterThanOrEqual(main.x);
  expect(button.x + button.width).toBeLessThanOrEqual(main.x + main.width);
  expect(button.y + button.height).toBeLessThanOrEqual(main.y + main.height + 1);
  await top.click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});
