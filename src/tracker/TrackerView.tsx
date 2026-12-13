import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { TrackerStorage } from '../TrackerHost';
import tracker from './tracker.js';
import { mount as mountMercy } from './app.js';
import { mount as mountChampions } from './champions.js';
import mercyHtml from './index.html?raw';
import championsHtml from './champions.html?raw';
import trackerCss from './styles.css?raw';
import integratedCss from './view.css?raw';

export type TrackerPage = 'mercy-ledger' | 'champion-builds' | 'bjj-skills' | 'weight-tracker' | 'book-tracker' | 'daily-stoic' | 'idea-tracker' | 'chore-tracker';
type LegacyTrackerPage = 'mercy-ledger' | 'champion-builds';
export type TrackerViewHandle = { openAdd(): void };

const views = {
  'mercy-ledger': { html: mercyHtml, mount: mountMercy },
  'champion-builds': { html: championsHtml, mount: mountChampions },
};

type Props = { page: LegacyTrackerPage; storage: TrackerStorage; onActionReady: (ready: boolean) => void };

const TrackerView = forwardRef<TrackerViewHandle, Props>(function TrackerView({ page, storage, onActionReady }, ref) {
  const host = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => ({
    openAdd() {
      const addButtonId = page === 'champion-builds' ? '#build-add' : null;
      const button = addButtonId
        ? host.current?.shadowRoot?.querySelector<HTMLButtonElement>(addButtonId)
        : null;
      if (button && !button.disabled) button.click();
    },
  }), [page]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const root = element.shadowRoot || element.attachShadow({ mode: 'open' });
    const parsed = new DOMParser().parseFromString(views[page].html, 'text/html');
    const surface = document.createElement('div');
    surface.className = `tracker-surface${page === 'mercy-ledger' ? ' mercy-theme' : ''}`;
    surface.append(...Array.from(parsed.body.childNodes));
    const style = document.createElement('style');
    style.textContent = trackerCss.replace(':root', ':host').replace('body {', '.tracker-surface {') + integratedCss;
    root.replaceChildren(style, surface);
    let active = true;
    const scopedStorage: TrackerStorage = {
      getItem: key => {
        if (!active) throw new Error('This tracker page was closed before the operation finished.');
        return storage.getItem(key);
      },
      setItem: (key, value) => {
        if (!active) throw new Error('This tracker page was closed before the operation finished.');
        storage.setItem(key, value);
      },
    };
    try {
      views[page].mount(root, scopedStorage, tracker);
      const addButton = page === 'champion-builds' ? root.querySelector<HTMLButtonElement>('#build-add') : null;
      onActionReady(!!addButton && !addButton.disabled);
    } catch (error) {
      active = false;
      const notice = document.createElement('p');
      notice.setAttribute('role', 'alert');
      notice.className = 'notice error';
      notice.textContent = `Could not open this tracker: ${error instanceof Error ? error.message : String(error)}. Your data has not been replaced.`;
      root.replaceChildren(style, notice);
      onActionReady(false);
    }
    return () => { active = false; onActionReady(false); };
  }, [page, storage, onActionReady]);

  return <div ref={host} className="trackerView" />;
});

export default TrackerView;
