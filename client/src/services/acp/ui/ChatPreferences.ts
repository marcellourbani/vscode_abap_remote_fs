/** Runs inside the webview. Preferences arrive from VS Code, never from generated HTML. */
export const CHAT_PREFERENCES_SCRIPT = `
    let chatSettings = { thinkingStyle: 'collapsedPreview', collapseTools: true, autoExpandFailures: true };
    function applyThoughtPreference(element, streaming) {
      element.open = chatSettings.thinkingStyle === 'expanded'
        || (streaming && chatSettings.thinkingStyle !== 'collapsed');
      element.classList.toggle('fixed-thinking', streaming && chatSettings.thinkingStyle === 'fixedScrolling');
    }
    function setToolExpanded(element, expanded) {
      const output = element.querySelector('.tc-output');
      const toggle = element.querySelector('.tc-toggle');
      if (!output || !toggle) return;
      output.hidden = !expanded || !output.textContent;
      toggle.setAttribute('aria-expanded', String(!output.hidden));
      toggle.className = 'tc-toggle codicon ' + (output.hidden ? 'codicon-chevron-right' : 'codicon-chevron-down');
      toggle.title = output.hidden ? 'Show details' : 'Hide details';
    }
    function applyToolPreference(element, status) {
      element.dataset.status = status;
      const failed = status === 'failed' && chatSettings.autoExpandFailures;
      if (element.dataset.userExpanded === undefined || failed) {
        setToolExpanded(element, failed || !chatSettings.collapseTools);
      }
      if (failed) {
        const list = element.closest('.turn-tools-list');
        if (list) {
          list.classList.remove('collapsed');
          const summary = list.previousElementSibling;
          if (summary) setToolsSummary(summary, parseInt(summary.dataset.count || '0', 10));
        }
      }
    }
    function updateReducedMotion() {
      const reduced = chatSettings.reducedMotion === 'on'
        || (chatSettings.reducedMotion !== 'off' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      document.body.classList.toggle('acp-reduced-motion', reduced);
    }
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', updateReducedMotion);
    function applyChatSettings(settings) {
      chatSettings = settings;
      const style = document.documentElement.style;
      style.setProperty('--acp-chat-font-size', settings.fontSize + 'px');
      if (settings.fontFamily) style.setProperty('--acp-chat-font-family', settings.fontFamily);
      else style.removeProperty('--acp-chat-font-family');
      updateReducedMotion();
      chatMascot.setReducedMotion(settings.reducedMotion);
      document.querySelectorAll('.thought-block').forEach(el => {
        applyThoughtPreference(el, el.classList.contains('streaming'));
      });
      document.querySelectorAll('.tool-call-inline').forEach(el => applyToolPreference(el, el.dataset.status));
      document.querySelectorAll('.turn-tools-list').forEach(list => {
        const failed = chatSettings.autoExpandFailures && list.querySelector('[data-status="failed"]');
        list.classList.toggle('collapsed', chatSettings.collapseTools && !failed && list !== currentToolsListEl);
        const summary = list.previousElementSibling;
        if (summary) setToolsSummary(summary, parseInt(summary.dataset.count || '0', 10));
      });
    }
`

export const CHAT_PREFERENCES_STYLES = `
    .messages {
      font-size: var(--acp-chat-font-size, 13px);
      font-family: var(--acp-chat-font-family, var(--vscode-font-family));
    }
    .messages pre, .messages code {
      font-family: var(--vscode-editor-font-family);
    }
    .thought-block.fixed-thinking .thought-content { max-height: 200px; overflow-y: auto; }
    body.acp-reduced-motion *, body.acp-reduced-motion *::before, body.acp-reduced-motion *::after {
      animation: none !important;
      transition: none !important;
      scroll-behavior: auto !important;
    }
`
