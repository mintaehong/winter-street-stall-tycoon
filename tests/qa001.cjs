// Run npm test first to compile the same engine used by the game.
const assert = require('node:assert/strict');
const { defaultStats } = require('../.test-build/src/config/balance');
const { newGame, startShift, settle, nextDay, nextYear } = require('../.test-build/src/engine/game');
const { collectTitles } = require('../.test-build/src/engine/progression');
const { encodeGame } = require('../.test-build/src/stores/checkpoint');

module.exports = async function qa(page, url, snapshot) {
  const button = name => page.getByRole('button', { name, exact: true });
  const key = 'winter-stall.save';
  const raw = () => page.evaluate(k => localStorage.getItem(k), key);
  const seed = async save => {
    await page.evaluate(([key, data]) => localStorage.setItem(key, data), [key, encodeGame(save, collectTitles({}, save, '2026-12-13').collection)]);
    await page.goto(url + '/game');
    await page.reload();
  };
  const footer = async name => {
    const box = await button(name).boundingBox();
    const { height, width } = page.viewportSize();
    assert.ok(box && box.height >= 44 && box.y > height - 90 && box.y + box.height <= height &&
      box.x >= 0 && box.x + box.width <= width, JSON.stringify(box));
  };
  const overflow = async () => {
    const clipped = await page.evaluate(() => [...document.querySelectorAll('div')].filter(el =>
      el.children.length === 0 && el.innerText && el.clientWidth && el.scrollWidth > el.clientWidth + 2 &&
      getComputedStyle(el).textOverflow !== 'ellipsis').map(el => el.innerText));
    assert.deepEqual(clipped, []);
  };
  const enlarge = async () => page.evaluate(() => {
    const nodes = [...document.querySelectorAll('div')].filter(el => el.children.length === 0 && el.innerText);
    for (const el of nodes) el.style.fontSize = parseFloat(getComputedStyle(el).fontSize) * 1.3 + 'px';
  });
  await page.goto(url);
  await button('새로운 게임').waitFor();
  let save = newGame({ owner: '하'.repeat(16), shop: '눈'.repeat(16), stats: defaultStats });
  save.cash = 900000000000;
  let current;
  for (let day = 1; day <= 300; day++) {
    const shift = startShift(save, () => 0);
    // Stress formatting with wide amounts and losses independently of normal balance.
    shift.stats.revenue = 100000000;
    shift.stats.ingredientCost = 200000000;
    shift.cash += shift.stats.revenue;
    save = settle(save, shift);
    if (day < 300) save = day % 60 ? nextDay(save) : nextYear(save);
    if (day === 78) current = save;
  }
  await seed(current);
  await button('설정').click();
  await button('연차별 경영 기록').click();
  await page.getByText(/전년 60일 전체 · 올해 18일 누적/).waitFor();
  assert.ok(await button('2년차').isDisabled());
  await button('전년 비교').click();
  assert.deepEqual(await page.getByText(/%\)/).allTextContents(), []);
  const before = await raw();
  for (let i = 0; i < 2; i++) {
    await button('1년차').click();
    await button('이번 겨울 현황 보기').click();
  }
  assert.equal(await raw(), before);
  await seed(save);
  for (const [width, height] of [[568, 320], [667, 375], [844, 390], [932, 430], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    await page.reload();
    await button('연말 정산').click();
    await button('경영 실적 상세').click();
    if (width === 568) await enlarge();
    await page.waitForTimeout(350);
    if (width === 568) {
      const metric = page.getByText(save.cash.toLocaleString('ko-KR') + '원', { exact: true });
      assert.ok((await metric.boundingBox()).width > 180);
    }
    await snapshot('qa-annual-' + width);
    await footer('최종 생존 결과 보기');
    await overflow();
    await button('최종 생존 결과 보기').click();
    await button('상세 경영 기록').click();
    await button('손익 및 현금 흐름').click();
    if (width === 568) await enlarge();
    await page.waitForTimeout(350);
    await footer('새로운 게임');
    await overflow();
    await snapshot('qa-final-' + width);
    assert.equal(JSON.parse(await raw()).save.history.length, 300);
  }
  await button('새로운 게임').click();
  await button('새 가게 만들기').click();
  await page.getByLabel('사장님 이름').fill('봄');
  await page.getByLabel('가게 이름').fill('다음 겨울');
  await button('상품 선택').click();
  await button('붕어빵').click();
  await button('가게 개설').click();
  await page.getByRole('heading', { name: '영업 준비' }).waitFor();
  const fresh = JSON.parse(await raw()).save;
  assert.equal(fresh.day, 1);
  assert.deepEqual(fresh.history, []);
  assert.equal(fresh.totalRevenue, 0);
  console.log('QA-001 web passed: partial year, repeated reads, large figures, 5 viewports, 130% text simulation, survival restart.');
};
