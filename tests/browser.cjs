// Run after exporting the web build. BROWSER_PATH can point to an installed Chromium browser.
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { readFile, mkdir } = require('node:fs/promises');
const { resolve, extname, sep } = require('node:path');
const { chromium } = require('playwright-core');

const root = resolve(process.env.WEB_BUILD || 'dist');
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
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: process.env.ITEMS ? 3 : 1 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const button = name => page.getByRole('button', { name, exact: true });
    const heading = name => page.getByRole('heading', { name, exact: true });
    const snapshot = async name => {
      if (!process.env.SCREENSHOT_DIR) return;
      await mkdir(process.env.SCREENSHOT_DIR, { recursive: true });
      await page.screenshot({ path: resolve(process.env.SCREENSHOT_DIR, name + '.png'), fullPage: true });
    };
    if (process.env.ITEMS) {
      const { defaultStats } = require('../.test-build/src/config/balance');
      const { newGame, ingredientOrderCost } = require('../.test-build/src/engine/game');
      const { discounted } = require('../.test-build/src/config/items');
      const { encodeGame } = require('../.test-build/src/stores/checkpoint');
      const save = newGame({ owner: '겨울', shop: '눈꽃', stats: defaultStats });
      save.weather = 'lightSnow';
      save.day = 4;
      save.cash = 24200;
      save.support = { purchased: { sns: 2, fame: 1 }, until: { fame: 5 },
        shop: { start: 1, refresh: 31, goods: ['preserve','sns'] }, offers: { day: 4, flags: { ingredients: true } } };
      save.attendance = { date: '2020-01-02', step: 2, reward: 1000, grants: 1, bag: {} };
      const url = 'http://127.0.0.1:' + server.address().port;
      page.setDefaultTimeout(5000);
      page.on('pageerror',console.error);
      await page.goto(url);
      async function load(overrides = {}) {
        await page.evaluate(data => localStorage.setItem('winter-stall.save', data), encodeGame({...save,...overrides,eventDay:overrides.day ?? save.day},{}));
        await page.goto(url+'/game');
        await button('영업 시작').waitFor();
      }
      const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('winter-stall.save')).save);
      async function items() {
        await page.getByRole('tab',{name:'가게 운영'}).click();
        await button('아이템').click();
        await button('보관함').waitFor();
      }
      const shot = async id => {
        await page.waitForTimeout(350);
        await snapshot('ART-002.12'+id);
      };
      await load();
      await items();
      await shot('A');
      await button('SNS 광고 이용권 사용').click();
      await button('사용하기').waitFor();
      await shot('D-2');
      await button('취소').click();
      assert.equal((await read()).support.purchased.sns,2);
      await button('SNS 광고 이용권 사용').click();
      await button('사용하기').click();
      await page.getByText('적용 중 · 3일 남음').waitFor();
      assert.equal((await read()).support.purchased.sns,1);
      await button('아이템 상점').click();
      await shot('B');
      await button('재료 보존권 3,000원 구매').click();
      await page.getByText('구매 완료').waitFor();
      await button('출석 보상').click();
      await shot('C');
      await button('오늘의 선물 받기').click();
      await button('확인').waitFor();
      await shot('D-1');
      const claimed = await read();
      assert.equal(claimed.attendance.step,3);
      assert.equal(claimed.attendance.bag[claimed.attendance.reward],1);
      await button('확인').click();
      assert.ok(await button('오늘 보상 수령 완료').isDisabled());
      await page.reload();
      await items();
      await button('출석 보상').click();
      assert.ok(await button('오늘 보상 수령 완료').isDisabled());
      assert.deepEqual((await read()).attendance,claimed.attendance);
      await page.setViewportSize({width:568,height:320});
      await load({day:60, cash:2000, support:{ purchased:{sns:1,preserve:1},
        shop:{start:31,refresh:61,goods:['sns','preserve']},offers:{day:60,flags:{}} }});
      await items();
      await button('SNS 광고 이용권 사용').click();
      await page.getByText('1년 차 겨울 60일차 ~ 2년 차 겨울 2일차 (3일간)').waitFor();
      await button('취소').click();
      await button('재료 보존권 사용').click();
      await page.getByText('연장 대상 2종').waitFor();
      await page.getByText('붕어빵 반죽 · 팥앙금').waitFor();
      await button('사용하기').click();
      await button('사용하기').waitFor({state:'hidden'});
      assert.equal((await read()).support.purchased.preserve,0);
      await button('아이템 상점').click();
      assert.ok(await button('재료 보존권 1,000원 부족').isDisabled());
      await page.setViewportSize({width:1024,height:768});
      await load({ingredients:{batter:0,beans:0,cream:0},support:{...save.support,purchased:{preserve:1}}});
      await items();
      assert.ok(await button('재료 보존권 사용').isDisabled());
      await page.getByText('연장 대상 없음').waitFor();
      assert.equal((await read()).support.purchased.preserve,1);
      await page.setViewportSize({width:844,height:390});
      const price = ingredientOrderCost(save,{batter:1,beans:1});
      const cost = discounted(price,'ingredients');
      async function order(cash) {
        await load({cash});
        await button('재료 주문 · 보유 재고').click();
        await button('반죽 주문 수량 늘리기').click();
        await button('팥 주문 수량 늘리기').click();
      }
      await order(95200);
      await button('광고 할인 · 주문하기').click();
      await button('바로 주문').waitFor();
      await shot('E-1');
      await button('바로 주문').click();
      await page.getByText(/결제 완료/).waitFor();
      assert.equal((await read()).cash,95200-price);
      await order(95200);
      await button('슈크림 주문 수량 늘리기').click();
      await button('광고 할인 · 주문하기').click();
      const fixed = await button('바로 주문').boundingBox();
      await page.mouse.move(230,250);
      await page.mouse.wheel(0,300);
      await page.waitForTimeout(300);
      assert.ok(await page.evaluate(() => Array.from(document.querySelectorAll('div')).some(el =>
        el.scrollTop > 0 && el.textContent.includes('붕어빵 반죽') && !el.textContent.includes('바로 주문'))));
      assert.deepEqual(await button('바로 주문').boundingBox(),fixed);
      await button('주문 확인 닫기').click();
      await order(cost-1);
      assert.ok(await button('주문하기').isDisabled());
      await order(cost);
      await button('광고 할인 · 주문하기').click();
      assert.ok(await button('바로 주문').isDisabled());
      const before = await read();
      for (const action of ['그만두기','시청 실패']) {
        await button('광고 보고 주문').click();
        await button(action).click();
        await button('광고 보고 주문').waitFor();
        assert.deepEqual(await read(),before);
        assert.ok(await button('광고 보고 주문').isEnabled());
      }
      await button('광고 보고 주문').click();
      await button('시청 완료').evaluate(el => { el.click(); el.click(); });
      await page.getByText(/결제 완료/).waitFor();
      const paid = await read();
      assert.equal(paid.cash,0);
      assert.equal(paid.ingredients.batter,before.ingredients.batter+50);
      assert.equal(paid.ingredients.beans,before.ingredients.beans+50);
      assert.equal(paid.support.log.filter(e => e.action==='ingredients').length,1);
      assert.deepEqual(errors,[]);
      console.log('Item, attendance and material checkout smoke passed');
      return;
    }
    if (process.env.SELLING_MENU || process.env.SALES_PRICE) {
      const { defaultStats } = require('../.test-build/src/config/balance');
      const { newGame } = require('../.test-build/src/engine/game');
      const { encodeGame } = require('../.test-build/src/stores/checkpoint');
      const save = newGame({ owner: '겨울', shop: '눈꽃', stats: defaultStats });
      save.currentStats.cooking = 5;
      save.weather = 'lightSnow';
      save.recipes.unlocked = ['beans','cream','chocolate','flowerBeans','flowerCream','chestnut'];
      save.foodProgress.unlocked.push('gukhwappang');
      await page.addInitScript(data => {
        if (!localStorage.getItem('winter-stall.save')) localStorage.setItem('winter-stall.save', data);
      }, encodeGame(save, {}));
      page.setDefaultTimeout(4000);
      await page.goto('http://127.0.0.1:' + server.address().port + '/game');
      if (process.env.SALES_PRICE) {
        await button('판매 가격').click();
        await heading('판매 가격 설정').waitFor();
        const apply = button('판매 가격 적용');
        const price = page.getByLabel('팥 붕어빵 판매가 입력');
        assert.ok(await apply.isDisabled());
        assert.equal(await page.getByLabel('초코 붕어빵 판매가 입력').count(), 0);
        await button('팥 붕어빵 가격 높이기').click();
        await page.getByText('▲ 14.3%').waitFor();
        await button('슈크림 붕어빵 가격 낮추기').click();
        await page.waitForTimeout(250);
        await snapshot('prices');
        await button('국화빵').click();
        await page.getByText('판매 중인 메뉴가 없어요.').waitFor();
        await button('전체').click();
        assert.equal(await price.inputValue(), '800');
        await button('기준가로 초기화').click();
        assert.ok(await apply.isDisabled());
        await price.fill('0');
        assert.ok(await apply.isDisabled());
        await price.fill('750');
        await apply.click();
        await button('판매 가격').click();
        assert.equal(await price.inputValue(), '750');
        await button('기준가로 초기화').click();
        await button('닫기').click();
        await button('판매 가격').click();
        assert.equal(await price.inputValue(), '750');
        save.currentStats.cooking = 10;
        save.recipes.unlocked = require('../.test-build/src/config/progression').recipeIds;
        save.recipes.active = ['beans','cream','chocolate','cheese','pizza','dubai'];
        await page.evaluate(data => localStorage.setItem('winter-stall.save', data), encodeGame(save, {}));
        await page.reload();
        await button('판매 가격').click();
        await price.fill('33300');
        assert.ok(await button('팥 붕어빵 가격 높이기').isDisabled());
        for (const [width,height] of [[568,320],[1024,768]]) {
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(250);
          await snapshot('prices-' + width);
        }
        await button('두바이 초콜릿 붕어빵 가격 높이기').click();
        await snapshot('prices-scroll');
        assert.deepEqual(errors, []);
        return;
      }
      await button('판매 메뉴').click();
      await heading('판매 메뉴 관리').waitFor();
      const add = button('초코 붕어빵 판매 메뉴에 넣기');
      await add.click();
      await page.waitForTimeout(250);
      await snapshot('selling');
      await button('국화빵').click();
      assert.ok(await button('팥 국화빵 조리기구 미설치').isDisabled());
      await button('군고구마').click();
      await page.getByText('보유한 레시피가 없어요.').waitFor();
      await button('전체').click();
      await button('초코 붕어빵 판매 메뉴에서 빼기').click();
      assert.ok(await button('판매 메뉴 적용').isDisabled());
      await button('팥 붕어빵 해제').click();
      assert.ok(await button('슈크림 붕어빵 해제').isDisabled());
      await add.click();
      await button('레시피 도감').click();
      await heading('레시피 도감').waitFor();
      await button('닫기').last().click();
      await button('초코 붕어빵 해제').waitFor();
      await button('판매 메뉴 적용').click();
      await page.waitForFunction(() => JSON.parse(localStorage.getItem('winter-stall.save')).save.recipes.active[0] === 'chocolate');
      await button('초코 붕어빵 해제').click();
      await button('닫기').click();
      await button('판매 메뉴').click();
      await button('초코 붕어빵 해제').waitFor();
      for (const [width,height] of [[568,320],[1024,768]]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(250);
        await snapshot('selling-' + width);
      }
      save.currentStats.cooking = 10;
      save.recipes.unlocked = require('../.test-build/src/config/progression').recipeIds;
      save.recipes.active = save.recipes.unlocked.slice(0, 8);
      await page.evaluate(data => localStorage.setItem('winter-stall.save', data), encodeGame(save, {}));
      await page.reload();
      await button('판매 메뉴').click();
      await page.getByText('판매 메뉴 8/8종').waitFor();
      await button('인절미 붕어빵 해제').click();
      await button('두바이 초콜릿 붕어빵 판매 메뉴에 넣기').click();
      await button('두바이 초콜릿 붕어빵 해제').waitFor();
      await snapshot('selling-eight');
      assert.deepEqual(errors, []);
      return;
    }
    if (process.env.QA_002) {
      await require('./qa002.cjs')(page, 'http://127.0.0.1:' + server.address().port, snapshot);
      assert.deepEqual(errors, []);
      return;
    }
    if (process.env.EXPANSION_REVIEW) {
      await require('./expansion-review.cjs')(page, 'http://127.0.0.1:' + server.address().port, snapshot);
      assert.deepEqual(errors, []);
      return;
    }
    if (process.env.LANDSCAPE) {
      await require('./landscape.cjs')(page, 'http://127.0.0.1:' + server.address().port, snapshot);
      assert.deepEqual(errors, []);
      return;
    }
    if (process.env.DEV_006) {
      const save = require('./dev006.cjs')(5);
      const { startShift, operateSlot, tick } = require('../.test-build/src/engine/game');
      const { encodeGame } = require('../.test-build/src/stores/checkpoint');
      let shift = startShift(save, () => 0);
      for (let i = 0; i < 36; i++) {
        for (const id of ['batter', 'beans', 'batter']) shift = operateSlot(save, shift, i, id);
      }
      shift = tick(save, shift, 3000, () => 0);
      await page.addInitScript(data => {
        if (!localStorage.getItem('winter-stall.save')) localStorage.setItem('winter-stall.save', data);
      }, encodeGame(save, {}, shift));
      page.setDefaultTimeout(7000);
      await page.goto('http://127.0.0.1:' + server.address().port + '/game');
      await button('영업 재개').waitFor();
      const device = n => page.getByRole('button', { name: new RegExp('틀 ' + n + ' ·') });
      for (const n of [6, 1, 3, 5, 4, 2, 6]) {
        await device(n).click();
        await device(n).filter({ hasText: '✓' }).waitFor();
      }
      await button('영업 재개').click();
      await button('1번 슬롯 뒤집기').click();
      await device(1).click();
      await button('1번 슬롯 뒤집기').waitFor();
      await page.getByRole('button', { name: /틀 6 · .*완성 1 ·/ }).waitFor();
      await button('일시 정지').click();
      await snapshot('dev006');
      await page.reload();
      await button('영업 재개').waitFor();
      await page.getByRole('button', { name: /틀 6 · .*완성 1 ·/ }).waitFor();
      assert.deepEqual(errors, []);
      console.log('DEV-006 web OK');
      return;
    }
    if (process.env.SHOP_MANAGEMENT) {
      const { defaultStats } = require('../.test-build/src/config/balance');
      const { newGame, settle, restShift } = require('../.test-build/src/engine/game');
      const { encodeGame } = require('../.test-build/src/stores/checkpoint');
      const save = newGame({ owner: '겨울', gender: 'female', shop: '모락모락 포차', stats: defaultStats });
      save.foodProgress.unlocked.push('gukhwappang');
      save.cash = 200000;
      save.fame = { ...save.fame, score: 35, peak: 42 };
      const result = settle(save, restShift(save)).history[0];
      save.history = [8000,12000,-4000,0,16000,18000,22000].map((profit,i) =>
        ({ ...result, day: i+1, profit, visits: 24, buyers: 21, sold: 42, energy: i === 3 ? result.energy : undefined }));
      save.day = 8;
      const url = 'http://127.0.0.1:' + server.address().port;
      await page.goto(url + '/metadata.json');
      const load = async state => {
        await page.evaluate(data => localStorage.setItem('winter-stall.save',data), encodeGame(state, {}));
        await page.goto(url + '/game');
        await tab('가게 운영');
        await page.waitForTimeout(200);
        await snapshot('shop-prep-' + state.stallLevel);
        await button('가게 관리').click();
      };
      const tab = name => page.getByRole('tab', { name, exact: true }).click();
      const capture = async name => { await page.waitForTimeout(300); await snapshot('shop-' + name); };
      const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('winter-stall.save')).save);
      page.setDefaultTimeout(6000);
      const losses = [-10000,-10000,-10000,-13400].map((profit,i) => ({
        ...result, day: i+1, profit, energy: i === 1 || i === 2 ? result.energy : undefined,
      }));
      for (const length of [1,3,4]) {
        await load({ ...save, history: losses.slice(0,length), day: length+1, cash: 74200 });
        await tab('경영 기록');
        const bars = page.getByRole('button', { name: /겨울 .*일.*순이익/ });
        await bars.last().waitFor();
        assert.equal(await bars.count(),length);
        await page.getByText(losses[length-1].profit.toLocaleString('ko-KR')+'원',{exact:true}).last().waitFor();
        await page.getByText('이곳에 기록돼요.').waitFor();
        for (let i=0; i<length; i++) {
          const box = await bars.nth(i).boundingBox();
          assert.ok(Math.abs(box.x+box.width/2-(79+(i+0.5)*374/length))<1);
        }
        if (length === 4) {
          await page.getByText('-10,850원',{ exact:true }).waitFor();
          await button('1년 차 · 겨울 2일 휴무 순이익 -10,000원').click();
          await page.getByText('-10,000원',{ exact:true }).waitFor();
        }
        await capture('loss-' + length);
      }
      await tab('확장 및 장비');
      await button('가게 확장').click();
      await page.getByText('75,800원 부족',{exact:true}).waitFor();
      await page.getByText('60,800원 부족',{exact:true}).waitFor();
      assert.equal(await page.getByText(/잔액 -/).count(),0);
      await capture('short');
      const menu = ['beans','cream','chocolate','cheese','creamCheese','dubai','injeolmi','pizza'];
      await load({ ...save, currentStats: { ...save.currentStats, cooking: 10 },
        recipes: { ...save.recipes, active: menu, unlocked: menu } });
      await capture('display-eight');
      await load(save);
      await capture('A');
      await tab('확장 및 장비');
      await capture('B');
      await button('가게 확장').click();
      await capture('C');
      await button('광고 보고 확장').click();
      await button('시청 실패').click();
      await page.getByText(/광고 시청 실패/).waitFor();
      assert.equal((await stored()).cash,200000);
      await button('광고 보고 확장').click();
      await button('시청 완료').click();
      await page.getByText('Lv.2 확장 완료').waitFor();
      assert.equal((await stored()).cash,65000);
      await button('조리기구 구매').click();
      await button('국화빵 틀').click();
      await page.getByText('5,000원 부족',{exact:true}).waitFor();
      await capture('D');
      assert.ok(await button('일반 구매').isDisabled());
      await button('광고 보고 구매').click();
      await button('시청 완료').click();
      await page.getByText(/국화빵 틀 설치 완료/).waitFor();
      assert.equal((await stored()).cash,9000);
      await tab('경영 기록');
      await page.getByText('191,000원', { exact: true }).waitFor();
      await capture('E');
      await button('1년 차 · 겨울 3일 순이익 -4,000원').click();
      await page.getByText('-4,000원', { exact: true }).waitFor();
      for (const [width,height] of [[568,320],[1024,768]]) {
        await page.setViewportSize({ width,height });
        await page.waitForFunction(w => {
          const tabs = document.querySelectorAll('[role=tab]');
          const last = tabs[tabs.length - 1]?.getBoundingClientRect();
          return last && last.right <= w && last.right > 0.9*w;
        }, width);
        await capture('history-' + width);
        await tab('확장 및 장비');
        await button('가게 확장').click();
        assert.ok(await button('일반 확장').isDisabled());
        assert.ok(await button('광고 보고 확장').isDisabled());
        await capture('disabled-' + width);
        await button('확장 취소').click();
        await tab('경영 기록');
      }
      const equipment = Array.from({length:6},(_,i) => ({ ...save.equipment[0], position:i+1, id:'item-'+i }));
      for (const stallLevel of [1,5]) {
        await load({ ...save, stallLevel, equipment: equipment.slice(0,stallLevel === 1 ? 4 : 6) });
        await tab('확장 및 장비');
        if (stallLevel === 5) assert.equal(await button('가게 확장').count(),0);
        await button('조리기구 구매').click();
        await page.getByText('설치 공간이 부족해요').waitFor();
        assert.ok(await button('일반 구매').isDisabled());
        assert.ok(await button('광고 보고 구매').isDisabled());
        await capture('full-' + stallLevel);
        if (stallLevel === 5) assert.equal(await button('가게 확장').count(),0);
        else {
          await button('가게 확장').click();
          await button('확장 취소').click();
        }
      }
      assert.deepEqual(errors, []);
      return;
    }
    if (process.env.DEV_005) {
      const { defaultStats } = require('../.test-build/src/config/balance');
      const { newGame } = require('../.test-build/src/engine/game');
      const { encodeGame } = require('../.test-build/src/stores/checkpoint');
      const url = 'http://127.0.0.1:' + server.address().port;
      const save = newGame({ owner: '겨울', shop: '눈꽃', stats: defaultStats });
      await page.addInitScript(data => {
        if (!localStorage.getItem('winter-stall.save')) localStorage.setItem('winter-stall.save', data);
      }, encodeGame({ ...save, cash: process.env.DEV_005 === 'equipment' ? 450000 : 400000 }, {}));
      await page.goto(url + '/game');
      page.setDefaultTimeout(8000);
      if (process.env.DEV_005 === 'release') {
        await button('영업 시작').waitFor();
        assert.equal(await button('가게 관리').count(), 0);
      }
      await page.getByRole('tab', { name: '가게 운영' }).click();
      await button('설정').click();
      const manager = page.getByRole('button', { name: /가게 관리/ });
      if (process.env.DEV_005 === 'release') {
        await button('타이틀').waitFor();
        assert.equal(await manager.count(), 0);
        assert.equal(await button('개발 검수').count(), 0);
        await button('닫기').click();
        await button('영업 시작').click();
        await button('반죽 선택').waitFor();
        assert.equal(await button('2홈 동시 조작').count(), 0);
        await button('영업 마감').click();
        await button('다음 날 준비').waitFor();
        const end = await page.evaluate(()=>JSON.parse(localStorage.getItem('winter-stall.save')).save);
        assert.equal(end.history[0].fame,undefined);
        assert.equal(end.history[0].qualityCount,undefined);
      } else {
        const tab = name => page.getByRole('tab', { name }).click();
        const capture = async name => {
          await page.waitForTimeout(250);
          await snapshot('shop-' + name);
        };
        await page.getByRole('dialog').getByRole('button', { name: '가게 관리', exact: true }).click();
        await capture('overview');
        await tab('확장 및 장비');
        await capture('expansion');
        for (const level of [2, 3]) {
          await button('가게 확장').click();
          await capture('confirm-' + level);
          await button('일반 확장').click();
          await page.getByText('Lv.' + level + ' 확장 완료').waitFor();
        }
        if (process.env.DEV_005 === 'equipment') {
          await button('조리기구 구매').click();
          await capture('equipment');
          await page.getByText('구매 후 잔액 10,000원', { exact: true }).waitFor();
          await button('광고 보고 구매').click();
          await button('그만두기').click();
          await button('일반 구매').click();
          await page.getByText(/2번 붕어빵 틀 설치 완료/).waitFor();
        }
        await page.reload();
        await tab('가게 운영');
        await button('가게 관리').click();
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('winter-stall.save')).save.cash), 0);
        await page.getByText('하루 필수 지출', { exact: true }).locator('..')
          .getByText('14,000원', { exact: true }).waitFor();
        if (process.env.DEV_005 === 'equipment') {
          await tab('확장 및 장비');
          const total = page.getByText('총 제조 칸 수').locator('..').getByText('12개', { exact: true });
          await total.waitFor();
          const list = page.getByTestId('stall-equipment-list');
          const second = list.getByText('붕어빵 틀 2호', { exact: true });
          const viewport = await list.boundingBox();
          const fixed = await total.boundingBox();
          await list.evaluate(el => el.scrollTo(0, 95));
          assert.ok((await second.boundingBox()).y < viewport.y + viewport.height);
          assert.deepEqual(await total.boundingBox(), fixed);
          await tab('경영 기록');
          await page.getByText('붕어빵 틀 구매', { exact: true }).waitFor();
          await page.getByText('450,000원', { exact: true }).waitFor();
          await capture('history');
        }
      }
      assert.deepEqual(errors, []);
      return;
    }
    if (process.env.QA_001) {
      await require('./qa001.cjs')(page, 'http://127.0.0.1:' + server.address().port, snapshot);
      assert.deepEqual(errors, []);
      return;
    }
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
    await button('랜덤 배분').click();
    await page.getByText('남은 포인트 0 / 30').waitFor();
    await button('능력치 초기화').click();
    await page.getByText('체력', { exact: true }).waitFor();
    await snapshot('02-allocation');
    await button('외모 감소').click();
    assert.ok(await button('포인트를 배분하세요').isDisabled());
    if (process.env.DEV015) {
      for (const [width, height] of [[568,320],[1024,768],[844,390]]) {
        await page.setViewportSize({ width, height });
        await button('체력 증가').scrollIntoViewIfNeeded();
        await snapshot('stats-' + width);
      }
    }
    await button('체력 증가').click();
    await button('상품 선택').click();
    assert.ok(await button('타코야끼 · 미해금 · 제조 실력 20 달성').isDisabled());
    await button('붕어빵').click();
    await button('붕어빵 장사 시작하기').click();
    await heading('영업 준비').waitFor();
    await page.getByLabel('오늘 날씨 · 맑음', { exact: true }).waitFor();
    if (process.env.DEV015) {
      await button('영업시간').click();
      await page.getByTestId('hours-editor').getByText('내일 개점 체력').waitFor();
      assert.equal(await page.getByTestId('hours-editor').getByRole('button', { name: '휴무' }).count(), 0);
      await snapshot('hours');
      await button('취소').click();
      await snapshot('prep');
      await button('영업 시작').click();
      await button('영업 마감').waitFor();
      await snapshot('service');
      await button('영업 마감').click();
      await page.getByText(/정상 마감/).waitFor();
      await snapshot('settlement');
      await button('다음 날 준비').click();
      await button('휴무').click();
      await page.getByText('오늘은 휴무로 할까요?', { exact: true }).waitFor();
      await button('취소').click();
      await button('휴무 확정').waitFor({ state: 'hidden' });
      await button('영업 시작').waitFor();
      await button('휴무').click();
      await button('휴무 확정').click();
      await page.getByText(/자발적 휴무/).waitFor();
      await snapshot('rest');
      assert.deepEqual(errors, []);
      return;
    }
    await page.getByRole('tab', { name: '가게 운영' }).click();
    await button('칭호 도감').click();
    await page.getByTestId('title-codex-detail').getByText('진행도 0 / 1개', { exact: true }).waitFor();
    await page.getByTestId('title-codex-detail').getByText('획득 조건 붕어빵 1개 판매', { exact: true }).waitFor();
    await button('닫기').click();
    await page.getByRole('tab', { name: '영업 준비' }).click();
    await snapshot('06-prep-dashboard');
    await page.setViewportSize({ width: 667, height: 375 });
    await button('예상 영업 상세보기').scrollIntoViewIfNeeded();
    const startBounds = await button('영업 시작').boundingBox();
    assert.ok(startBounds && startBounds.y >= 0 && startBounds.y + startBounds.height <= 375);
    await snapshot('07-prep-dashboard-667');
    await page.setViewportSize({ width: 844, height: 390 });
    await button('영업시간').click();
    await heading('영업시간 설정').waitFor();
    const hours = page.getByTestId('hours-editor');
    await hours.getByText('13시간', { exact: true }).waitFor();
    assert.ok(await button('영업시간 적용').isDisabled());
    await page.setViewportSize({ width: 568, height: 320 });
    const track = hours.getByLabel(/선택 시간/);
    await page.waitForFunction(() => {
      const box = document.querySelector('[data-testid="hours-editor"]')?.getBoundingClientRect();
      return box && box.height < 320;
    });
    const target = await track.boundingBox();
    assert.ok(target && target.height >= 44);
    const dragHour = async (from, to, dx = 0, dy = 0) => {
      const box = await hours.boundingBox();
      const x = at => box.x + (64.67 + (at - 8) * 24) * box.width / 844 + dx;
      const y = box.y + 279 * box.height / 390 + dy;
      await page.mouse.move(x(from), y);
      await page.mouse.down();
      await page.mouse.move(x(to), y, { steps: 8 });
      await page.mouse.up();
    };
    await dragHour(10, 8, 20, -20);
    await dragHour(21, 24, -20, 20);
    await hours.getByText('16시간 / 최대 16시간').waitFor();
    assert.ok(await button('개점 낮추기').isDisabled());
    assert.ok(await button('마감 높이기').isDisabled());
    await dragHour(8, 24);
    await hours.getByText('1시간 / 최대 16시간', { exact: true }).waitFor();
    assert.ok(await button('마감 낮추기').isDisabled());
    await button('취소').click();
    await button('영업시간').click();
    await page.setViewportSize({ width: 844, height: 390 });
    await hours.getByText('11시간 / 최대 16시간').waitFor();
    const hourControl = await button('마감 낮추기').boundingBox();
    assert.ok(hourControl && hourControl.width >= 44);
    await button('마감 낮추기').click();
    await button('영업시간 적용').click();
    await button('영업시간').click();
    await button('마감 높이기').click();
    await button('영업시간 적용').click();
    await button('영업시간').click();
    await snapshot('09-prep-hours');
    await button('마감 낮추기').click();
    await button('취소').click();
    await button('영업시간').click();
    assert.ok(await button('영업시간 적용').isDisabled());
    await button('닫기').click();
    await page.getByText('16,800원', { exact: true }).waitFor();
    assert.equal(await button('주문하기').count(), 0);
    await openStock();
    await page.getByText('재료 시세 · 1주차', { exact: true }).waitFor();
    await page.setViewportSize({ width: 568, height: 320 });
    const orderButton = button('주문하기');
    await button('슈크림 주문 수량 늘리기').click();
    const orderBounds = await orderButton.boundingBox();
    const closeBounds = await button('닫기').boundingBox();
    assert.ok(orderBounds && orderBounds.y + orderBounds.height <= 320);
    assert.ok(closeBounds && closeBounds.y >= 0);
    await button('슈크림 주문 수량 줄이기').click();
    await page.setViewportSize({ width: 844, height: 390 });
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
    await button('판매 가격').click();
    await button('팥 붕어빵 가격 높이기').click();
    const beanPrice = page.getByLabel('팥 붕어빵 판매가 입력');
    assert.equal(await beanPrice.inputValue(), '800');
    await beanPrice.fill('0');
    assert.ok(await button('판매 가격 적용').isDisabled());
    await beanPrice.fill('750');
    await button('판매 가격 적용').click();
    await button('판매 가격').click();
    await page.locator('input[aria-label="팥 붕어빵 판매가 입력"][value="750"]').waitFor();
    await button('팥 붕어빵 가격 낮추기').click();
    await page.locator('input[aria-label="팥 붕어빵 판매가 입력"][value="650"]').waitFor();
    assert.equal(await beanPrice.inputValue(), '650');
    await beanPrice.fill('700');
    await button('판매 가격 적용').click();
    await page.getByText('27,300원', { exact: true }).waitFor();
    await button('판매 가격').click();
    assert.equal(await page.getByLabel('슈크림 붕어빵 판매가 입력').inputValue(), '800');
    await snapshot('10-prep-prices');
    await button('닫기').click();
    await button('예상 영업 상세보기').click();
    await page.getByText('17:00–20:00 · 퇴근길', { exact: true }).waitFor();
    await button('닫기').click();

    const initialPrep = await page.evaluate(() => localStorage.getItem('winter-stall.save'));
    await page.clock.install();
    await page.evaluate(() => { Math.random = () => 0.1; });
    await start();
    await page.getByText(/^\d{2}:\d{2} → \d{2}:\d{2}$/).waitFor();
    assert.ok(await button('1번 슬롯 반죽 넣기').isDisabled());
    await button('반죽 선택').click();
    await button('1번 슬롯 반죽 넣기').click();
    assert.ok(await button('1번 슬롯 속재료 선택').isDisabled());
    await button('팥 선택').click();
    await button('일시 정지').click();
    const clock = page.getByText(/^\d{2}:\d{2} → \d{2}:\d{2}$/);
    const timeBeforePause = await clock.textContent();
    await page.clock.fastForward(60_000);
    assert.equal(await clock.textContent(), timeBeforePause);
    assert.ok(await button('1번 슬롯 팥 넣기').isDisabled());
    await button('영업 재개').click();
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await button('영업 재개').waitFor();
    const backgroundTime = await clock.textContent();
    await page.clock.fastForward(600_000);
    assert.equal(await clock.textContent(), backgroundTime);
    await page.evaluate(() => {
      Reflect.deleteProperty(document, 'hidden');
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await button('영업 재개').waitFor();
    await page.reload();
    await heading('붕어빵 제조').waitFor();
    await button('영업 재개').waitFor();
    assert.ok(await button('팥 선택').isDisabled());
    await button('영업 재개').click();
    await button('팥 선택').click();
    assert.ok(await button('1번 슬롯 팥 넣기').isEnabled());
    await button('영업 마감').click();
    await heading('1년 차 · 겨울 1일 정산').waitFor();
    await page.evaluate(prep => localStorage.setItem('winter-stall.save', prep), initialPrep);
    await page.reload();
    await heading('영업 준비').waitFor();
    await openStock();
    await page.getByTestId('batter-stock').getByText('보유 7.4kg · 74개분', { exact: true }).waitFor();
    await closeStock();
    await button('판매 가격').click();
    assert.equal(await beanPrice.inputValue(), '700');
    await button('닫기').click();
    await page.evaluate(() => { Math.random = () => 0.1; });

    for (let day = 1; day <= 3; day++) {
      await page.evaluate(value => { Math.random = () => value; }, day === 2 ? 0.5 : day === 3 ? 0.02 : 0.1);
      if (day === 3) {
        await openStock();
        await button('슈크림 주문 수량 늘리기').click();
        await button('주문하기').click();
        await page.getByTestId('cream-stock').getByText('보유 1.0kg · 50개분', { exact: true }).waitFor();
        await closeStock();
        await button('묶음 판매').click();
        await button('묶음 팥 개수 낮추기').click();
        await button('묶음 슈크림 개수 높이기').click();
        await page.getByLabel('묶음 할인율 입력').fill('5');
        await page.getByText('묶음 판매가 2,185원', { exact: true }).waitFor();
        await button('묶음 추가').click();
        await page.getByText('팥 1 + 슈크림 2 · 5% 할인 · 2,185원', { exact: true }).waitFor();
        await button('묶음 팥 개수 높이기').click();
        await button('묶음 슈크림 개수 낮추기').click();
        await page.getByLabel('묶음 할인율 입력').fill('10');
        await button('묶음 추가').click();
        await page.getByText('팥 2 + 슈크림 1 · 10% 할인 · 1,980원', { exact: true }).waitFor();
        await button('팥 2 + 슈크림 1 묶음 수정').click();
        await page.getByLabel('묶음 할인율 입력').fill('15');
        await button('묶음 수정 저장').click();
        await page.getByText('팥 2 + 슈크림 1 · 15% 할인 · 1,870원', { exact: true }).waitFor();
        await page.getByText('팥 1 + 슈크림 2 · 5% 할인 · 2,185원', { exact: true }).waitFor();
        await snapshot('11-prep-bundles');
        await button('닫기').click();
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
        await page.clock.fastForward(162_000);
        await page.getByText('재방문', { exact: true }).waitFor();
      }
      await (day === 1 ? orders.last() : orders.first()).click();
      await page.getByText('완성 재고 ' + (batch - 3) + '개', { exact: true }).waitFor();
      if (day === 1) {
        await page.clock.fastForward(230_000);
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
        await page.clock.fastForward(331_000);
      } else {
        await button('영업 마감').click();
      }
      await heading('1년 차 · 겨울 ' + day + '일 정산').waitFor();
      if (day === 1) {
        await heading('새로운 칭호 획득!').waitFor();
        assert.equal(await button('장착하기').count(), 0);
        await button('확인').click({ trial: true });
        await snapshot('15-title-acquired-normal');
        await button('확인').click();
      }
      await page.getByText(day === 3 ? '2,185원' : '2,100원', { exact: true }).first().waitFor();
      if (day === 3) {
        await page.getByText('조합 판매', { exact: true }).locator('..').getByText('1묶음', { exact: true }).waitFor();
        await page.getByText('조합 매출', { exact: true }).locator('..').getByText('2,185원', { exact: true }).waitFor();
        await page.getByText('총 할인액', { exact: true }).locator('..').getByText('115원', { exact: true }).waitFor();
      }
      const expectSettlementAmount = (label, value) =>
        page.getByText(label, { exact: true }).locator('..').getByText(value, { exact: true }).waitFor();
      await expectSettlementAmount('판매 제품 재료 원가', day === 3 ? '640원' : '600원');
      await expectSettlementAmount('제조 실패 및 폐기 비용', day === 1 ? '400원' : '0원');
      await expectSettlementAmount('가게 유지비', '5,000원');
      await expectSettlementAmount('생활비', '5,000원');
      if (day === 1) {
        await page.getByText('태운 붕어빵', { exact: true }).waitFor();
        await page.getByText('품질 미달 폐기', { exact: true }).waitFor();
        await page.getByText('마감 때 남은 완성품', { exact: true }).waitFor();
        await page.getByText('마감 때 제조 중', { exact: true }).waitFor();
        await snapshot('03-settlement');
      }
      if (day === 3) {
        await button('타이틀').click();
        await button('이어하기 · 1년 차 · 겨울 3일').click();
        await heading('1년 차 · 겨울 3일 정산').waitFor();
      }
      if (day === 1) await page.evaluate(() => { Math.random = () => 0.95; });
      await button('다음 날 준비').click();
      await heading('영업 준비').waitFor();
      if (day === 1) {
        await page.getByLabel('오늘 날씨 · 폭설', { exact: true }).waitFor();
        await page.reload();
        await page.getByLabel('오늘 날씨 · 폭설', { exact: true }).waitFor();
        await snapshot('08-prep-dashboard-history');
      }
      await button('어제의 장사').click();
      await page.getByText('판매 3개 · 남은 완성품 ' + (batch - 3) + '개', { exact: true }).waitFor();
      if (day === 3) {
        await page.getByText('팥 1 + 슈크림 2 · 5% 할인 · 1묶음 판매', { exact: true }).waitFor();
        await page.getByText('팥 2 + 슈크림 1 · 15% 할인 · 0묶음 판매', { exact: true }).waitFor();
        await page.getByText('총 할인액 115원', { exact: true }).waitFor();
        await page.getByText('순이익 -8,455원', { exact: true }).waitFor();
      }
      await button('닫기').click();
      if (day === 3) {
        await button('묶음 판매').click();
        await button('팥 2 + 슈크림 1 묶음 해제').click();
        await page.getByText('팥 2 + 슈크림 1 · 15% 할인 · 1,870원', { exact: true }).waitFor({ state: 'hidden' });
        await page.getByText('팥 1 + 슈크림 2 · 5% 할인 · 2,185원', { exact: true }).waitFor();
        await button('닫기').click();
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
      await heading('1년 차 · 겨울 ' + day + '일 정산').waitFor();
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
    await closeStock();
    await button('설정').click();
    await button('타이틀').click();
    await button('칭호 도감').click();
    await page.getByTestId('title-codex-detail').getByText('첫 손님', { exact: true }).waitFor();
    await button('닫기').click();
    await button('새로운 게임').click();
    await button('새 가게 만들기').click();
    await page.getByLabel('사장님 이름').fill('하늘');
    await page.getByLabel('가게 이름').fill('두 번째 가게');
    await button('상품 선택').click();
    await button('붕어빵').click();
    await button('붕어빵 장사 시작하기').click();
    await heading('영업 준비').waitFor();
    await button('칭호 도감').click();
    await page.getByTestId('title-codex-detail').getByText('첫 손님', { exact: true }).waitFor();
    const firstTitle = page.getByTestId('title-firstSale');
    await page.getByTestId('title-codex-detail').getByText('진행도 1 / 1개', { exact: true }).waitFor();
    await firstTitle.locator('img[src*="title_first_customer."]').waitFor({ state: 'attached' });
    const hiddenTitle = page.getByTestId('title-comebackCapital');
    await hiddenTitle.locator('img[src*="title_hidden_locked."]').waitFor({ state: 'attached' });
    assert.equal(await hiddenTitle.locator('img[src*="title_rags_to_riches."]').count(), 0);
    await page.getByTestId('title-goldenHands').click();
    const codex = page.getByTestId('title-codex-detail');
    await codex.getByText('장착 효과: 최고 품질 판정 시간 +15%', { exact: true }).waitFor();
    await codex.getByText('추후 업데이트 예정', { exact: true }).waitFor();
    await page.getByText('현재 획득 가능 · 일반 0 / 1 · 히든 0 / 4', { exact: true }).waitFor();
    await hiddenTitle.click();
    await codex.getByText('가진 것 없이 시작한 장사가 어디까지 커질 수 있을까?', { exact: true }).waitFor();
    await codex.getByText('장착 효과: ???', { exact: true }).waitFor();
    assert.equal(await codex.getByText(/순자산|진행도/).count(), 0);
    assert.ok(await button('미획득 칭호').isDisabled());
    await firstTitle.click();
    await button('칭호 장착').click();
    await firstTitle.locator('img[src*="title_equipped_frame."]').waitFor({ state: 'attached' });
    await firstTitle.locator('img[src*="title_equipped_marker."]').waitFor({ state: 'attached' });
    await snapshot('14-title-collection');
    await button('칭호 해제').click();
    await firstTitle.locator('img[src*="title_equipped_frame."]').waitFor({ state: 'detached' });
    await button('닫기').click();
    await button('레시피 관리').click();
    await page.getByText(/레시피 2 \/ 9종 해금/).waitFor();
    await snapshot('12-recipe-management');
    const chocolate = page.getByTestId('recipe-chocolate');
    await chocolate.locator('img[src*="bungeoppang_chocolate_cut."]').waitFor({ state: 'attached' });
    await button('초코 붕어빵 상세').click();
    await heading('레시피 상세').waitFor();
    await button('목록으로').click();
    await chocolate.getByRole('button', { name: '레시피 구매' }).click();
    await heading('레시피 해금 확인').waitFor();
    await button('해금 확정').click();
    await heading('새로운 레시피').waitFor();
    await snapshot('13-recipe-acquired');
    await button('확인').click();
    await button('보유').click();
    await page.getByText(/레시피 3 \/ 9종 해금/).waitFor();
    await button('슈크림 붕어빵 판매 메뉴에서 빼기').click();
    await button('초코 붕어빵 판매 메뉴에 넣기').click();
    await button('판매 메뉴 적용').click();
    await button('닫기').click();
    await button('판매 가격').click();
    await page.locator('img[src*="fish_chocolate."]').waitFor({ state: 'attached' });
    await button('닫기').click();
    await openStock();
    await button('초콜릿 속재료 주문 수량 늘리기').click();
    await button('주문하기').click();
    await page.getByTestId('chocolate-stock').getByText(/50개분/).waitFor();
    await page.locator('img[src*="ingredient_chocolate_pack."]').waitFor({ state: 'attached' });
    await closeStock();
    await page.reload();
    await start();
    await button('초콜릿 속재료 선택').waitFor();
    await button('칭호 도감').click();
    assert.ok(await button('영업 중 장착 변경 불가').isDisabled());
    await button('닫기').click();
    await page.locator('img[src*="filling_chocolate."]').waitFor({ state: 'attached' });
    assert.equal(await button('슈크림 선택').count(), 0);
    await button('반죽 선택').click();
    await button('1번 슬롯 반죽 넣기').click();
    await button('초콜릿 속재료 선택').click();
    await button('1번 슬롯 초콜릿 속재료 넣기').click();
    await button('반죽 선택').click();
    await button('1번 슬롯 반죽 덮기').click();
    await page.clock.fastForward(4_000);
    await button('1번 슬롯 뒤집기').locator('img[src*="bungeoppang_chocolate."]').waitFor({ state: 'attached' });
    await button('일시 정지').click();
    await page.reload();
    await button('영업 재개').waitFor();
    await button('1번 슬롯 뒤집기').waitFor();
    await button('영업 마감').click();
    await button('다음 날 준비').click();
    await heading('영업 준비').waitFor();
    await page.evaluate(() => {
      const key = 'winter-stall.save';
      const stored = JSON.parse(localStorage.getItem(key));
      stored.save.career.initialStats.cooking = 1;
      stored.save.currentStats.cooking = 10;
      stored.save.career.failures = 100;
      localStorage.setItem(key, JSON.stringify(stored));
    });
    await page.reload();
    await heading('새로운 칭호 획득!').waitFor();
    await button('장착하기').click();
    await page.getByText('장착 완료', { exact: true }).waitFor();
    await button('확인').click();
    await heading('히든 칭호 발견!').waitFor();
    await button('확인').click({ trial: true });
    await snapshot('16-title-acquired-hidden');
    await button('확인').click();
    await page.reload();
    await heading('영업 준비').waitFor();
    assert.equal(await heading('히든 칭호 발견!').count(), 0);
    await button('칭호 도감').click();
    const revealed = page.getByTestId('title-codex-detail');
    await revealed.getByText('금손의 기적', { exact: true }).waitFor();
    await revealed.getByText('획득 조건 초기 제조 실력 1에서 제조 실력 10 달성', { exact: true }).waitFor();
    await revealed.getByText('장착 효과: 최고 품질 판정 시간 +15%', { exact: true }).waitFor();
    await button('닫기').click();
    for (const [day, year] of [[60, 1], [300, 5]]) {
      await page.evaluate(day => {
        const key = 'winter-stall.save';
        const stored = JSON.parse(localStorage.getItem(key));
        stored.schema = 2;
        stored.save.day = day;
        localStorage.setItem(key, JSON.stringify(stored));
      }, day);
      await page.reload();
      await start();
      await button('영업 마감').click();
      await heading(year + '년 차 · 겨울 60일 정산').waitFor();
      const settled = await page.evaluate(() => localStorage.getItem('winter-stall.save'));
      await page.reload();
      await heading(year + '년 차 · 겨울 60일 정산').waitFor();
      const reloaded = await page.evaluate(() => localStorage.getItem('winter-stall.save'));
      assert.equal(reloaded, settled);
      await button('연말 정산').click();
      await heading(year + '년 차 연말 정산').waitFor();
      await page.waitForTimeout(400);
      await snapshot('annual-' + year);
      if (day === 60) {
        await button('다음 해 필수 지출').click();
        await heading('다음 해 일일 필수 지출').waitFor();
        await button('다음 해 시작').click();
        await button('설정').click();
        await button('연차별 경영 기록').click();
        await heading('2년 차 경영 현황 · 0일').waitFor();
        await button('1년차').click();
        await heading('1년 차 경영 기록 · 60일').waitFor();
        await page.waitForTimeout(400);
        await snapshot('history');
        await button('손익 및 현금 흐름').click();
        assert.equal(await button('다음 해 시작').count(), 0);
        await button('이전 화면으로').click();
        await button('닫기').click();
        await page.getByText('2년 차 · 겨울 1일', { exact: true }).waitFor();
        await page.reload();
        await page.getByText('2년 차 · 겨울 1일', { exact: true }).waitFor();
      } else {
        await button('최종 생존 결과 보기').click();
        await heading('5년간의 겨울 장사를 마쳤습니다!').waitFor();
        assert.equal(await button('다음 날 준비').count(), 0);
        assert.equal(await button('다음 해 시작').count(), 0);
        assert.equal(await button('영업 시작').count(), 0);
        await page.waitForTimeout(400);
        await snapshot('survived');
      }
    }
    await page.evaluate(() => {
      const key = 'winter-stall.save';
      const stored = JSON.parse(localStorage.getItem(key));
      const { endReason, ...save } = stored.save;
      stored.save = { ...save, phase: 'prep', cash: 29999, equippedTitle: undefined, survivedDays: 299,
        ingredients: { batter: 0, beans: 0, cream: 0 }, ingredientLots: { batter: [], beans: [], cream: [] },
        runTitles: ['firstSale'], history: save.history.filter(result => result.day < save.day) };
      localStorage.setItem(key, JSON.stringify(stored));
    });
    await page.reload();
    await page.getByText('폐업 위험 · 예상 부족액 1원', { exact: true }).waitFor();
    await start();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('winter-stall.save')).shift);
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) {
        if (key === 'winter-stall.save' && JSON.parse(value).save.endReason === 'bankrupt') {
          Storage.prototype.setItem = original;
          throw new Error('Test settlement write failure');
        }
        return original.call(this, key, value);
      };
    });
    await button('영업 마감').click();
    await page.getByText('저장에 실패했습니다. 다시 시도해 주세요.', { exact: true }).waitFor();
    const failed = await page.evaluate(() => JSON.parse(localStorage.getItem('winter-stall.save')));
    assert.equal(failed.save.phase, 'prep');
    assert.equal(failed.save.cash, 29999);
    assert.ok(failed.shift);
    await page.reload();
    await button('영업 재개').waitFor();
    await button('영업 마감').click();
    await button('폐업 결과 및 회차 최종 정산').click();
    await heading('포장마차의 불이 꺼졌습니다.').waitFor();
    const closed = await page.evaluate(() => JSON.parse(localStorage.getItem('winter-stall.save')));
    assert.equal(closed.save.endReason, 'bankrupt');
    assert.equal(closed.save.cash, 0);
    assert.equal(closed.save.history.at(-1).payment.unpaid, 1);
    assert.equal(closed.save.survivedDays, 299);
    assert.equal(closed.shift, undefined);
    await page.reload();
    await button('폐업 결과 및 회차 최종 정산').click();
    await heading('포장마차의 불이 꺼졌습니다.').waitFor();
    assert.equal(await button('다음 날 준비').count(), 0);
    assert.equal(await button('다음 해 시작').count(), 0);
    await page.waitForTimeout(400);
    await snapshot('bankrupt');
    await button('타이틀로').click();
    await button('결과 확인 · 5년 차 · 겨울 60일').click();
    await heading('포장마차의 불이 꺼졌습니다.').waitFor();
    await button('다시 도전하기').click();
    await button('새 가게 만들기').click();
    await heading('새 가게 만들기').waitFor();
    await page.getByLabel('사장님 이름').fill('하늘');
    await page.getByLabel('가게 이름').fill('다시 겨울');
    await button('상품 선택').click();
    await button('붕어빵').click();
    await button('붕어빵 장사 시작하기').click();
    await heading('영업 준비').waitFor();
    const restarted = await page.evaluate(() => JSON.parse(localStorage.getItem('winter-stall.save')));
    assert.deepEqual(restarted.titles, closed.titles);
    assert.equal(restarted.save.day, 1);
    assert.equal(restarted.save.survivedDays, 0);
    assert.equal(restarted.save.endReason, undefined);
    assert.equal(restarted.save.career.hadLowCash, false);
    assert.deepEqual(errors, []);
    console.log('Browser smoke passed: trade, inventory, progression, bankruptcy, failed settlement recovery and fresh start.');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
