import { chromium, expect, test } from '@playwright/test';
import { WEB_URL } from './config';
import { closeTrackedContexts, openChat, pair, PLAYING } from './support';

const TRACK_SPY = `
(() => {
  window.__tracks = [];
  window.__pcs = [];
  const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    const stream = await original(constraints);
    window.__tracks.push(...stream.getTracks());
    return stream;
  };
  const Original = window.RTCPeerConnection;
  window.RTCPeerConnection = function (...args) {
    const pc = new Original(...args);
    window.__pcs.push(pc);
    return pc;
  };
  window.RTCPeerConnection.prototype = Original.prototype;
})();
`;

test.afterEach(closeTrackedContexts);

test.describe('video chat', () => {
  test('two browsers establish a real WebRTC call', async ({ browser }) => {
    const [a, b] = await pair(browser, 'video');
    await a.page.waitForFunction(PLAYING, "Stranger's video", { timeout: 25_000 });
    await b.page.waitForFunction(PLAYING, "Stranger's video", { timeout: 25_000 });
    await expect(a.page.getByText('Connecting video…')).toBeHidden();
  });

  test('mute and camera-off reach the partner', async ({ browser }) => {
    const [a, b] = await pair(browser, 'video');
    await a.page.waitForFunction(PLAYING, "Stranger's video", { timeout: 25_000 });
    await a.page.getByRole('button', { name: 'Mute microphone' }).click();
    await expect(b.page.getByText('Stranger is muted')).toBeVisible();
    await a.page.getByRole('button', { name: 'Turn camera off' }).click();
    await expect(b.page.getByText('The stranger turned off their camera')).toBeVisible();
    await a.page.getByRole('button', { name: 'Unmute microphone' }).click();
    await expect(b.page.getByText('Stranger is muted')).toBeHidden();
  });

  test('leaving the page stops the camera and closes the call', async ({ browser }) => {
    const [a] = await pair(browser, 'video');
    await a.context.addInitScript(TRACK_SPY);
    await a.page.reload();
    await expect(a.page.getByRole('button', { name: 'Start', exact: true })).toBeEnabled({ timeout: 15_000 });
    const live = () => a.page.evaluate(() => (window as unknown as { __tracks: MediaStreamTrack[] }).__tracks.filter((t) => t.readyState === 'live').length);
    expect(await live()).toBeGreaterThan(0);
    await a.page.getByRole('link', { name: 'Stranger Chat home' }).click();
    await expect(a.page).toHaveURL(`${WEB_URL}/`);
    await expect.poll(live).toBe(0);
    const open = await a.page.evaluate(
      () => (window as unknown as { __pcs: RTCPeerConnection[] }).__pcs.filter((pc) => pc.connectionState !== 'closed').length,
    );
    expect(open).toBe(0);
  });

  test('video matchmaking never starts without camera permission', async () => {
    const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--deny-permission-prompts'] });
    try {
      const page = await (await browser.newContext({ baseURL: WEB_URL })).newPage();
      await page.goto('/chat/video');
      await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeDisabled();
      await page.getByRole('button', { name: 'Allow camera & mic' }).click();
      await expect(page.getByText('Access was blocked')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeDisabled();
      await expect(page.getByRole('link', { name: 'Use text chat' })).toBeVisible();
    } finally {
      await browser.close();
    }
  });

  test('text users and video users are never matched together', async ({ browser }) => {
    const video = await openChat(browser, 'video');
    const text = await openChat(browser, 'text');
    await video.page.getByRole('button', { name: 'Start', exact: true }).click();
    if (await video.page.getByRole('button', { name: 'Yes, I am 18+' }).isVisible()) {
      await video.page.getByRole('button', { name: 'Yes, I am 18+' }).click();
    }
    await text.page.getByRole('button', { name: 'Start', exact: true }).click();
    if (await text.page.getByRole('button', { name: 'Yes, I am 18+' }).isVisible()) {
      await text.page.getByRole('button', { name: 'Yes, I am 18+' }).click();
    }
    await text.page.waitForTimeout(3_000);
    await expect(video.page.getByText('Looking for a stranger').first()).toBeVisible();
    await expect(text.page.getByText('Looking for a stranger').first()).toBeVisible();
  });
});
