"""Synthetic session recovery in the generated Hub. Run after nuxi generate.
Same Python Playwright, HUB_STATIC_ROOT and CHROME_BIN setup as workspace_navigation.py.
"""
import os
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright, expect
from workspace_navigation import ROOT, FIXTURE

SESSION = """
;(() => {
  const original = window.fetch
  // The simulated cookie stays expired on reload. Only test counters persist.
  const loads = Number(sessionStorage.getItem('qa-loads')) + 1
  sessionStorage.setItem('qa-loads', String(loads))
  const qa = window.sessionQA = { loads, status: loads > 1 ? 401 : 200, probes: 0, messages: 0, writes: 0 }
  const json = (data, status=200) => new Response(JSON.stringify(data), { status, headers:{'Content-Type':'application/json'} })
  window.fetch = async (input, init={}) => {
    const u = new URL(input instanceof Request ? input.url : input, location.href)
    if (u.origin === location.origin && u.pathname.startsWith('/api/')) {
      if (init.method && init.method !== 'GET') qa.writes++
      if (u.pathname === '/api/mail/session') {
        qa.probes++
        if (qa.status === 0) throw new TypeError('offline')
        if (qa.status !== 200) return json({}, qa.status)
      }
      if (u.pathname === '/api/preferences/mail') return json({preferences:{
        visualReading:true,plainReading:false,organizedReading:true,compact:false,snippets:true,
        animations:false,grouped:false,remoteImages:true,windowedMail:false,autoRefresh:false,notifications:false
      },version:1})
      if (u.pathname === '/api/mail/messages') qa.messages++
      if (u.pathname === '/api/calendar/events' && qa.calendar401) return json({},401)
    }
    return original(input,init)
  }
})()
"""

def route(r):
    url = urlparse(r.request.url)
    if url.hostname != 'hub.example.test':
        return r.abort()
    f = (ROOT / unquote(url.path).lstrip('/')).resolve()
    if f.is_dir():
        f = f / 'index.html'
    if not f.is_relative_to(ROOT) or not f.is_file():
        return r.fulfill(status=404, body='Fixture only')
    return r.fulfill(path=str(f))

def run(browser, width, height, backdrop, draft=False):
    page = browser.new_page(viewport={'width':width, 'height':height}, reduced_motion='reduce')
    page.clock.install()
    page.add_init_script(FIXTURE + SESSION)
    page.route('**/*', route)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto('https://hub.example.test', wait_until='domcontentloaded')
    page.wait_for_function('sessionQA.messages === 1')
    modal = page.get_by_role('alertdialog', name='Sessão encerrada')
    # Only a 401 from the session endpoint is definitive; a SOAP error isn't.
    page.evaluate("sessionQA.calendar401=true; document.dispatchEvent(new Event('visibilitychange'))")
    expect(page.get_by_text('Não foi possível atualizar os lembretes.', exact=False)).to_be_visible()
    expect(modal).to_have_count(0)
    for status in (0, 503):
        count = page.evaluate('sessionQA.probes')
        page.evaluate("status => { sessionQA.status=status; window.dispatchEvent(new Event('focus')) }", status)
        page.wait_for_function('old => sessionQA.probes > old', arg=count)
        expect(modal).to_have_count(0)
    if draft:
        page.get_by_role('button', name='Escrever', exact=True).click()
        subject = page.get_by_placeholder('Assunto da mensagem')
        subject.fill('Rascunho de teste')
        page.evaluate("sessionQA.status=401; window.dispatchEvent(new Event('focus'))")
    elif backdrop:
        page.evaluate("sessionQA.status=401; document.dispatchEvent(new Event('visibilitychange'))")
    else:
        page.evaluate('sessionQA.status=401')
        page.clock.fast_forward(61_000)
        assert page.evaluate('sessionQA.messages') == 1  # mailbox refresh disabled
    expect(modal).to_be_visible()
    expect(page.get_by_text('Não foi possível atualizar os lembretes.', exact=False)).to_have_count(0)
    button = modal.get_by_role('button', name='Recarregar página')
    expect(button).to_be_focused()
    page.keyboard.press('Escape')
    modal.get_by_role('heading').click()
    expect(modal).to_be_visible()
    assert page.evaluate('sessionQA.loads===1 && sessionQA.writes===0')
    if draft:
        # The application must leave the draft mounted but not autosave or retry
        # it while disconnected. Cancelling native navigation must permit retry.
        page.clock.fast_forward(16_000)
        expect(subject).to_have_value('Rascunho de teste')
        assert page.evaluate('sessionQA.writes===0')
        prompts = []
        def protect(dialog):
            prompts.append(dialog.type)
            if len(prompts) == 1:
                dialog.dismiss()
            else:
                dialog.accept()
        page.on('dialog', protect)
        button.click()
        assert prompts == ['beforeunload']
        expect(modal).to_be_visible()
        expect(subject).to_have_value('Rascunho de teste')
    with page.expect_navigation(wait_until='domcontentloaded'):
        if backdrop:
            page.mouse.click(8, 8)
        else:
            button.click()
    expect(page.get_by_role('button', name='Conectar ao correio')).to_be_visible()
    page.wait_for_function('sessionQA.probes>=1')
    page.clock.fast_forward(121_000)
    expect(modal).to_have_count(0)
    assert page.evaluate('sessionQA.loads===2 && sessionQA.probes===1 && sessionQA.writes===0')
    assert not errors, errors
    print(width, 'draft' if draft else 'backdrop' if backdrop else 'button', 'OK', flush=True)
    page.close()

if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN'))
        run(browser, 1093, 614, False)
        run(browser, 390, 844, True)
        run(browser, 1440, 900, False, draft=True)
        browser.close()
