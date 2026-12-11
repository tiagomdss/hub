"""Synthetic Chromium regression checks. First run nuxi generate. No live services needed.
Requires Python Playwright + Chromium. HUB_STATIC_ROOT / CHROME_BIN are optional.
"""
import os, sys
from pathlib import Path
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright, expect

ROOT = Path(os.environ.get('HUB_STATIC_ROOT', Path(__file__).resolve().parents[2]/'.output/public')).resolve()
FIXTURE = """
(() => {
const original = window.fetch.bind(window)
const addressbook = window.addressbookQA={hold:false, fail:false, writes:0}
const contact=(id)=>({id:String(id),name:'Pessoa '+id,email:'person'+id+'@example.test',company:'Teste',phone:'123',version:'1'})
window.fetch=async (input,init={})=>{
  const u=new URL(input instanceof Request ? input.url : input,location.href)
  if(u.origin!==location.origin || !u.pathname.startsWith('/api/')) return original(input,init)
  const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}})
  switch(u.pathname){
    case '/api/auth/options':return json({keycloak:false})
    case '/api/mail/session':return json({email:'qa@example.test'})
    case '/api/preferences/mail':return json({preferences:{animations:false,autoRefresh:false},version:1})
    case '/api/preferences/hub':return json({settings:{},version:1})
    case '/api/mail/folders':return json([{id:'2',name:'Caixa de entrada',depth:0,ancestors:[],unread:0,total:0}])
    case '/api/mail/messages':return json({messages:[],more:false})
    case '/api/mail/quota':return json({used:0,limit:1000})
    case '/api/hub/external-apps':return json({apps:[]})
    case '/api/hub/profile':return json({email:'qa@example.test',name:'Teste'})
    case '/api/calendar/events':return json({calendars:[{id:'10',name:'Agenda fictícia'}],events:[],truncated:false})
    case '/api/directory/access':return json({allowed:false})
    case '/api/mail/addressbook':{
      if(init.method==='POST'){addressbook.writes++;return json({id:'1',action:'contact'})}
      if(addressbook.hold){await new Promise(resolve=>addressbook.release=resolve);addressbook.hold=false;delete addressbook.release}
      if(addressbook.fail){addressbook.fail=false;return json({statusMessage:'Consulta simulada indisponível.'},503)}
      const off=Number(u.searchParams.get('offset'))||0
      return json({contacts:[contact(off+1)],more:off===0,nextOffset:off+50})
    }
    default:return json({},404)
  }
}
})()
"""
def check(stage, result):
    print(stage, 'OK' if result else 'FAIL', flush=True)
    return not result

