"""Simulate an interrupted five-second CPU reading in the offline UI."""
from science import studio


with studio() as page:
    for language, retry in [('ru', 'Повторите замер'), ('en', 'Measure again'), ('zh', '请重新测量')]:
        page.select_option('#lang', language)
        page.evaluate("""async () => {
          const prefs={mode:'auto',graphics:'auto'};
          const usage={workingMiB:305,privateMiB:176,percent:10,gpuPercent:2};
          let interrupted=true;
          window.studioDesktop={
            async runtimeSettings(){return {initial:prefs,saved:prefs,active:{},usage}},
            async measureUsage(){
              if(!interrupted)return usage;
              interrupted=false;
              return {workingMiB:286,privateMiB:170,interrupted:true};
            }
          };
          await showRuntime();
        }""")
        assert page.inner_text('#runningCpu') == '10%'
        page.click('#sampleRuntime')
        assert retry in page.inner_text('#measurementNote')
        assert page.inner_text('#runningCpu') == page.inner_text('#runningGpu') == '—'
        assert '286' in page.inner_text('#runningMemory')
        assert '170' in page.inner_text('#runningPrivate')
        page.click('#sampleRuntime')
        assert page.inner_text('#runningCpu') == '10%'
        assert page.inner_text('#runningGpu') == '2%'
        assert retry not in page.inner_text('#measurementNote')
        page.keyboard.press('Escape')
        page.evaluate('delete window.studioDesktop')
print('Interrupted CPU reading, current memory and retry passed in RU/EN/ZH')
