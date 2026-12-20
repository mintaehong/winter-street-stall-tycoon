const assert = require('node:assert/strict');
const { defaultStats } = require('../.test-build/src/config/balance');
const { newGame, forecastShift, startShift, settle, nextDay } = require('../.test-build/src/engine/game');
const { encodeGame } = require('../.test-build/src/stores/checkpoint');

module.exports = async (page,url,snapshot) => {
  const key='winter-stall.save';
  const read = k => page.evaluate(id => localStorage.getItem(id),k);
  const button = name => page.getByRole('button',{name,exact:true});
  const original = newGame({owner:'검수',shop:'실제 저장',stats:defaultStats});
  const shift = startShift(original);
  Object.assign(shift.stats,{visits:10,buyers:8,sold:24});
  const save = nextDay(settle(original,shift));
  save.cash=999999999999;
  await page.addInitScript(data => {
    if (!localStorage.getItem('winter-stall.save')) localStorage.setItem('winter-stall.save',data);
  },encodeGame(save,{}));
  await page.goto(url+'/game');
  page.setDefaultTimeout(8000);
  await button('가게 관리').click();
  await page.getByText(new RegExp('오늘 예상 방문 '+forecastShift(save).visitors+'명')).waitFor();
  await page.getByText(/평균 방문 10.0명 · 평균 판매 24.0개 · 주문 완료율 80.0%/).scrollIntoViewIfNeeded();
  await snapshot('recent');
  await page.setViewportSize({width:568,height:320});
  await button('확장 검토').click();
  await page.getByText(/999,999,999,999원/).first().waitFor();
  const hold=button('확장 보류');
  const confirm=page.getByRole('button',{name:/Lv.2 확장 확정/});
  await hold.evaluate(el=>{
    const dialog=el.parentElement.parentElement;
    dialog.style.width='500px';
    dialog.style.height='280px';
    for(const node of dialog.querySelectorAll('div')) {
      if(!node.children.length && node.innerText) node.style.fontSize=parseFloat(getComputedStyle(node).fontSize)*1.3+'px';
    }
  });
  await page.getByText(/축소·환불/).scrollIntoViewIfNeeded();
  for(const b of [hold,confirm]) {
    const r=await b.boundingBox();
    assert.ok(r.x>=34 && r.x+r.width<=534 && r.y>=20 && r.y+r.height<=300,JSON.stringify(r));
  }
  await snapshot('safe-font');
  await hold.click();
  await page.setViewportSize({width:844,height:390});
  await button('닫기').click();
  const before=await read(key);
  const menu=async()=>{
    await button('설정').click();
    await button('개발 검수').click();
  };
  await menu();
  await page.waitForTimeout(400);
  await snapshot('review');
  await button('검수 회차 새로 만들기').click();
  await button('영업 재개').waitFor();
  assert.equal(await page.getByRole('button',{name:/번째 주문/}).count(),15);
  await page.setViewportSize({width:568,height:320});
  await page.waitForTimeout(350);
  await snapshot('stress');
  await button('영업 재개').click();
  assert.equal(await button('2홈 동시 조작').count(), 0);
  await button('반죽 선택').click();
  await button('1번 슬롯 반죽 넣기').click();
  await button('일시 정지').click();
  await button('영업 재개').waitFor();
  const test=JSON.parse(await read(key+'.qa002'));
  assert.equal(test.shift.ingredients.batter,99);
  assert.equal(test.shift.slots[3].phase, 'empty');
  assert.equal(test.shift.slots.length,36);
  assert.equal(await read(key),before);
  await page.reload();
  await menu();
  await button('검수 저장 이어하기').click();
  await button('영업 재개').waitFor();
  assert.equal(await read(key),before);
  await page.reload();
  await menu();
  await page.getByLabel('입장 시도',{exact:true}).fill('0');
  await button('검수 회차 새로 만들기').click();
  await page.getByText(/검수 전용 · 앱 재시작/).waitFor();
  await menu();
  await button('실제 회차 복귀').click();
  await page.getByText(/실제 저장/).waitFor();
  assert.equal(await read(key),before);
  // In-memory browser fixture in an isolated Playwright context.
  const large = require('./dev006.cjs')(5);
  large.recipes.unlocked.push('dubai');
  large.recipes.active=['beans','dubai'];
  large.ingredients={batter:100,beans:50,dubai:50};
  const long = startShift(large);
  long.food.dubai=[90,95];
  await page.evaluate(data=>localStorage.setItem('winter-stall.save',data),encodeGame(large,{},long));
  await page.reload();
  await button('영업 재개').waitFor();
  await button('두바이 초콜릿 속재료 선택').scrollIntoViewIfNeeded();
  const stock=page.getByText('두바이 초콜릿 · 완성 2개',{exact:true});
  await stock.scrollIntoViewIfNeeded();
  assert.ok(await stock.evaluate(el=>el.scrollHeight<=el.clientHeight+1));
  await snapshot('long');
};