def run(browser, w, h):
    page=browser.new_page(viewport={'width':w,'height':h}, reduced_motion='reduce')
    page.set_default_timeout(8000)
    page.add_init_script(FIXTURE)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    def route(r):
        u=urlparse(r.request.url)
        if u.hostname!='hub.example.test': return r.abort()
        f=(ROOT/unquote(u.path).lstrip('/')).resolve()
        if f.is_dir(): f=f/'index.html'
        if not f.is_relative_to(ROOT) or not f.is_file(): return r.fulfill(status=404,body='Fixture only')
        return r.fulfill(path=str(f))
    page.route('**/*',route)
    page.goto('https://hub.example.test',wait_until='domcontentloaded')
    def launch(app):
        page.get_by_role('button',name='Aplicativos do Hub').click()
        page.locator('[data-hub-app="'+app+'"]').click()
    def text(sel):return page.locator(sel).inner_text()
    failed=False
    launch('calendar')
    cells=page.locator('.calendar-day')
    expect(cells).to_have_count(42)
    today=cells.evaluate_all("(cells)=>cells.findIndex(c=>c.getAttribute('data-today')==='true')")
    target=cells.nth(41 if 0<=today<21 else 0)
    target_aria=target.get_attribute('aria-label').split(' · ')[0]
    target.click()
    page.get_by_role('button',name='Dia',exact=True).click()
    expect(cells).to_have_count(1)
    failed|=check(f'{w}: selected date -> Day',cells.first.get_attribute('aria-label').startswith(target_aria+' · '))
    page.get_by_role('button',name='Semana',exact=True).click()
    expect(cells).to_have_count(7)
    failed|=check(f'{w}: selected date -> Week',any(v.startswith(target_aria+' · ') for v in cells.evaluate_all("(cells)=>cells.map(c=>c.getAttribute('aria-label'))")))
    launch('contacts')
    row=page.get_by_role('button',name='Pessoa 1',exact=False)
    expect(row).to_be_visible()
    region=page.get_by_role('region',name='Contatos de e-mail')
    def button(label):return region.get_by_role('button',name=label,exact=True)
    # Delayed reload must not allow an edit that disappears when the response arrives.
    page.evaluate('addressbookQA.hold=true')
    button('Atualizar').click()
    page.wait_for_function("typeof addressbookQA.release==='function'")
    safe=row.is_disabled()
    if not safe:
        row.click()
        region.get_by_label('Nome',exact=True).fill('Alteração fictícia ainda não salva')
    page.evaluate('addressbookQA.release()')
    expect(region.locator('.addressbook-list')).to_have_attribute('aria-busy','false')
    failed|=check(f'{w}: no discarded contact edit during refresh',safe or region.get_by_label('Nome',exact=True).is_visible())
    # An already-open, pristine editor must also lock its fields until a pending refresh completes.
    row.click()
    page.evaluate('addressbookQA.hold=true')
    button('Atualizar').click()
    page.wait_for_function("typeof addressbookQA.release==='function'")
    safe=region.get_by_label('Nome',exact=True).is_disabled()
    page.evaluate('addressbookQA.release()')
    expect(region.locator('.addressbook-list')).to_have_attribute('aria-busy','false')
    failed|=check(f'{w}: existing contact form locks during refresh',safe)
    page.evaluate('addressbookQA.fail=true')
    button('Próxima').click()
    expect(region.get_by_role('alert')).to_contain_text('Consulta simulada')
    failed|=check(f'{w}: unavailable next page keeps first page and label',row.is_visible() and 'Página 1' in text('.addressbook-list footer'))
    button('Próxima').click()
    expect(page.get_by_role('button',name='Pessoa 51',exact=False)).to_be_visible()
    failed|=check(f'{w}: successful retry advances once','Página 2' in text('.addressbook-list footer'))
    button('Anterior').click()
    expect(region.locator('.addressbook-list')).to_have_attribute('aria-busy','false')
    failed|=check(f'{w}: back after retry returns to first page',row.is_visible() and 'Página 1' in text('.addressbook-list footer'))
    # A confirmed save cannot leave an already-used request ID in an editable form when its reload fails.
    region.locator('.addressbook-list > button').first.click()
    region.get_by_label('Nome',exact=True).fill('Contato editado')
    page.evaluate('addressbookQA.fail=true')
    button('Salvar contato').click()
    dialog=page.get_by_role('dialog')
    expect(dialog).to_be_visible()
    dialog.get_by_role('button',name='Confirmar',exact=True).click()
    expect(region.get_by_role('alert')).to_contain_text('Consulta simulada')
    failed|=check(f'{w}: successful write closes the stale form even if reload fails',page.evaluate('addressbookQA.writes')==1 and not region.get_by_label('Nome',exact=True).is_visible())
    failed|=check(f'{w}: no horizontal document overflow',page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    failed|=check(f'{w}: no uncaught page errors: {errors}',not errors)
    page.close()
    return failed

if __name__=='__main__':
    assert (ROOT/'index.html').is_file(), f'Generate the site first: {ROOT}'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN'))
        failed=False
        for width,height in [(1440,900),(1093,614),(390,844)]:
            failed|=run(browser,width,height)
        browser.close()
        sys.exit(failed)
