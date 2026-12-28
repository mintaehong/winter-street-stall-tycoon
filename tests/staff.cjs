// Run npm test first, then point STAFF_URL at a development Metro web server.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { newGame } = require('../.test-build/src/engine/game');
const { defaultStats } = require('../.test-build/src/config/balance');
const { encodeGame } = require('../.test-build/src/stores/checkpoint');

async function run() {
  const browser = await chromium.launch({ executablePath:process.env.BROWSER_PATH });
  const page = await browser.newPage({ viewport:{width:844,height:390},deviceScaleFactor:3,isMobile:true,hasTouch:true });
  const errors = [];
  page.on('pageerror',e => { errors.push(e.message); console.error(e.message); });
  const url = process.env.STAFF_URL;
  const button = name => page.getByRole('button',{name,exact:typeof name === 'string'});
  const snapshot = async id => {
    await page.waitForTimeout(350);
    if (process.env.SCREENSHOT_DIR) await page.screenshot({path:process.env.SCREENSHOT_DIR+'/ART-002.13'+id+'.png'});
  };
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('winter-stall.save')).save);
  const tap = name => button(name).first().tap();
  try {
    await page.goto(url);
    const save = newGame({owner:'겨울',shop:'눈꽃',stats:defaultStats});
    Object.assign(save,{stallLevel:5,cash:84200,day:4,eventDay:4,weather:'lightSnow'});
    save.equipment = Array.from({length:6},(_,i)=>({...save.equipment[0],position:i+1,id:'grill-'+(i+1)}));
    const load = async save => {
      await page.evaluate(value => localStorage.setItem('winter-stall.save',value),encodeGame(save,{}));
      await page.goto(url+'/game');
      await button('영업 시작').waitFor();
      page.setDefaultTimeout(5000);
      await page.getByRole('tab',{name:'가게 운영'}).tap();
      await tap('직원 관리');
      await button('고용하기').first().waitFor();
    };
    await load(save);
    await snapshot('A0');
    for (let n=1;n<=3;n++) {
      await tap('고용하기');
      await button('취소').waitFor();
      if (n===1) {
        await tap('취소');
        assert.equal((await read()).employees.length,0);
        await tap('고용하기');
        await button('취소').waitFor();
      }
      if (n===3) await snapshot('D');
      await button('고용하기').last().tap();
      await button('취소').waitFor({state:'hidden'});
      const current = await read();
      assert.equal(current.employees.length,n);
      assert.equal(current.cash,save.cash);
      if (n===2) await snapshot('A');
    }
    await snapshot('A3');
    assert.equal(await button('고용하기').count(),0);
    await tap(/^직원 1 담당 메뉴/);
    await page.getByText('담당 메뉴 1/2종').waitFor();
    assert.ok(await button('담당 업무 적용').isDisabled());
    await tap('팥 붕어빵');
    await page.getByText('담당 메뉴 0/2종').waitFor();
    assert.ok(await button('담당 업무 적용').isDisabled());
    await tap('팥 붕어빵');
    await tap('슈크림 붕어빵');
    await button(/직원 2 담당$/).scrollIntoViewIfNeeded();
    assert.ok(await button(/직원 2 담당$/).isDisabled());
    await snapshot('C');
    await tap('담당 업무 적용');
    await tap(/^직원 1 근무시간/);
    await page.getByText('팥 · 슈크림 붕어빵').first().waitFor();
    assert.ok(await button('근무시간 적용').isDisabled());
    await tap('출근 높이기');
    await snapshot('B');
    await page.getByRole('switch').tap();
    assert.ok(await button('출근 높이기').isDisabled());
    await snapshot('B-off');
    await tap('근무시간 적용');
    await tap(/직원 1 근무시간 오늘 미근무/);
    assert.equal((await read()).employees[0].shiftOpen,11);
    assert.equal((await read()).employees[0].secondMenu,'cream');
    await page.getByRole('switch').tap();
    await tap('근무시간 적용');
    await button(/^직원 1 근무시간 11/).waitFor();
    assert.equal((await read()).employees[0].off,false);
    for (const [width,height] of [[568,320],[1194,834]]) {
      await page.setViewportSize({width,height});
      await snapshot('A'+width);
      await tap(/^직원 1 담당 조리기구/);
      await snapshot('C'+width);
      await tap('취소');
      await tap(/^직원 1 근무시간/);
      await snapshot('B'+width);
      await tap('취소');
    }
    await page.setViewportSize({width:844,height:390});
    await load({...save,equipment:save.equipment.slice(0,1)});
    assert.ok(await button('고용하기').first().isDisabled());
    await snapshot('blocked');
    const active = ['beans','cream','cheese','chocolate','creamCheese','dubai'];
    await load({...save, currentStats:{...save.currentStats,cooking:10},
      recipes:{...save.recipes,active,unlocked:active},
      employees:[{name:'겨울이',menu:'creamCheese',secondMenu:'dubai',equipmentId:'grill-2'}]});
    await snapshot('long');
    await tap(/^겨울이 담당 메뉴/);
    await button('두바이 초콜릿 붕어빵').scrollIntoViewIfNeeded();
    assert.ok(await button('치즈 붕어빵').isDisabled());
    await snapshot('scroll');
    await tap('취소');
    await tap(/^겨울이 근무시간/);
    await page.mouse.move(121,266);
    await page.mouse.down();
    await page.mouse.move(241,266,{steps:6});
    await page.mouse.up();
    await page.getByText('6시간',{exact:true}).waitFor();
    await snapshot('drag');
    await tap('취소');
    assert.equal((await read()).employees[0].shiftOpen,10);
    assert.deepEqual(errors,[]);
    console.log('Staff checks passed');
  } catch (error) {
    console.error((await page.locator('body').innerText()).slice(-650));
    throw error;
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode=1; });
