// Run after npm test and Expo web export with LANDSCAPE=1.
const assert = require('node:assert/strict');
const { defaultStats, balance } = require('../.test-build/src/config/balance');
const { newGame, startShift, tick, operateSlot, settle, nextDay, cookTiming } = require('../.test-build/src/engine/game');
const { encodeGame } = require('../.test-build/src/stores/checkpoint');
const { collectTitles } = require('../.test-build/src/engine/progression');

module.exports = async (page, url, snapshot) => {
  const sizes = [[568, 320], [667, 375], [844, 390], [932, 430], [1024, 768]];
  const button = name => page.getByRole('button', { name, exact: true });
  const capture = async (screen, controls) => {
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(250);
      for (const control of controls) {
        const box = await control.boundingBox();
        assert.ok(box && box.x >= 0 && box.y >= 0 && box.width >= 44 && box.height >= 44 &&
          box.x + box.width <= width + 0.5 && box.y + box.height <= height + 0.5,
          [screen, width, control, JSON.stringify(box)].join(' '));
      }
      await snapshot(screen + '-' + width + 'x' + height);
    }
  };
  const seed = async (save, shift) => {
    const titles = collectTitles({}, save, '2026-12-13').collection;
    await page.evaluate(data => localStorage.setItem('winter-stall.save', data), encodeGame(save, titles, shift));
    await page.goto(url + '/game');
  };
  page.setDefaultTimeout(10000);
  await page.goto(url);
  await button('새로운 게임').waitFor();
  await capture('title', [button('새로운 게임')]);
  let save = newGame({ owner: '겨울', shop: '눈꽃 붕어빵', stats: defaultStats });
  await seed(save);
  await button('영업 시작').waitFor();
  await capture('prep', [button('영업 시작'), button('설정')]);
  if (process.env.LANDSCAPE === 'dev') {
    await button('설정').click();
    await page.getByRole('button', { name: /가게 관리/ }).click();
    await capture('shop', [button('닫기')]);
  }

  // Inject only the visit times. The game still generates the orders and cooks the batch.
  let shift = { ...startShift(save), arrivals: [1, 2, 3, 4, 5], returnVisits: {} };
  const press = (index, ingredient) => { shift = operateSlot(save, shift, index, ingredient); };
  const fill = i => ['batter', 'beans', 'batter'].forEach(id => press(i, id));
  const side = cookTiming(save.currentStats.cooking).ready + 200;
  let draw = 0;
  const advance = () => { shift = tick(save, shift, side, () => (++draw * 0.37) % 1); };
  [0, 1, 2].forEach(fill);
  advance();
  for (const i of [0, 1, 2]) press(i);
  fill(3);
  advance();
  press(0);
  press(1);
  press(4, 'batter');
  await seed(save, shift);
  await button('영업 재개').waitFor();
  const slots = page.getByRole('button', { name: /^\d+번 슬롯/ });
  const orders = page.getByRole('button', { name: /번째 주문/ });
  assert.equal(await slots.count(), 6);
  assert.equal(await orders.count(), balance.customer.queueLimit);
  await capture('service', [...await slots.all(), ...await orders.all(), button('영업 재개'), button('영업 마감')]);

  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 2000));
  await button('영업 재개').click();
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.clock.runFor(1000);
  }
  await button('일시 정지').click();
  const elapsed = await page.evaluate(() => JSON.parse(localStorage.getItem('winter-stall.save')).shift.elapsed);
  assert.ok(Math.abs(elapsed - shift.elapsed - 5000) <= 101, 'elapsed after resize ' + (elapsed - shift.elapsed));
  await page.clock.resume();
  await page.reload();
  await button('영업 재개').waitFor();

  // Exercise a real year boundary with enough fixture cash for 60 days of expenses.
  save.cash = 900000;
  for (let day = 1; day <= 60; day++) {
    save = settle(save, startShift(save));
    if (day < 60) save = nextDay(save);
  }
  // Let the previous game finish its pagehide checkpoint before replacing the fixture.
  await page.goto(url);
  await button('새로운 게임').waitFor();
  assert.equal(save.phase, 'yearComplete');
  await seed(save);
  await button('연말 정산').waitFor();
  await capture('daily', [button('연말 정산')]);
  await button('연말 정산').click();
  await button('다음 해 시작').waitFor();
  await capture('annual', [button('다음 해 시작')]);
  console.log('Landscape OK: 5 viewports, 6 slots, full queue, single clock, resume and year boundary.');
};
