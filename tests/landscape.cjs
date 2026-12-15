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
      if (screen === 'rush' && width === 568) await page.getByText('1–3', { exact: true }).waitFor();
      for (const control of controls) {
        if (screen === 'tail') await control.scrollIntoViewIfNeeded();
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
  if (process.env.LANDSCAPE === 'fame') {
    save.fame = { score: 599, peak: 599, reached: { 0: 1, 100: 21, 300: 46 } };
    save.stallLevel = 2;
    await seed(save);
    await page.getByText(/유명세 599 · 동네 맛집/).waitFor();
    await capture('fame', [button('영업 시작')]);
    await button('예상 영업 상세보기').click();
    await page.getByText(/적용 ×1.76/).waitFor();
    await capture('influx', [button('닫기')]);
    await button('닫기').click();
    const shift = startShift(save);
    Object.assign(shift.stats, { buyers: 4, visits: 4, sold: 12 });
    await seed(settle(save, shift));
    await page.getByText('단계 상승', { exact: true }).waitFor();
    await page.getByText('지역 명물', { exact: true }).waitFor();
    await capture('fame-close', []);
    return;
  }
  if (process.env.LANDSCAPE === 'followup') {
    await page.setViewportSize({ width: 844, height: 390 });
    for (const [name, state] of [['saved', save], ['result', { ...save, phase: 'runComplete', endReason: 'bankrupt' }]]) {
      await page.evaluate(data => localStorage.setItem('winter-stall.save', data), encodeGame(state, {}));
      await page.reload();
      await page.getByRole('button', { name: name === 'saved' ? /^이어하기 ·/ : /^결과 확인 ·/ }).waitFor();
      await page.waitForTimeout(300);
      await snapshot(name + '-844x390');
    }
    for (const [name, cash, batter] of [['funds', 5000, 24], ['exact', 125200, 12]]) {
      await seed({ ...save, cash, ingredients: { batter, beans: 30, cream: 0 } });
      await button('재료 주문 · 보유 재고').click();
      const add = button('반죽 주문 수량 늘리기');
      await add.click();
      await add.click();
      if (name === 'exact') { await add.click(); await button('슈크림 주문 수량 늘리기').click(); await button('반죽 주문 수량 늘리기').click(); }
      await page.getByText(name === 'exact' ? /보관 한도 도달/ : /자금 5,000원 부족/).waitFor();
      assert.equal(await button('주문하기').isEnabled(), name === 'exact');
      await snapshot(name + '-844x390');
      await button('반죽 주문 수량 줄이기').click();
      assert.ok(await button('주문하기').isEnabled());
      await page.goto(url);
      await button('새로운 게임').waitFor();
    }
    const large = require('./dev006.cjs')(5);
    let rush = startShift(large);
    rush.arrivals = Array.from({ length: 15 }, (_, i) => i + 1);
    rush = tick(large, rush, 100);
    const timing = cookTiming(large.currentStats.cooking);
    rush = tick(large, rush, timing.burn);
    Object.assign(rush.slots[0], { phase: 'cook', flavor: 'beans', since: rush.elapsed - timing.ideal, quality: 90 });
    Object.assign(rush.slots[1], { phase: 'flipped', flavor: 'beans', since: rush.elapsed - timing.ready, quality: 90 });
    Object.assign(rush.slots[2], { phase: 'burnt' });
    rush.customers[14].deadline = rush.elapsed + 4000;
    rush.customers[14].items = { beans: 2, cream: 1 };
    rush.customers[14].quantity = 3;
    await page.setViewportSize({ width: 568, height: 320 });
    await seed(large, rush);
    await button('영업 재개').waitFor();
    await page.getByRole('button', { name: /틀 1 .*뒤집기 1 · 완성 1 · 위험 1 · 탐 1/ }).waitFor();
    await button('다음 주문').click();
    await page.waitForTimeout(650);
    await page.getByText('13–15', { exact: true }).waitFor();
    await page.getByText('4초 !', { exact: true }).waitFor();
    await snapshot('urgent-568x320');
    return;
  }
  if (process.env.LANDSCAPE === 'capacity') {
    assert.ok(await button('이어하기').isDisabled());
    await button('설정').click();
    await button('닫기').click();
    await seed(save);
    await button('재료 주문 · 보유 재고').click();
    const add = button('반죽 주문 수량 늘리기');
    await add.click();
    await add.click();
    await add.click();
    await add.click();
    assert.ok(await button('주문하기').isEnabled());
    await add.click();
    assert.ok(await button('주문하기').isDisabled());
    await capture('storage', [button('주문하기')]);
    await button('반죽 주문 수량 줄이기').click();
    assert.ok(await button('주문하기').isEnabled());
    await page.goto(url);
    await button('새로운 게임').waitFor();
    const large = require('./dev006.cjs')(5);
    large.ingredients = { batter: 1350, beans: 1350, cream: 0 };
    let rush = startShift(large);
    rush.arrivals = Array.from({ length: 16 }, (_, i) => i + 1);
    for (let i = 0; i < 36; i++) for (const id of ['batter', 'beans', 'batter']) rush = operateSlot(large, rush, i, id);
    rush = tick(large, rush, 100);
    await seed(large, rush);
    await button('영업 재개').waitFor();
    const orders = page.getByRole('button', { name: /번째 주문/ });
    assert.equal(await orders.count(), 15);
    await capture('rush', [button('2홈 동시 조작'),orders.first(), button('영업 재개'), button('영업 마감'),
      ...await page.getByRole('button', { name: /^\d+번 슬롯/ }).all(),
      ...await page.getByRole('button', { name: /^틀 \d+ ·/ }).all(), button('슈크림 선택')]);
    await page.getByRole('button', { name: /틀 6 · 제조/ }).click();
    await capture('tail', [orders.last()]);
    await button('이전 주문').click();
    await page.waitForTimeout(500);
    const before = (await orders.last().boundingBox()).x;
    await button('다음 주문').click();
    await page.waitForTimeout(500);
    assert.ok((await orders.last().boundingBox()).x < before);
    return;
  }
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
  assert.equal(await orders.count(), 3);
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
