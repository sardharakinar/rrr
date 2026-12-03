import { expect, test, type Page } from '@playwright/test';
import { closeTrackedContexts, pair, PLAYING } from './support';

test.afterEach(closeTrackedContexts);

const SPY = `
(() => {
  window.__pcs = [];
  const Original = window.RTCPeerConnection;
  window.RTCPeerConnection = function (...args) {
    const pc = new Original(...args);
    window.__pcs.push(pc);
    return pc;
  };
  window.RTCPeerConnection.prototype = Original.prototype;
})();
`;

async function inbound(page: Page) {
  return page.evaluate(async () => {
    const pcs = (window as unknown as { __pcs: RTCPeerConnection[] }).__pcs.filter((pc) => pc.connectionState === 'connected');
    const pc = pcs.at(-1);
    if (!pc) {
      return null;
    }
    const stats = await pc.getStats();
    let video = 0;
    let audio = 0;
    let width = 0;
    let height = 0;
    let fps = 0;
    stats.forEach((report) => {
      if (report.type === 'inbound-rtp' && report.kind === 'video') {
        video = report.bytesReceived;
        width = report.frameWidth ?? 0;
        height = report.frameHeight ?? 0;
        fps = report.framesPerSecond ?? 0;
      }
      if (report.type === 'inbound-rtp' && report.kind === 'audio') {
        audio = report.bytesReceived;
      }
    });
    return { video, audio, width, height, fps, at: performance.now() };
  });
}

test('a 720p call stays within the configured bitrate budget', async ({ browser }) => {
  const [a, b] = await pair(browser, 'video');
  void b;
  await a.context.addInitScript(SPY);
  await b.context.addInitScript(SPY);
  await a.page.reload();
  await b.page.reload();
  for (const user of [a, b]) {
    await expect(user.page.getByRole('button', { name: 'Start', exact: true })).toBeEnabled({ timeout: 15_000 });
    await user.page.getByRole('button', { name: 'Start', exact: true }).click();
    if (await user.page.getByRole('button', { name: 'Yes, I am 18+' }).isVisible()) {
      await user.page.getByRole('button', { name: 'Yes, I am 18+' }).click();
    }
  }
  await a.page.waitForFunction(PLAYING, "Stranger's video", { timeout: 25_000 });
  await a.page.waitForTimeout(8_000);
  const first = await inbound(a.page);
  await a.page.waitForTimeout(10_000);
  const second = await inbound(a.page);
  expect(first && second).toBeTruthy();
  if (!first || !second) {
    return;
  }
  const seconds = (second.at - first.at) / 1000;
  const videoKbps = Math.round(((second.video - first.video) * 8) / 1000 / seconds);
  const audioKbps = Math.round(((second.audio - first.audio) * 8) / 1000 / seconds);
  const result = { videoKbps, audioKbps, totalKbps: videoKbps + audioKbps, resolution: `${second.width}x${second.height}`, fps: second.fps };
  test.info().annotations.push({ type: 'bitrate', description: JSON.stringify(result) });
  console.log('CALL BITRATE', JSON.stringify(result));
  const cap = await a.page.evaluate(() => {
    const pc = (window as unknown as { __pcs: RTCPeerConnection[] }).__pcs.filter((p) => p.connectionState === 'connected').at(-1);
    const sender = pc?.getSenders().find((s) => s.track?.kind === 'video');
    return sender?.getParameters().encodings[0]?.maxBitrate ?? null;
  });
  expect(cap).toBe(1_500_000);
  expect(videoKbps).toBeGreaterThan(100);
  expect(result.totalKbps).toBeLessThanOrEqual(1_800);
});
