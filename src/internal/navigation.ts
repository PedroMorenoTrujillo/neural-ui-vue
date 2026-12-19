import { getCurrentInstance } from 'vue';
import type { Router } from 'vue-router';
import type { NeuMenuRouterLink } from './neu-menu-action';
import { safeUrl } from './url';

function segment(value: unknown) {
  return encodeURIComponent(String(value))
    .replace(/%40/g, '@')
    .replace(/%3A/g, ':')
    .replace(/%24/g, '$')
    .replace(/%2C/g, ',')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
    .replace(/%26/g, '&');
}
function commandPath(link: NeuMenuRouterLink) {
  const commands = Array.isArray(link) ? link : [link];
  const parts: string[] = [];
  for (const [index, entry] of commands.entries()) {
    if (index === 0 && typeof entry === 'string') {
      for (const part of entry.split('/')) if (part && part !== '.') parts.push(segment(part));
    } else if (entry && typeof entry === 'object') {
      for (const [key, val] of Object.entries(entry))
        if (parts.length) parts[parts.length - 1] += ';' + segment(key) + '=' + segment(val);
    } else parts.push(segment(entry));
  }
  return '/' + parts.join('/');
}
export function useNavigation() {
  const router = getCurrentInstance()!.appContext.config.globalProperties.$router as Router | undefined;
  function href(to: NeuMenuRouterLink) {
    const path = commandPath(to);
    return safeUrl(router?.resolve(path).href ?? path);
  }
  function navigate(event: MouseEvent, to: NeuMenuRouterLink) {
    if (
      !router ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey
    )
      return;
    event.preventDefault();
    void router.push(commandPath(to));
  }
  return { href, navigate };
}
