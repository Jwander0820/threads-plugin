import {
    acceptPageDisclosure,
    declineOrRevokeConsent,
    setNetworkCaptureConsent
} from '../shared/consent-state.js';
import { detectPageTheme } from '../shared/media-dialog.js';
import { BRAND_ICON_DATA_URL } from './brand-icon.js';
import { getExtensionMessage } from './i18n.js';

const DISCLOSURE_ID = 'threads-plugin-disclosure-v1';
const ICON_ADVANCED = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/></svg>';

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
}

// Same monochrome tokens as the media picker (threads-runtime.js) and the options
// page, so the first thing a new user sees matches the rest of the extension.
const DISCLOSURE_CSS = `
  #${DISCLOSURE_ID}{
    --tp-bg:#ffffff;--tp-surface:#f4f4f5;--tp-text:#0f0f10;--tp-muted:#6b6b70;
    --tp-border:rgba(0,0,0,.08);--tp-border-strong:rgba(0,0,0,.16);--tp-hover:rgba(0,0,0,.05);
    --tp-accent:#0a84ff;--tp-backdrop:rgba(15,15,16,.5);
    --tp-shadow:0 24px 80px rgba(0,0,0,.22),0 2px 8px rgba(0,0,0,.08);--tp-icon-ring:transparent;--tp-track:#d4d4d8;
    position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:16px;box-sizing:border-box;
    background:var(--tp-backdrop);color:var(--tp-text);color-scheme:light;
    font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;
    font-size:14px;line-height:1.5;letter-spacing:0;text-align:left;
    animation:tp-disclosure-fade 140ms ease-out}
  #${DISCLOSURE_ID}[data-theme="dark"]{
    --tp-bg:#181818;--tp-surface:#212121;--tp-text:#f3f5f7;--tp-muted:#9a9a9f;
    --tp-border:rgba(255,255,255,.08);--tp-border-strong:rgba(255,255,255,.18);--tp-hover:rgba(255,255,255,.07);
    --tp-accent:#3b9bff;--tp-backdrop:rgba(0,0,0,.7);
    --tp-shadow:0 24px 80px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.04);--tp-icon-ring:rgba(255,255,255,.12);--tp-track:#4a4a50;
    color-scheme:dark}
  #${DISCLOSURE_ID} *,#${DISCLOSURE_ID} *::before,#${DISCLOSURE_ID} *::after{box-sizing:border-box;font-family:inherit;letter-spacing:inherit}
  #${DISCLOSURE_ID} .tp-disclosure-card{width:min(480px,100%);max-height:calc(100vh - 32px);overflow:auto;padding:24px;
    background:var(--tp-bg);border:1px solid var(--tp-border);border-radius:20px;box-shadow:var(--tp-shadow);
    animation:tp-disclosure-rise 180ms cubic-bezier(.2,.8,.2,1)}
  #${DISCLOSURE_ID} .tp-disclosure-head{display:flex;align-items:center;gap:12px;margin:0 0 16px}
  #${DISCLOSURE_ID} .tp-disclosure-icon{display:block;width:40px;height:40px;flex:none;margin:0;border-radius:10px;box-shadow:0 0 0 1px var(--tp-icon-ring)}
  #${DISCLOSURE_ID} .tp-disclosure-eyebrow{margin:0;color:var(--tp-muted);font-size:12px;font-weight:600;line-height:1.4}
  #${DISCLOSURE_ID} h2{margin:2px 0 0;padding:0;color:var(--tp-text);font-size:19px;font-weight:700;line-height:1.3;letter-spacing:-.01em}
  #${DISCLOSURE_ID} p{margin:0;color:var(--tp-muted);font-size:14px;line-height:1.65}
  #${DISCLOSURE_ID} .tp-disclosure-option{display:flex;align-items:center;gap:12px;margin:16px 0 0;padding:12px 14px;
    border:1px solid transparent;border-radius:14px;background:var(--tp-surface);cursor:pointer;transition:border-color .16s ease}
  #${DISCLOSURE_ID} .tp-disclosure-option:has(.tp-disclosure-switch:checked){border-color:var(--tp-border-strong)}
  #${DISCLOSURE_ID} .tp-disclosure-option-icon{display:grid;place-items:center;width:32px;height:32px;flex:none;align-self:flex-start;
    border-radius:9px;background:var(--tp-bg);color:var(--tp-muted);transition:color .16s ease}
  #${DISCLOSURE_ID} .tp-disclosure-option:has(.tp-disclosure-switch:checked) .tp-disclosure-option-icon{color:var(--tp-text)}
  #${DISCLOSURE_ID} .tp-disclosure-option-icon svg{display:block;width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  #${DISCLOSURE_ID} .tp-disclosure-option-text{display:flex;flex:1;flex-direction:column;gap:3px;min-width:0}
  #${DISCLOSURE_ID} .tp-disclosure-option-title{display:flex;flex-wrap:wrap;align-items:center;gap:6px;color:var(--tp-text);font-size:14px;font-weight:600;line-height:1.4}
  #${DISCLOSURE_ID} .tp-disclosure-badge{padding:1px 7px;border:1px solid var(--tp-border-strong);border-radius:999px;color:var(--tp-muted);font-size:11px;font-weight:600;line-height:1.5}
  #${DISCLOSURE_ID} .tp-disclosure-option-hint{color:var(--tp-muted);font-size:12.5px;line-height:1.6}
  #${DISCLOSURE_ID} .tp-disclosure-switch{appearance:none;position:relative;flex:none;width:44px;height:26px;margin:0;padding:0;border:0;
    border-radius:999px;background:var(--tp-track);cursor:pointer;transition:background-color .16s ease}
  #${DISCLOSURE_ID} .tp-disclosure-switch::before{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:999px;
    background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .16s ease}
  #${DISCLOSURE_ID} .tp-disclosure-switch:checked{background:var(--tp-text)}
  #${DISCLOSURE_ID} .tp-disclosure-switch:checked::before{transform:translateX(18px);background:var(--tp-bg)}
  #${DISCLOSURE_ID} .tp-disclosure-switch:disabled{opacity:.45;cursor:default}
  #${DISCLOSURE_ID} .tp-disclosure-switch:focus-visible{outline:2px solid var(--tp-accent);outline-offset:2px}
  #${DISCLOSURE_ID} .tp-disclosure-actions{display:flex;flex-wrap:wrap;gap:10px;margin:20px 0 0}
  #${DISCLOSURE_ID} button{min-height:38px;margin:0;padding:0 16px;border:1px solid var(--tp-text);border-radius:10px;
    background:var(--tp-text);color:var(--tp-bg);font-size:14px;font-weight:600;line-height:1;white-space:nowrap;cursor:pointer;
    transition:opacity .12s ease,background-color .12s ease}
  #${DISCLOSURE_ID} button:hover:enabled{opacity:.86}
  #${DISCLOSURE_ID} button[data-action="decline"]{border-color:var(--tp-border-strong);background:transparent;color:var(--tp-text)}
  #${DISCLOSURE_ID} button[data-action="decline"]:hover:enabled{opacity:1;background:var(--tp-hover)}
  #${DISCLOSURE_ID} button:disabled{opacity:.45;cursor:default}
  #${DISCLOSURE_ID} button:focus-visible{outline:2px solid var(--tp-accent);outline-offset:2px}
  @keyframes tp-disclosure-fade{from{opacity:0}to{opacity:1}}
  @keyframes tp-disclosure-rise{from{opacity:0;transform:translateY(8px) scale(.985)}to{opacity:1;transform:none}}
  @media (max-width:420px){
    #${DISCLOSURE_ID} .tp-disclosure-card{padding:20px}
    #${DISCLOSURE_ID} .tp-disclosure-option-icon{display:none}
    #${DISCLOSURE_ID} .tp-disclosure-actions button{flex:1}}
  @media (prefers-reduced-motion:reduce){
    #${DISCLOSURE_ID},#${DISCLOSURE_ID} .tp-disclosure-card{animation:none}
    #${DISCLOSURE_ID} button,#${DISCLOSURE_ID} .tp-disclosure-option,#${DISCLOSURE_ID} .tp-disclosure-option-icon,
    #${DISCLOSURE_ID} .tp-disclosure-switch,#${DISCLOSURE_ID} .tp-disclosure-switch::before{transition:none}}`;

