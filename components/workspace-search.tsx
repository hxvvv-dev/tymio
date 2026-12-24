'use client';

import {useCallback, useEffect, useRef, useState, useSyncExternalStore} from 'react';
import {CircleX, Command, CornerDownLeft, X} from 'lucide-react';
import {CalendarDays, CheckCheck, Search} from './animated-icons';
import {Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger} from './ui/dialog';
import {MioBeam} from './mio-beam';
import {useI18n} from './language-provider';
import type {Item} from '@/lib/tempo-types';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allowShortcut: boolean;
  items: Item[];
  timeZone: string;
  onEdit: (item: Item, origin: HTMLElement | null) => void;
};

const subscribe = () => () => {};
const isApple = () => /Mac|iPhone|iPad|iPod/.test(navigator.platform);
const serverSnapshot = () => false;
const normalize = (text: string, locale: string) =>
  text.toLocaleLowerCase(locale).normalize('NFD').replace(/\p{M}/gu, '');

export function WorkspaceSearch({open, onOpenChange, allowShortcut, items, timeZone, onEdit}: Props) {
  const {t} = useI18n();
  const apple = useSyncExternalStore(subscribe, isApple, serverSnapshot);
  const trigger = useRef<HTMLButtonElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const handoff = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

  const changeOpen = useCallback((next: boolean) => {
    if (next) {
      const active = document.activeElement;
      origin.current = active instanceof HTMLElement && active !== document.body ? active : trigger.current;
      handoff.current = false;
    }
    onOpenChange(next);
  }, [onOpenChange]);

  useEffect(() => {
    if (!allowShortcut) return;
    function shortcut(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k' || event.isComposing) return;
      event.preventDefault();
      if (!event.repeat) changeOpen(!open);
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [allowShortcut, open, changeOpen]);

  function choose(item: Item) {
    // The editor takes over focus and returns it to the original trigger when closed.
    handoff.current = true;
    changeOpen(false);
    onEdit(item, origin.current);
  }

  return <Dialog open={open} onOpenChange={changeOpen}>
    <DialogTrigger asChild>
      <button type="button" ref={trigger} className="workspace-search"
        aria-label={t('Rechercher dans mon espace')} aria-keyshortcuts="Meta+k Control+k">
        <MioBeam variant="search" radius={14}/>
        <Search size={18}/><span>{t('Rechercher')}</span>
        <kbd aria-hidden="true">{apple ? <Command size={13}/> : 'Ctrl'} K</kbd>
      </button>
    </DialogTrigger>
    <DialogContent className="workspace-finder" showCloseButton={false}
      onOpenAutoFocus={event => {
        event.preventDefault();
        input.current?.focus({preventScroll: true});
        input.current?.select();
      }}
      onCloseAutoFocus={event => {
        event.preventDefault();
        if (handoff.current) return;
        const el = origin.current;
        (el?.isConnected && el.getClientRects().length ? el : trigger.current)?.focus({preventScroll: true});
      }}>
      <DialogTitle className="sr-only">{t('Rechercher dans mon espace')}</DialogTitle>
      <DialogDescription className="sr-only">
        {t('Recherchez dans les titres, les lieux et les notes de vos calendriers visibles.')}
      </DialogDescription>
      <SearchField items={items} timeZone={timeZone} input={input}
        query={query} setQuery={setQuery} choose={choose}/>
    </DialogContent>
  </Dialog>;
}

function SearchField({items, timeZone, input, query, setQuery, choose}: Pick<Props, 'items' | 'timeZone'> & {
  input: React.RefObject<HTMLInputElement | null>;
  query: string;
  setQuery: (value: string) => void;
  choose: (item: Item) => void;
}) {
  const {t, intlLocale} = useI18n();
  const list = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const term = normalize(query.trim(), intlLocale);
  const results = term ? items.filter(item =>
    normalize([item.title, item.notes, item.location].join(' '), intlLocale).includes(term)
  ) : [];
  const selected = Math.min(index, results.length - 1);

  function updateQuery(value: string) {
    setQuery(value);
    setIndex(0);
    if (list.current) list.current.scrollTop = 0;
  }
  function navigate(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!results.length || event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      choose(results[selected]);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = (selected + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      setIndex(next);
      list.current?.children[next]?.scrollIntoView({block: 'nearest'});
    }
  }

  return <div className="finder-rim">
    <MioBeam variant="field" radius={21}/>
    <div className="finder-box">
      <div className="finder-field">
        <Search size={21}/>
        <input ref={input} role="combobox" aria-label={t('Rechercher dans le calendrier')}
          aria-expanded={!!results.length} aria-controls="finder-options" aria-autocomplete="list"
          aria-activedescendant={selected >= 0 ? 'finder-option-' + selected : undefined}
          placeholder={t('Un rendez-vous, une tâche, un lieu…')} value={query} autoComplete="off"
          onChange={event => updateQuery(event.target.value)} onKeyDown={navigate}/>
        {query && <button type="button" className="finder-clear" aria-label={t('Effacer la recherche', 'Clear search')}
          onClick={() => {updateQuery(''); input.current?.focus();}}><CircleX size={17}/></button>}
        <DialogClose className="finder-close" aria-label={t('Fermer')}>
          <kbd>{t('Échap', 'Esc')}</kbd><X size={18} aria-hidden="true"/>
        </DialogClose>
      </div>
      <ul ref={list} role="listbox" id="finder-options" aria-label={t('Résultats', 'Results')} hidden={!results.length}>
        {results.map((item, i) => <li key={item.id} id={'finder-option-' + i} role="option"
          aria-selected={i === selected} onPointerMove={event => {
            if (event.pointerType === 'mouse' && i !== selected) setIndex(i);
          }} onMouseDown={event => event.preventDefault()} onClick={() => choose(item)}>
          {item.kind === 'task' ? <CheckCheck size={19}/> : <CalendarDays size={19}/>}
          <div><strong>{item.title}</strong>
            <small>{item.start ? new Date(item.start).toLocaleString(intlLocale, {timeZone, dateStyle:'medium', timeStyle:'short'})
              : t('Tâche non planifiée')}{item.location && ' · ' + item.location}</small>
          </div>
          {i === selected && <CornerDownLeft size={16} aria-hidden="true"/>}
        </li>)}
      </ul>
      {term && !results.length && <p role="status">{t('Aucun résultat pour cette recherche.')}</p>}
    </div>
  </div>;
}
