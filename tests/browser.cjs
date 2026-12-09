// Run after exporting the web build. BROWSER_PATH can point to an installed Chromium browser.
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { readFile, mkdir } = require('node:fs/promises');
const { resolve, extname, sep } = require('node:path');
const { chromium } = require('playwright-core');

const root = resolve('dist');
const contentTypes = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = extname(pathname) ? resolve(root, '.' + pathname) : resolve(root, 'index.html');
  if (!file.startsWith(root + sep)) return res.writeHead(404).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': contentTypes[extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});

async function run() {
  await new Promise((ready, reject) => server.listen(0, '127.0.0.1', ready).once('error', reject));
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const button = name => page.getByRole('button', { name, exact: true });
    const heading = name => page.getByRole('heading', { name, exact: true });
    const snapshot = async name => {
      if (!process.env.SCREENSHOT_DIR) return;
      await mkdir(process.env.SCREENSHOT_DIR, { recursive: true });
      await page.screenshot({ path: resolve(process.env.SCREENSHOT_DIR, name + '.png'), fullPage: true });
    };
    const start = async () => {
      await button('영업 시작').click();
      await heading('붕어빵 제조').waitFor();
    };
    const openStock = async () => {
      await button('재료 주문 · 보유 재고').click();
      await heading('재료 주문 · 보유 재고').waitFor();
    };
    const closeStock = async () => {
      await button('닫기').click();
      await heading('재료 주문 · 보유 재고').waitFor({ state: 'hidden' });
    };
    await page.goto('http://127.0.0.1:' + server.address().port);
    await button('새로운 게임').waitFor();
    await snapshot('01-title');
    await button('새로운 게임').click();
    await page.getByLabel('사장님 이름').fill('하늘');
    await page.getByLabel('가게 이름').fill('눈꽃 붕어빵');
    await button('외모 감소').click();
    await button('위치 증가').click();
    await button('상품 선택').click();
    assert.ok(await button('타코야끼 · 개발 예정').isDisabled());
    await button('붕어빵').click();
    await button('가게 개설').click();
    await heading('영업 준비').waitFor();
    await page.getByText('오늘 날씨 · 맑음', { exact: true }).waitFor();
    await page.getByText('16,800원', { exact: true }).waitFor();
    assert.equal(await button('주문하기').count(), 0);
    await openStock();
    await page.getByText('재료 시세 · 1주차', { exact: true }).waitFor();
    await page.setViewportSize({ width: 320, height: 580 });
    const orderButton = button('주문하기');
    await button('슈크림 주문 수량 늘리기').click();
    const orderBounds = await orderButton.boundingBox();
    const closeBounds = await button('닫기').boundingBox();
    assert.ok(orderBounds && orderBounds.y + orderBounds.height <= 580);
    assert.ok(closeBounds && closeBounds.y >= 0);
    await button('슈크림 주문 수량 줄이기').click();
    await page.setViewportSize({ width: 390, height: 844 });
    await button('반죽 주문 수량 늘리기').click();
    await button('팥 주문 수량 늘리기').click();
    await page.getByText('10,000원', { exact: true }).waitFor();
    await snapshot('04-ingredient-order');
    await page.getByTestId('batter-stock').getByText('보유 2.4kg · 24개분', { exact: true }).waitFor();
    await button('주문하기').click();
    await page.getByTestId('batter-stock').getByText('보유 7.4kg · 74개분', { exact: true }).waitFor();
    await button('보유 재고').click();
    await page.getByText('현재 제조 가능 수량', { exact: true }).waitFor();
    await page.getByTestId('beans-stock').getByText('보유 4.4kg · 74개분', { exact: true }).waitFor();
    await snapshot('05-ingredient-stock');
    await closeStock();
    await page.getByText('27,300원', { exact: true }).waitFor();
    await button('팥 1개 판매가 높이기').click();
    const beanPrice = page.getByLabel('팥 1개 판매가 입력');
    assert.equal(await beanPrice.inputValue(), '800');
    await beanPrice.fill('0');
    assert.ok(await button('팥 1개 판매가 적용').isDisabled());
    await beanPrice.fill('750');
    await button('팥 1개 판매가 적용').click();
    await page.locator('input[aria-label="팥 1개 판매가 입력"][value="750"]').waitFor();
    await button('팥 1개 판매가 낮추기').click();
    await page.locator('input[aria-label="팥 1개 판매가 입력"][value="650"]').waitFor();
    assert.equal(await beanPrice.inputValue(), '650');
    await beanPrice.fill('700');
    await button('팥 1개 판매가 적용').click();
    await page.getByText('27,300원', { exact: true }).waitFor();
    assert.equal(await page.getByLabel('슈크림 1개 판매가 입력').inputValue(), '800');
    await page.getByText('17:00–20:00 · 퇴근길', { exact: true }).waitFor();

    await page.clock.install();
    await page.evaluate(() => { Math.random = () => 0.1; });
    await start();
    await page.getByText('현재 시각', { exact: true }).waitFor();
    assert.ok(await button('1번 슬롯 반죽 넣기').isDisabled());
    await button('반죽 선택').click();
    await button('1번 슬롯 반죽 넣기').click();
    assert.ok(await button('1번 슬롯 속재료 선택').isDisabled());
    await button('팥 선택').click();
    await button('일시 정지').click();
    const clock = page.getByText(/^\d{2}:\d{2}$/);
    const timeBeforePause = await clock.textContent();
    await page.clock.fastForward(60_000);
    assert.equal(await clock.textContent(), timeBeforePause);
    assert.ok(await button('1번 슬롯 팥 넣기').isDisabled());
    await button('영업 재개').click();
    await page.reload();
    await heading('영업 준비').waitFor();
    await openStock();
    await page.getByTestId('batter-stock').getByText('보유 7.4kg · 74개분', { exact: true }).waitFor();
    await closeStock();
    assert.equal(await beanPrice.inputValue(), '700');
    await page.evaluate(() => { Math.random = () => 0.1; });

    for (let day = 1; day <= 3; day++) {
      await page.evaluate(value => { Math.random = () => value; }, day === 2 ? 0.5 : day === 3 ? 0.05 : 0.1);
      if (day === 3) {
        await openStock();
        await button('슈크림 주문 수량 늘리기').click();
        await button('주문하기').click();
        await page.getByTestId('cream-stock').getByText('보유 1.0kg · 50개분', { exact: true }).waitFor();
        await closeStock();
        await button('묶음 팥 개수 낮추기').click();
        await button('묶음 슈크림 개수 높이기').click();
        await page.getByLabel('묶음 판매가 비율').fill('95');
        await page.getByText('묶음 판매가 2,185원', { exact: true }).waitFor();
        await button('묶음 추가').click();
        await page.getByText('팥 1 + 슈크림 2 · 정가의 95% · 2,185원', { exact: true }).waitFor();
        await button('묶음 팥 개수 높이기').click();
        await button('묶음 슈크림 개수 낮추기').click();
        await page.getByLabel('묶음 판매가 비율').fill('90');
        await button('묶음 추가').click();
        await page.getByText('팥 2 + 슈크림 1 · 정가의 90% · 1,980원', { exact: true }).waitFor();
        await button('팥 2 + 슈크림 1 묶음 수정').click();
        await page.getByLabel('묶음 판매가 비율').fill('85');
        await button('묶음 수정 저장').click();
        await page.getByText('팥 2 + 슈크림 1 · 정가의 85% · 1,870원', { exact: true }).waitFor();
        await page.getByText('팥 1 + 슈크림 2 · 정가의 95% · 2,185원', { exact: true }).waitFor();
      }
      await start();
      const batch = day === 1 ? 4 : 3;
      const firstSlot = page.getByRole('button', { name: /^1번 슬롯 / });
      const initialSlotY = (await firstSlot.boundingBox()).y;
      if (day === 1) {
        await button('반죽 선택').click();
        await button('5번 슬롯 반죽 넣기').click();
        await button('팥 선택').click();
        await button('5번 슬롯 팥 넣기').click();
        assert.ok(await button('5번 슬롯 반죽 덮기').isDisabled());
        await button('반죽 선택').click();
        for (const action of ['반죽 덮기', '굽는 중', '뒷면 굽는 중']) {
          await button('5번 슬롯 ' + action).click();
        }
        await page.getByText('품질 미달 · 폐기', { exact: true }).waitFor();
      }
      await button('반죽 선택').click();
      for (let slot = 1; slot <= batch; slot++) await button(slot + '번 슬롯 반죽 넣기').click();
      assert.ok(await button('1번 슬롯 속재료 선택').isDisabled());
      await button('팥 선택').click();
      for (let slot = 1; slot <= batch; slot++) {
        const cream = day === 3 && slot >= 2;
        if (day === 3 && slot === 2) {
          await button('슈크림 선택').click();
          assert.equal(await button('슈크림 선택').getAttribute('aria-selected'), 'true');
        }
        await button(slot + '번 슬롯 ' + (cream ? '슈크림 넣기' : '팥 넣기')).click();
      }
      await button('반죽 선택').click();
      for (let slot = 1; slot <= batch; slot++) await button(slot + '번 슬롯 반죽 덮기').click();
      if (day === 1) {
        await button('1번 슬롯 굽는 중').click();
        await page.getByText('일찍 뒤집음', { exact: true }).waitFor();
      }
      await page.clock.fastForward(3_100);
      if (day === 1) await button('1번 슬롯 완성 · 회수').click();
      for (let slot = day === 1 ? 2 : 1; slot <= batch; slot++) await button(slot + '번 슬롯 뒤집기').click();
      await page.clock.fastForward(3_100);
      const orders = page.getByRole('button', { name: /^\d+번째 주문 / });
      if (day === 1) {
        assert.ok(await orders.count() >= 1);
        assert.equal((await firstSlot.boundingBox()).y, initialSlotY);
        await page.getByText('완성 재고 1개', { exact: true }).waitFor();
      }
      for (let slot = day === 1 ? 2 : 1; slot <= batch; slot++) {
        await button(slot + '번 슬롯 완성 · 회수').click();
        if (day === 1 && slot === 2) await snapshot('02-service');
      }
      await page.getByText('완성 재고 ' + batch + '개', { exact: true }).waitFor();
      if (day === 3) {
        await page.getByText('팥 · 완성 1개', { exact: true }).waitFor();
        await page.getByText('슈크림 · 완성 2개', { exact: true }).waitFor();
        assert.ok(await orders.first().getAttribute('aria-label').then(label => label.includes('팥 1 + 슈크림 2')));
      }
      if (day === 2) {
        await page.clock.fastForward(71_000);
        await page.getByText('재방문', { exact: true }).waitFor();
      }
      await (day === 1 ? orders.last() : orders.first()).click();
      await page.getByText('완성 재고 ' + (batch - 3) + '개', { exact: true }).waitFor();
      if (day === 1) {
        await page.clock.fastForward(105_000);
        assert.ok(await orders.count() >= 2);
        assert.equal((await firstSlot.boundingBox()).y, initialSlotY);
        const viewport = page.viewportSize();
        for (const control of [...await orders.all(), button('6번 슬롯 반죽 넣기')]) {
          const box = await control.boundingBox();
          assert.ok(box && box.y >= 0 && box.y + box.height <= viewport.height,
            'All visible orders and the last cooking slot should fit in the mobile viewport.');
        }
      }
      if (day === 2) {
        await page.clock.fastForward(151_000);
      } else {
        await button('영업 마감').click();
      }
      await heading('겨울 ' + day + '일 정산').waitFor();
      await page.getByText(day === 3 ? '2,185원' : '2,100원', { exact: true }).first().waitFor();
      if (day === 3) {
        await page.getByText('조합 판매', { exact: true }).locator('..').getByText('1묶음', { exact: true }).waitFor();
        await page.getByText('조합 매출', { exact: true }).locator('..').getByText('2,185원', { exact: true }).waitFor();
        await page.getByText('총 할인액', { exact: true }).locator('..').getByText('115원', { exact: true }).waitFor();
      }
      await page.getByText(day === 1 ? '1,000원' : day === 3 ? '640원' : '600원', { exact: true }).waitFor();
      await page.getByText('12,000원', { exact: true }).waitFor();
      if (day === 1) {
        await page.getByText('태운 붕어빵', { exact: true }).waitFor();
        await page.getByText('품질 미달 폐기', { exact: true }).waitFor();
        await page.getByText('마감 때 남은 완성품', { exact: true }).waitFor();
        await page.getByText('마감 때 제조 중', { exact: true }).waitFor();
        await snapshot('03-settlement');
      }
      if (day === 3) {
        await button('타이틀').click();
        await button('이어하기 · 겨울 3일').click();
        await heading('겨울 3일 정산').waitFor();
      }
      if (day === 1) await page.evaluate(() => { Math.random = () => 0.95; });
      await button('다음 날 준비').click();
      await heading('영업 준비').waitFor();
      if (day === 1) {
        await page.getByText('오늘 날씨 · 폭설', { exact: true }).waitFor();
        await page.reload();
        await page.getByText('오늘 날씨 · 폭설', { exact: true }).waitFor();
      }
      await page.getByText('판매 3개 · 남은 완성품 ' + (batch - 3) + '개', { exact: true }).waitFor();
      if (day === 3) {
        await page.getByText('팥 1 + 슈크림 2 · 5% 할인 · 1묶음 판매', { exact: true }).waitFor();
        await page.getByText('팥 2 + 슈크림 1 · 15% 할인 · 0묶음 판매', { exact: true }).waitFor();
        await page.getByText('총 할인액 115원', { exact: true }).waitFor();
        await button('팥 2 + 슈크림 1 묶음 해제').click();
        await page.getByText('팥 2 + 슈크림 1 · 정가의 85% · 1,870원', { exact: true }).waitFor({ state: 'hidden' });
        await page.getByText('팥 1 + 슈크림 2 · 정가의 95% · 2,185원', { exact: true }).waitFor();
        await page.getByText('순이익 -10,455원', { exact: true }).waitFor();
      }
      assert.equal(await page.getByText(/재방문/).count(), 0);
    }
    await page.evaluate(() => { Math.random = () => 0.99; });
    for (let day = 4; day <= 7; day++) {
      if (day === 4) {
        await openStock();
        await button('보유 재고').click();
        await page.getByText(/오늘 만료 · 반죽/).waitFor();
        await page.getByTestId('batter-stock').getByText('보유 0.0kg · 0개분', { exact: true }).waitFor();
        await closeStock();
      }
      await start();
      await button('영업 마감').click();
      await heading('겨울 ' + day + '일 정산').waitFor();
      await button('다음 날 준비').click();
      await heading('영업 준비').waitFor();
    }
    await openStock();
    await page.getByText('재료 시세 · 2주차', { exact: true }).waitFor();
    await page.getByText('붕어빵 반죽', { exact: true }).locator('..').getByText('6,000원', { exact: true }).waitFor();
    await page.getByText('▲ 1,000원', { exact: true }).first().waitFor();
    await page.reload();
    await openStock();
    await page.getByText('슈크림', { exact: true }).locator('..').getByText('7,200원', { exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log('Browser smoke passed: stock modal, buying, cooking, sales, saves, expiry and week rollover.');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