export function showDisclosure({ document, onAccept, onDecline, getMessage = getExtensionMessage }) {
    const message = (key) => escapeHtml(getMessage(key));
    document.getElementById(DISCLOSURE_ID)?.remove();
    const root = document.createElement('div');
    root.id = DISCLOSURE_ID;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', `${DISCLOSURE_ID}-title`);
    root.innerHTML = `
      <div class="tp-disclosure-card">
        <div class="tp-disclosure-head">
          <img class="tp-disclosure-icon" src="${BRAND_ICON_DATA_URL}" width="40" height="40" alt="">
          <div>
            <p class="tp-disclosure-eyebrow">Threads Plugin</p>
            <h2 id="${DISCLOSURE_ID}-title">${message('disclosureHeading')}</h2>
          </div>
        </div>
        <p>${message('disclosureIntro')}</p>
        <label class="tp-disclosure-option">
          <span class="tp-disclosure-option-icon">${ICON_ADVANCED}</span>
          <span class="tp-disclosure-option-text">
            <span class="tp-disclosure-option-title">${message('disclosureNetworkCaptureLabel')}<span class="tp-disclosure-badge">${message('disclosureNetworkCaptureBadge')}</span></span>
            <span class="tp-disclosure-option-hint" id="${DISCLOSURE_ID}-capture-hint">${message('disclosureNetworkCaptureHint')}</span>
          </span>
          <input class="tp-disclosure-switch" type="checkbox" role="switch" data-option="network-capture" aria-describedby="${DISCLOSURE_ID}-capture-hint">
        </label>
        <div class="tp-disclosure-actions">
          <button type="button" data-action="accept">${message('disclosureAccept')}</button>
          <button type="button" data-action="decline">${message('disclosureDecline')}</button>
        </div>
      </div>`;
    const style = document.createElement('style');
    style.textContent = DISCLOSURE_CSS;
    root.appendChild(style);

    // The script runs at document_start, before Threads paints its theme, so look
    // again once the page has loaded its styles.
    const view = document.defaultView;
    const applyTheme = () => root.setAttribute('data-theme', detectPageTheme(document, view));
    applyTheme();
    const themeEvents = ['DOMContentLoaded', 'load'];
    themeEvents.forEach((type) => view?.addEventListener?.(type, applyTheme));
    const remove = () => {
        themeEvents.forEach((type) => view?.removeEventListener?.(type, applyTheme));
        root.remove();
    };

    // The dialog lives in the page DOM, so page scripts could flip the switch.
    // Only a trusted change counts toward the advanced-capture opt-in; it stays
    // off unless the user turns it on, and declining ignores it.
    const captureSwitch = root.querySelector('[data-option="network-capture"]');
    let captureOptIn = false;
    captureSwitch.addEventListener('change', (event) => {
        if (event.isTrusted) captureOptIn = captureSwitch.checked === true;
        else captureSwitch.checked = captureOptIn;
    });

    const setControlsDisabled = (disabled) => {
        root.querySelectorAll('button, input').forEach((control) => { control.disabled = disabled; });
    };
    const settle = async (accepted) => {
        setControlsDisabled(true);
        try {
            if (accepted) {
                const consent = acceptPageDisclosure();
                await onAccept(captureOptIn ? setNetworkCaptureConsent(consent, true) : consent);
            } else {
                await onDecline(declineOrRevokeConsent());
            }
            remove();
        } catch (error) {
            setControlsDisabled(false);
            throw error;
        }
    };
    root.querySelector('[data-action="accept"]').addEventListener('click', (event) => {
        if (event.isTrusted) void settle(true);
    });
    root.querySelector('[data-action="decline"]').addEventListener('click', (event) => {
        if (event.isTrusted) void settle(false);
    });
    (document.documentElement || document).appendChild(root);
    root.querySelector('[data-action="accept"]').focus();
    return remove;
}
